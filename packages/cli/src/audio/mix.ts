import type { Timeline } from "@blackbox/schema";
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
 * Voice + ducked drone bed + beat SFX → mastered WAV at −14 LUFS / −1 dBTP.
 * Every input is padded to the full duration so amix never re-scales mid-mix.
 */
export const mixEpisode = (l: Loaded, timeline: Timeline, voiceFile: string, outWav: string) => {
  const D = timeline.duration.toFixed(3);
  const inputs: string[] = ["-i", voiceFile];
  const graph: string[] = [
    // Narration: gentle broadcast compression (−20 dBFS, 3:1) tames peaks so the master limiter barely works.
    `[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,acompressor=threshold=0.1:ratio=3:attack=8:release=160:knee=4,apad,atrim=0:${D},asplit=2[voice][key]`,
  ];
  const mixIn = ["[voice]"];
  const voicePeak = peakDb(voiceFile);
  let n = 1;

  if (l.episode.music) {
    // Level the bed relative to the narration: gainDb is LU below the voice, before ducking.
    const bedFile = resolveBed(l.episode.music.bed, timeline.duration + 1);
    const voiceI = Number(measure(voiceFile).input_i);
    const bedI = Number(measure(bedFile).input_i);
    const bedGain = voiceI + l.episode.music.gainDb - bedI;
    inputs.push("-stream_loop", "-1", "-i", bedFile);
    graph.push(
      `[${n}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${D},asetpts=N/SR/TB,volume=${bedGain.toFixed(2)}dB,afade=t=in:st=0:d=0.4,afade=t=out:st=${Math.max(0, timeline.duration - 1.6).toFixed(2)}:d=1.6[bedraw]`,
      // Duck the bed under the narrator — firm enough to clear speech, gentle enough to stay felt.
      `[bedraw][key]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=650:makeup=1[bed]`,
    );
    mixIn.push("[bed]");
    n++;
  } else graph.push("[key]anullsink");

  for (const beat of l.episode.beats) {
    const tb = timeline.beats.find((b) => b.id === beat.id)!;
    for (const name of beat.sfx) {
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
    sfx: [...new Set(l.episode.beats.flatMap((b) => b.sfx))].map((s) => (existsSync(sfxFile(s)) ? `assets/sfx/${s}.mp3` : `synth:${s}`)),
  };
  // Peak reduction the limiter had to apply (≈ how hard we hit it).
  const limiterDb = Math.max(0, Number(pre.input_tp) + gain - (TARGET.TP - 0.6));
  return { limiterDb: Number(limiterDb.toFixed(1)), premasterI: Number(pre.input_i), integrated: Number(final.input_i), truePeak: Number(final.input_tp), sfxCount: n - 1 - (l.episode.music ? 1 : 0), sources };
};
