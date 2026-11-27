import { spawnSync } from "node:child_process";

/** Runs ffmpeg/ffprobe; throws with stderr tail on failure, returns stderr (ffmpeg logs there). */
export const run = (bin: "ffmpeg" | "ffprobe", args: string[]) => {
  const r = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${bin} failed:\n${(r.stderr ?? "").split("\n").slice(-15).join("\n")}`);
  return { stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
};

export const ffmpeg = (args: string[]) => run("ffmpeg", ["-hide_banner", "-y", "-loglevel", "info", ...args]);

export const hasEncoder = (name: string) => run("ffmpeg", ["-hide_banner", "-encoders"]).stdout.includes(` ${name} `);

export type Loudness = { input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string };

/** Integrated loudness / true peak of a file (EBU R128 via loudnorm's analysis pass). */
export const measure = (file: string, target = { I: -14, TP: -1, LRA: 11 }, inputArgs: string[] = []): Loudness => {
  const { stderr } = ffmpeg([...inputArgs, "-i", file, "-af", `loudnorm=I=${target.I}:TP=${target.TP}:LRA=${target.LRA}:print_format=json`, "-f", "null", "-"]);
  const json = stderr.slice(stderr.lastIndexOf("{"), stderr.lastIndexOf("}") + 1);
  return JSON.parse(json) as Loudness;
};
