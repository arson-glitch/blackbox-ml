import { sfxCues, type SfxName, type Timeline, type VoiceSegment } from "@blackbox/schema";
import type { Loaded } from "../load";
import { existsSync } from "node:fs";
import { musicFile, sfxFile } from "./elevenlabs";
import { ffmpeg, measure, run } from "./ffmpeg";
import { synth } from "./synth";

/** Library sound if generated (assets/), else the deterministic synth fallback. */
const resolveSfx = (name: string) => (existsSync(sfxFile(name)) ? sfxFile(name) : synth(name));
const resolveBed = (name: string, seconds: number) => (existsSync(musicFile(name)) ? musicFile(name) : synth(name, seconds));

const peakDb = (file: string) => {
  const { stderr } = run("ffmpeg", ["-hide_banner", "-i", file, "-af", "volumedetect", "-f", "null", "-"]);
  return Number(stderr.match(/max_volume: (-?[\d.]+) dB/)?.[1] ?? 0);
};

/** TP leaves ~1 dB headroom for AAC encoder overshoot (−1.5 on the WAV measured −0.79 after AAC). */
export const TARGET = { I: -14, TP: -2, LRA: 11 };
/** SFX peak level relative to the narration's peak (each SFX is peak-normalised first). */
const SFX_PEAK_DB = -6;

/**
 * Dense-SFX episodes (cue objects or sfxAuto): per-sound peak level relative to the
 * narration's peak. Frequent sounds sit low so they never mask a word; the whole SFX bus is
 * also ducked by the narration, except the big hits that land on cuts.
 */
export const SFX_LEVEL_DB: Record<SfxName, number> = {
  subhit: -6,
  stamp: -8,
  whoosh: -12,
  whip: -10,
  glitch: -12,
  click: -14,
  tick: -12,
  zap: -14,
  blip: -14,
  pop: -20,
  ticker: -22,
};
const SFX_UNDUCKED = new Set<SfxName>(["subhit", "stamp"]);

/** True when an episode uses only plain beat SFX names (the original one-sound-per-cut mix). */
const legacySfx = (l: Loaded) => !l.episode.sfxAuto && l.episode.beats.every((b) => b.sfx.every((c) => typeof c === "string"));

/**
 * Voice + ducked drone bed + beat SFX → mastered WAV at −14 LUFS / −1 dBTP.
 * Every input is padded to the full duration so amix never re-scales mid-mix.
 */
