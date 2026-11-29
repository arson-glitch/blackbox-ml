import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildTimeline, sceneMediaRefs, voiceSegments } from "@blackbox/schema";
import { requireApproval } from "./approval";
import { readLock } from "./assets";
import { ffmpeg, hasEncoder, measure, run } from "./audio/ffmpeg";
import { mixEpisode, TARGET } from "./audio/mix";
import { env } from "./env";
import { lintEpisode, printIssues } from "./lint";
import type { Loaded } from "./load";
import { cacheDir, repoRoot } from "./paths";
import { syncAll } from "./sync";
import { cachedWords, voiceCacheDir } from "./voice";

export const workDir = (slug: string) => join(cacheDir, "export", slug);

/** Mastered episode audio from the cached voice (approved scripts only). */
export const mixAudio = (l: Loaded) => {
  requireApproval(l);
  const words = cachedWords(l);
  if (!words) throw new Error(`${l.slug}: no narration yet — run \`pnpm bb voice ${l.slug}\``);
  const timeline = buildTimeline(l.episode, words);
  const dir = workDir(l.slug);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "mix.wav");
  return { file, timeline, ...mixEpisode(l, timeline, join(voiceCacheDir(l), "voice.mp3"), file, voiceSegments(l.episode, words)) };
};

const remotion = (args: string[]) => {
  const r = spawnSync("npx", ["remotion", ...args, "--log=error"], { cwd: join(repoRoot, "video"), stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error(`remotion ${args[0]} failed`);
};

/** Approved caption + automatic credits for every real-world asset the episode uses. */
export const captionWithCredits = (l: Loaded) => {
  const lock = readLock(l);
  const used = new Set(l.episode.beats.flatMap((b) => sceneMediaRefs(b.scene.props)).filter((m): m is string => typeof m === "string"));
  const credits = [...used]
    .map((id) => lock[id])
    .filter(Boolean)
    .map((e) =>
      e.type === "map"
        ? `• ${e.credit}`
        : `• ${e.type === "photo" ? "Photo" : "Footage"}: “${e.title}” by ${e.author} — ${e.license}${e.provider === "wikimedia" ? ", via Wikimedia Commons" : e.provider === "dvids" ? ", via DVIDS" : ` via ${e.provider}`}`,
    );
  const uniq = [...new Set(credits)];
  return `${(l.caption ?? "").trimEnd()}\n${uniq.length ? `\nImage credits:\n${uniq.join("\n")}\n` : ""}`;
};

const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time

/**
 * Renders, masters and delivers an episode:
 *   CONTENT_EXPORT_DIR/blackbox/<date>_<slug>/{video.mp4, caption.md, cover.png}
 * Built in a staging folder next to the destination, then renamed in one step,
 * so Drive never syncs a half-written export. Never overwrites: adds _v2, _v3…
 */
export const exportEpisode = (l: Loaded) => {
  requireApproval(l);
  if (printIssues(lintEpisode(l, "export"))) throw new Error("export blocked by lint errors");
  const root = env("CONTENT_EXPORT_DIR");
  if (!root) throw new Error("CONTENT_EXPORT_DIR is not set in .env");
  if (!existsSync(root)) throw new Error(`CONTENT_EXPORT_DIR does not exist: ${root}`);

  syncAll();
  const work = workDir(l.slug);
  mkdirSync(work, { recursive: true });

  console.log("→ mastering audio");
  const mix = mixAudio(l);
  console.log(`  ${mix.integrated} LUFS, ${mix.truePeak} dBTP`);

  console.log("→ rendering video (silent; audio is muxed from the master)");
  const silent = join(work, "video.silent.mp4");
  remotion(["render", l.slug, silent, "--muted"]);

  console.log("→ muxing");
  const video = join(work, "video.mp4");
  const aac = hasEncoder("aac_at") ? ["-c:a", "aac_at", "-b:a", "256k"] : ["-c:a", "aac", "-b:a", "320k"];
  ffmpeg(["-i", silent, "-i", mix.file, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", ...aac, "-ar", "48000", "-movflags", "+faststart", "-shortest", video]);

  console.log("→ cover frame");
  const fps = l.episode.format.fps;
  const firstEnd = mix.timeline.beats[0].end;
  const coverFrame = l.episode.cover?.frame ?? Math.max(0, Math.round(firstEnd * fps) - 12);
  const cover = join(work, "cover.png");
  remotion(["still", l.slug, cover, `--frame=${coverFrame}`]);

  // Verify before delivering.
  const probe = run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", video]).stdout;
  const info = JSON.parse(probe) as { streams: { codec_type: string; codec_name: string; width?: number; height?: number }[]; format: { duration: string } };
  const v = info.streams.find((s) => s.codec_type === "video");
  const a = info.streams.find((s) => s.codec_type === "audio");
  if (!v || !a || v.width !== 1080 || v.height !== 1920) throw new Error(`unexpected output streams: ${probe}`);
  const loud = measure(video, TARGET);

  const parent = join(root, "blackbox");
  mkdirSync(parent, { recursive: true });
  const base = `${today()}_${l.slug}`;
  let name = base;
  for (let k = 2; existsSync(join(parent, name)); k++) name = `${base}_v${k}`;
  const staging = join(parent, `.partial-${name}-${process.pid}`);
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging);
  copyFileSync(video, join(staging, "video.mp4"));
  copyFileSync(cover, join(staging, "cover.png"));
  writeFileSync(join(staging, "caption.md"), captionWithCredits(l));
  const dest = join(parent, name);
  renameSync(staging, dest);

  writeFileSync(
    join(work, "export.json"),
    JSON.stringify({ dest, exportedAt: new Date().toISOString(), duration: Number(info.format.duration), loudness: { integrated: Number(loud.input_i), truePeak: Number(loud.input_tp) }, coverFrame }, null, 2),
  );
  return { dest, duration: Number(info.format.duration), integrated: Number(loud.input_i), truePeak: Number(loud.input_tp), video: `${v.codec_name} ${v.width}×${v.height}`, audio: a.codec_name };
};
