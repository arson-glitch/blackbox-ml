import type { Timeline } from "@blackbox/schema";
import type { Loaded } from "../load";
import { ffmpeg, measure } from "./ffmpeg";
import { synth } from "./synth";

export const TARGET = { I: -14, TP: -1.5, LRA: 11 };
const SFX_GAIN_DB = -11;

/**
 * Voice + ducked drone bed + beat SFX → mastered WAV at −14 LUFS / −1 dBTP.
 * Every input is padded to the full duration so amix never re-scales mid-mix.
 */
export const mixEpisode = (l: Loaded, timeline: Timeline, voiceFile: string, outWav: string) => {
  const D = timeline.duration.toFixed(3);
  const inputs: string[] = ["-i", voiceFile];
  const graph: string[] = [
    `[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:${D},asplit=2[voice][key]`,
  ];
  const mixIn = ["[voice]"];
  let n = 1;

  if (l.episode.music) {
    inputs.push("-i", synth(l.episode.music.bed, timeline.duration + 1));
    graph.push(
      `[${n}:a]aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${D},volume=${l.episode.music.gainDb}dB[bedraw]`,
      // Duck the bed whenever the narrator speaks.
      `[bedraw][key]sidechaincompress=threshold=0.015:ratio=12:attack=25:release=500:makeup=1[bed]`,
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
      inputs.push("-i", synth(name));
      graph.push(`[${n}:a]aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${SFX_GAIN_DB}dB,adelay=${ms}|${ms},apad,atrim=0:${D}[s${n}]`);
      mixIn.push(`[s${n}]`);
      n++;
    }
  }
  // amix scales each input by 1/N; compensate so relative levels hold before mastering.
  graph.push(`${mixIn.join("")}amix=inputs=${mixIn.length}:duration=first:dropout_transition=0,volume=${mixIn.length}[mix]`);

  const premaster = outWav.replace(/\.wav$/, ".premaster.wav");
  ffmpeg([...inputs, "-filter_complex", graph.join(";"), "-map", "[mix]", "-ar", "48000", "-c:a", "pcm_s24le", premaster]);

  // Two-pass EBU R128 normalisation (linear when possible → no pumping).
  const m = measure(premaster, TARGET);
  ffmpeg([
    "-i",
    premaster,
    "-af",
    `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000,aformat=sample_fmts=s32:channel_layouts=stereo`,
    "-ac",
    "2",
    "-c:a",
    "pcm_s24le",
    outWav,
  ]);
  const final = measure(outWav, TARGET);
  return { premasterI: Number(m.input_i), integrated: Number(final.input_i), truePeak: Number(final.input_tp), sfxCount: n - 1 - (l.episode.music ? 1 : 0) };
};