export const mixEpisode = (l: Loaded, timeline: Timeline, voiceFile: string, outWav: string, segments: VoiceSegment[] = [{ from: 0, to: null, at: 0 }]) => {
  const D = timeline.duration.toFixed(3);
  const inputs: string[] = ["-i", voiceFile];
  const FMT = "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo";
  const graph: string[] = [];
  // Beat pauses: cut the take at each pause and splice in silence (see voiceSegments).
  let voiceIn = "[0:a]";
  if (segments.length > 1) {
    const parts: string[] = [];
    graph.push(`[0:a]${FMT},asplit=${segments.length}${segments.map((_, k) => `[vs${k}]`).join("")}`);
    segments.forEach((sg, k) => {
      if (k > 0) {
        const prev = segments[k - 1];
        const gap = sg.at - prev.at - ((prev.to ?? 0) - prev.from);
        graph.push(`aevalsrc=0|0:c=stereo:s=48000:d=${gap.toFixed(3)},aformat=sample_fmts=fltp:channel_layouts=stereo[gap${k}]`);
        parts.push(`[gap${k}]`);
      }
      graph.push(`[vs${k}]atrim=start=${sg.from.toFixed(3)}${sg.to !== null ? `:end=${sg.to.toFixed(3)}` : ""},asetpts=PTS-STARTPTS[vp${k}]`);
      parts.push(`[vp${k}]`);
    });
    graph.push(`${parts.join("")}concat=n=${parts.length}:v=0:a=1[vjoined]`);
    voiceIn = "[vjoined]";
  }
  // Narration: gentle broadcast compression (−20 dBFS, 3:1) tames peaks so the master limiter barely works.
  const dense = !legacySfx(l);
  graph.push(`${voiceIn}${FMT},acompressor=threshold=0.1:ratio=3:attack=8:release=160:knee=4,apad,atrim=0:${D},asplit=${dense ? 3 : 2}[voice][key]${dense ? "[key2]" : ""}`);
  const mixIn = ["[voice]"];
  const voicePeak = peakDb(voiceFile);
  let n = 1;

  if (l.episode.music) {
    const music = l.episode.music;
    // Level the bed relative to the narration: gainDb is LU below the voice, before ducking.
    // Loudness is measured on the part of the track actually used (from startOffsetSec).
    const bedFile = resolveBed(music.bed, timeline.duration + 1);
    const offset = music.startOffsetSec;
    const enter = music.enterAtBeat ? timeline.beats.find((b) => b.id === music.enterAtBeat)?.start : 0;
    if (enter === undefined) throw new Error(`music.enterAtBeat: unknown beat "${music.enterAtBeat}"`);
    const needed = timeline.duration - enter;
    const bedLen = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", bedFile]).stdout.trim());
    if (offset + needed > bedLen) console.log(`  ! bed "${music.bed}" is ${(offset + needed - bedLen).toFixed(1)}s short from offset ${offset}s — it will loop`);
    const voiceI = Number(measure(voiceFile).input_i);
    const bedI = Number(measure(bedFile, undefined, ["-ss", String(offset)]).input_i);
    const bedGain = voiceI + music.gainDb - bedI;
    const enterMs = Math.round(enter * 1000);
    inputs.push("-stream_loop", "-1", "-i", bedFile);
    graph.push(
      `[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=start=${offset},asetpts=N/SR/TB,atrim=0:${needed.toFixed(3)},volume=${bedGain.toFixed(2)}dB,` +
        `afade=t=in:st=0:d=${music.fadeInSec},afade=t=out:st=${Math.max(0, needed - 1.6).toFixed(2)}:d=1.6,adelay=${enterMs}|${enterMs},apad,atrim=0:${D}[bedraw]`,
      // Duck the bed under the narrator — firm enough to clear speech, gentle enough to stay felt.
      `[bedraw][key]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=650:makeup=1[bed]`,
    );
    mixIn.push("[bed]");
    n++;
  } else graph.push("[key]anullsink");

  if (dense) {
    // One input per sound, fanned out with asplit; every cue padded to full length so amix
    // (which divides by its input count on ffmpeg 4.x) can be compensated exactly.
    const cues = sfxCues(l.episode, timeline);
    const names = [...new Set(cues.map((c) => c.name))];
    const bus: { ducked: string[]; open: string[] } = { ducked: [], open: [] };
    for (const name of names) {
      const mine = cues.filter((c) => c.name === name);
      const file = resolveSfx(name);
      const gain = voicePeak + SFX_LEVEL_DB[name] - peakDb(file);
      inputs.push("-i", file);
      graph.push(`[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=${mine.length}${mine.map((_, k) => `[${name}${k}]`).join("")}`);
      mine.forEach((c, k) => {
        const ms = Math.round(c.at * 1000);
        const trim = c.durSec ? `atrim=0:${c.durSec.toFixed(3)},afade=t=out:st=${Math.max(0, c.durSec - 0.08).toFixed(3)}:d=0.08,` : "";
        const label = `[${name}c${k}]`;
        graph.push(`[${name}${k}]${trim}volume=${(gain + c.gainDb).toFixed(2)}dB,adelay=${ms}|${ms},apad,atrim=0:${D}${label}`);
        (SFX_UNDUCKED.has(name) ? bus.open : bus.ducked).push(label);
      });
      n++;
    }
    const sum = (labels: string[], out: string) =>
      graph.push(labels.length === 1 ? `${labels[0]}anull${out}` : `${labels.join("")}amix=inputs=${labels.length}:duration=first:dropout_transition=0,volume=${labels.length}${out}`);
    if (bus.ducked.length) {
      sum(bus.ducked, "[sfxd]");
      // Light duck under the narration: words always win over the pops and clicks.
      graph.push(`[sfxd][key2]sidechaincompress=threshold=0.03:ratio=3:attack=5:release=120:makeup=1[sfxducked]`);
      mixIn.push("[sfxducked]");
    } else graph.push("[key2]anullsink");
    if (bus.open.length) {
      sum(bus.open, "[sfxopen]");
      mixIn.push("[sfxopen]");
    }
  }

  for (const beat of dense ? [] : l.episode.beats) {
    const tb = timeline.beats.find((b) => b.id === beat.id)!;
    for (const name of beat.sfx as SfxName[]) {
      // Hits land on the beat cut; whooshes swell into it.
      const lead = name === "whoosh" ? 0.45 : 0;
      const ms = Math.max(0, Math.round((tb.start - lead) * 1000));
      const file = resolveSfx(name);
      const gain = voicePeak + SFX_PEAK_DB - peakDb(file);
      inputs.push("-i", file);
      graph.push(`[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${gain.toFixed(2)}dB,adelay=${ms}|${ms},apad,atrim=0:${D}[s${n}]`);
      mixIn.push(`[s${n}]`);
      n++;
    }
  }
  // amix scales each input by 1/N; compensate so relative levels hold before mastering.
  graph.push(`${mixIn.join("")}amix=inputs=${mixIn.length}:duration=first:dropout_transition=0,volume=${mixIn.length}[mix]`);

  const premaster = outWav.replace(/\.wav$/, ".premaster.wav");
  ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[mix]", "-ar", "48000", "-c:a", "pcm_s24le", premaster]);

  // Mastering: gain to target → fast peak limiter just under the ceiling → small linear
  // loudnorm correction. Narration alone has ~20 dB peak-to-loudness, so a purely linear
  // pass can't reach −14 LUFS under −1.5 dBTP; the limiter only shaves transient peaks.
  const pre = measure(premaster, TARGET);
  const gain = TARGET.I - Number(pre.input_i);
  const ceiling = Math.pow(10, (TARGET.TP - 0.6) / 20);
  const limited = outWav.replace(/\.wav$/, ".limited.wav");
  ffmpeg([
    "-i",
    premaster,
    "-af",
    `aresample=192000,volume=${gain.toFixed(2)}dB,alimiter=limit=${ceiling.toFixed(4)}:attack=1:release=80:level=disabled,aresample=48000`,
    "-c:a",
    "pcm_s24le",
    limited,
  ]);
  const m = measure(limited, TARGET);
  ffmpeg([
    "-i",
    limited,
    "-af",
    `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000,aformat=sample_fmts=s32:channel_layouts=stereo`,
    "-ac",
    "2",
    "-c:a",
    "pcm_s24le",
    outWav,
  ]);
  const final = measure(outWav, TARGET);
  const sources = {
    bed: l.episode.music ? (existsSync(musicFile(l.episode.music.bed)) ? `assets/music/${l.episode.music.bed}.mp3` : `synth:${l.episode.music.bed}`) : "none",
    sfx: [...new Set(dense ? sfxCues(l.episode, timeline).map((c) => c.name) : l.episode.beats.flatMap((b) => b.sfx as SfxName[]))].map((s) =>
      existsSync(sfxFile(s)) ? `assets/sfx/${s}.mp3` : `synth:${s}`,
    ),
  };
  // Peak reduction the limiter had to apply (≈ how hard we hit it).
  const limiterDb = Math.max(0, Number(pre.input_tp) + gain - (TARGET.TP - 0.6));
  return { limiterDb: Number(limiterDb.toFixed(1)), premasterI: Number(pre.input_i), integrated: Number(final.input_i), truePeak: Number(final.input_tp), sfxCount: dense ? sfxCues(l.episode, timeline).length : n - 1 - (l.episode.music ? 1 : 0), sources };
};
