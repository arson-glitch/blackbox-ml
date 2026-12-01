import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyVoicePatches, fullScript, planVoiceEdit, wordsFromCharacters, type AlignedWord, type Episode, type VoiceEditPlan } from "@blackbox/schema";
import { run } from "./audio/ffmpeg";
import { approvalHash, requireApproval } from "./approval";
import { env } from "./env";
import type { Loaded } from "./load";
import { cacheDir } from "./paths";

/** Cache key covers everything that changes the audio. */
export const voiceKey = (l: Loaded) =>
  createHash("sha256")
    .update(JSON.stringify({ text: fullScript(l.episode), voice: l.episode.voice }))
    .digest("hex")
    .slice(0, 24);

export const voiceCacheDir = (l: Loaded) => join(cacheDir, "audio", voiceKey(l));

/** Cached words for the episode's current script + voice, or null. */
export const cachedWords = (l: Loaded): AlignedWord[] | null => {
  const f = join(voiceCacheDir(l), "words.json");
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as AlignedWord[]) : null;
};

type TtsResponse = {
  audio_base64: string;
  alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
};

const writeAtomic = (file: string, data: string | Buffer) => {
  writeFileSync(`${file}.tmp`, data);
  renameSync(`${file}.tmp`, file);
};

/**
 * Generates narration with word timings. Refuses unapproved scripts. Results
 * are cached by script + voice and never deleted automatically.
 */
export const generateVoice = async (l: Loaded, force = false) => {
  requireApproval(l);
  const dir = voiceCacheDir(l);
  if (!force && existsSync(join(dir, "words.json")) && existsSync(join(dir, "voice.mp3"))) {
    console.log(`✓ cache hit ${dir}`);
    return;
  }
  const apiKey = env("ELEVENLABS_API_KEY");
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set (add it to .env at the repo root)");

  const { voiceId, modelId, settings } = l.episode.voice;
  const text = fullScript(l.episode);
  console.log(`→ ElevenLabs ${modelId} · ${text.length} chars`);
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_192`,
    {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: modelId, voice_settings: settings }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 500)}`);
  const body = (await res.json()) as TtsResponse;

  const a = body.alignment;
  const words = wordsFromCharacters(a.characters, a.character_start_times_seconds, a.character_end_times_seconds);
  const expected = text.split(" ").length;
  if (words.length !== expected) throw new Error(`alignment produced ${words.length} words, expected ${expected}`);

  mkdirSync(dir, { recursive: true });
  writeAtomic(join(dir, "voice.mp3"), Buffer.from(body.audio_base64, "base64"));
  writeAtomic(join(dir, "alignment.json"), JSON.stringify(a));
  writeAtomic(join(dir, "words.json"), JSON.stringify(words, null, 1));
  writeAtomic(
    join(dir, "meta.json"),
    JSON.stringify({ slug: l.slug, approvalHash: approvalHash(l), voice: l.episode.voice, text, createdAt: new Date().toISOString() }, null, 2),
  );
  console.log(`✓ voiced ${words.length} words → ${dir}`);
};

// ───────────────────────── voice patches ─────────────────────────

type VoicePatch = NonNullable<Episode["voicePatches"]>[number];

/** A patch's cache folder (inside the main take's): keyed by its text, context, speed and the voice. */
export const patchDir = (l: Loaded, p: VoicePatch) =>
  join(
    voiceCacheDir(l),
    `patch-${createHash("sha256").update(JSON.stringify({ beat: p.beat, text: p.text, previousText: p.previousText ?? null, speed: p.speed ?? null, voice: l.episode.voice })).digest("hex").slice(0, 12)}`,
  );

/**
 * Re-voices only the patched beats (one small TTS call each, with timestamps), cached
 * permanently next to the main take. Never re-voices the script. Refuses unapproved episodes.
 * Records the response headers (request id, characters billed) in the patch's meta.json.
 */
export const generateVoicePatches = async (l: Loaded, force = false) => {
  const patches = l.episode.voicePatches ?? [];
  if (!patches.length) return [];
  requireApproval(l);
  const apiKey = env("ELEVENLABS_API_KEY");
  const out: { beat: string; dir: string; cached: boolean; chars: number; headers?: Record<string, string> }[] = [];
  for (const p of patches) {
    const dir = patchDir(l, p);
    if (!force && existsSync(join(dir, "voice.mp3")) && existsSync(join(dir, "words.json"))) {
      const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8")) as { headers?: Record<string, string> };
      out.push({ beat: p.beat, dir, cached: true, chars: p.text.length, headers: meta.headers });
      continue;
    }
    if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not set (add it to .env at the repo root)");
    const { voiceId, modelId, settings } = l.episode.voice;
    const voice_settings = { ...settings, ...(p.speed !== undefined ? { speed: p.speed } : {}) };
    console.log(`→ ElevenLabs ${modelId} · voice patch ${p.beat} · ${p.text.length} chars`);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_192`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text: p.text, model_id: modelId, voice_settings, ...(p.previousText ? { previous_text: p.previousText } : {}) }),
    });
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 500)}`);
    const headers = Object.fromEntries([...res.headers].filter(([k]) => /request|character|cost|tts/i.test(k)));
    const body = (await res.json()) as TtsResponse;
    const a = body.alignment;
    const words = wordsFromCharacters(a.characters, a.character_start_times_seconds, a.character_end_times_seconds);
    const expected = p.text.split(/\s+/).filter(Boolean).length;
    if (words.length !== expected) throw new Error(`voice patch ${p.beat}: alignment produced ${words.length} words, expected ${expected}`);
    mkdirSync(dir, { recursive: true });
    writeAtomic(join(dir, "voice.mp3"), Buffer.from(body.audio_base64, "base64"));
    writeAtomic(join(dir, "alignment.json"), JSON.stringify(a));
    writeAtomic(join(dir, "words.json"), JSON.stringify(words, null, 1));
    writeAtomic(join(dir, "meta.json"), JSON.stringify({ slug: l.slug, patch: p, voice: { voiceId, modelId, voice_settings }, headers, createdAt: new Date().toISOString() }, null, 2));
    console.log(`✓ voice patch ${p.beat}: ${words.length} words → ${dir}${Object.keys(headers).length ? ` (${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join(", ")})` : ""}`);
    out.push({ beat: p.beat, dir, cached: false, chars: p.text.length, headers });
  }
  return out;
};

// ───────────────────────── gapless edit ─────────────────────────

/** Bump when the renderer's output changes, so cached edits rebuild. */
const EDIT_RENDER_VERSION = 1;
const SR = 44100;

export type EditedVoice = { wav: string; words: AlignedWord[]; plan: VoiceEditPlan; dir: string; cached: boolean };

/** Decodes a span of the take (or all of it) to mono float samples, optionally time-stretched (pitch kept). */
const decode = (file: string, opts: { from?: number; to?: number; tempo?: number } = {}) => {
  const af = [
    opts.from !== undefined ? `atrim=start=${opts.from.toFixed(6)}${opts.to !== undefined ? `:end=${opts.to.toFixed(6)}` : ""},asetpts=PTS-STARTPTS` : null,
    opts.tempo && opts.tempo !== 1 ? `atempo=${opts.tempo.toFixed(6)}` : null,
  ].filter(Boolean);
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", file, ...(af.length ? ["-af", af.join(",")] : []), "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], {
    maxBuffer: 512 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`ffmpeg decode failed: ${r.stderr?.toString().slice(-500)}`);
  const b = r.stdout as Buffer;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
};

/**
 * The gapless take for an episode with `voiceEdit` (null otherwise): planned by
 * @blackbox/schema's planVoiceEdit, rendered here sample-exact (source cut at the planned
 * spans, grid words time-stretched by ffmpeg's atempo, a short fade at every splice) and
 * cached under the take's folder by a hash of the plan. Same take + same plan → same file.
 */
/** Bump when the word-end refinement changes. */
const REFINE_VERSION = 1;

/**
 * Word timings for planning the gapless edit. ElevenLabs' character alignment gives a word's
 * trailing punctuation its own time (a "." can add 0.13 s), so a word's end is taken as the
 * end of its last letter, then extended while the audio is still sounding (10 ms RMS within
 * 30 dB of the word's peak), never past the aligned end. Starts are unchanged. Deterministic
 * (same take → same result) and cached next to the take.
 */
export const sourceWords = (l: Loaded): AlignedWord[] | null => sourceTake(l)?.words ?? null;

/** Refined word timings for one take folder (alignment.json + voice.mp3 + words.json), cached in it. */
const refineTake = (dir: string): AlignedWord[] => {
  const raw = JSON.parse(readFileSync(join(dir, "words.json"), "utf8")) as AlignedWord[];
  const cache = join(dir, `words.refined-v${REFINE_VERSION}.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, "utf8")) as AlignedWord[];
  const a = JSON.parse(readFileSync(join(dir, "alignment.json"), "utf8")) as TtsResponse["alignment"];
  // Per word: the end of its last letter (punctuation excluded).
  const letterEnds: number[] = [];
  let cur: number | null = null;
  a.characters.forEach((c, k) => {
    if (/\s/.test(c)) {
      if (cur !== null) letterEnds.push(cur);
      cur = null;
    } else if (/[\p{L}\p{N}]/u.test(c)) cur = a.character_end_times_seconds[k]!;
    else if (cur === null) cur = a.character_start_times_seconds[k]!; // a word that is only punctuation
  });
  if (cur !== null) letterEnds.push(cur);
  if (letterEnds.length !== raw.length) throw new Error(`refine: ${letterEnds.length} letter ends for ${raw.length} words`);
  const pcm = decode(join(dir, "voice.mp3"));
  const win = Math.round(0.01 * SR);
  const rmsDb = (t: number) => {
    const i0 = Math.max(0, Math.round(t * SR));
    let acc = 0;
    for (let i = i0; i < i0 + win && i < pcm.length; i++) acc += pcm[i]! * pcm[i]!;
    return 10 * Math.log10(acc / win + 1e-12);
  };
  const out = raw.map((w, i) => {
    let peak = -120;
    for (let t = w.start; t < w.end; t += 0.01) peak = Math.max(peak, rmsDb(t));
    let end = Math.min(w.end, Math.max(w.start + 0.03, letterEnds[i]!));
    // Extend while still sounding (two quiet windows in a row end it).
    while (end + 0.02 <= w.end && (rmsDb(end) > peak - 30 || rmsDb(end + 0.01) > peak - 30)) end += 0.01;
    return { text: w.text, start: w.start, end: Number(Math.min(w.end, end).toFixed(4)) };
  });
  writeAtomic(cache, JSON.stringify(out, null, 1));
  return out;
};

/** Integrated loudness (LUFS) of an audio file, by ffmpeg's EBU R128 meter. */
const lufs = (file: string) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const m = [...(r.stderr ?? "").matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  if (!m) throw new Error(`could not measure loudness of ${file}`);
  return Number(m[1]);
};

/** Bump when the combined (patched) source changes shape. */
const PATCH_VERSION = 1;
/** Silence between the main take and each appended patch in the combined source (never played). */
const PATCH_GAP_SEC = 0.5;

export type SourceTake = { file: string; words: AlignedWord[] };

/**
 * The audio + word timings the edit is planned on. Without patches: the TTS take (words
 * refined when the episode has voiceEdit). With `voicePatches`: one combined source, the
 * main take followed by each patch take (loudness-matched to the main take by integrated
 * LUFS), and the patched beats' words taken from their patches. Cached by the patch folders.
 */
export const sourceTake = (l: Loaded): SourceTake | null => {
  const raw = cachedWords(l);
  if (!raw) return null;
  const mainDir = voiceCacheDir(l);
  const main = join(mainDir, "voice.mp3");
  if (!l.episode.voiceEdit) return { file: main, words: raw };
  const words = refineTake(mainDir);
  const patches = l.episode.voicePatches ?? [];
  if (!patches.length) return { file: main, words };

  const dirs = patches.map((p) => patchDir(l, p));
  dirs.forEach((d, i) => {
    if (!existsSync(join(d, "voice.mp3"))) throw new Error(`voice patch for ${patches[i]!.beat} isn't generated yet: run \`bb voice ${l.slug}\``);
  });
  const key = createHash("sha256").update(JSON.stringify({ v: PATCH_VERSION, dirs })).digest("hex").slice(0, 12);
  const file = join(mainDir, `patched-${key}.wav`);
  const metaFile = join(mainDir, `patched-${key}.json`);
  type Meta = { mainLufs: number; patches: { beat: string; dir: string; lufs: number; gainDb: number; offset: number }[] };
  let meta: Meta;
  if (existsSync(file) && existsSync(metaFile)) meta = JSON.parse(readFileSync(metaFile, "utf8")) as Meta;
  else {
    const mainLufs = lufs(main);
    const pieces: Float32Array[] = [decode(main)];
    let len = pieces[0]!.length;
    const parts: Meta["patches"] = [];
    patches.forEach((p, i) => {
      const src = join(dirs[i]!, "voice.mp3");
      const pl = lufs(src);
      const gainDb = mainLufs - pl;
      const g = Math.pow(10, gainDb / 20);
      const pcm = decode(src).map((x) => x * g);
      const gap = new Float32Array(Math.round(PATCH_GAP_SEC * SR));
      parts.push({ beat: p.beat, dir: dirs[i]!, lufs: pl, gainDb: Number(gainDb.toFixed(2)), offset: (len + gap.length) / SR });
      pieces.push(gap, pcm);
      len += gap.length + pcm.length;
    });
    const all = new Float32Array(len);
    let at = 0;
    for (const pc of pieces) (all.set(pc, at), (at += pc.length));
    const pcmFile = `${file}.f32`;
    writeFileSync(pcmFile, Buffer.from(all.buffer));
    run("ffmpeg", ["-hide_banner", "-y", "-loglevel", "error", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", pcmFile, "-c:a", "pcm_s24le", `${file}.tmp.wav`]);
    renameSync(`${file}.tmp.wav`, file);
    rmSync(pcmFile);
    meta = { mainLufs, patches: parts };
    writeAtomic(metaFile, JSON.stringify(meta, null, 2));
  }
  const patched = applyVoicePatches(
    l.episode,
    words,
    meta.patches.map((m) => ({ beat: m.beat, words: refineTake(m.dir), offset: m.offset })),
  );
  return { file, words: patched };
};

export const editedVoice = (l: Loaded): EditedVoice | null => {
  if (!l.episode.voiceEdit) return null;
  const take = sourceTake(l);
  if (!take) return null;
  const raw = take.words;
  const plan = planVoiceEdit(l.episode, raw);
  const fadeMs = l.episode.voiceEdit.fadeMs;
  const key = createHash("sha256").update(JSON.stringify({ v: EDIT_RENDER_VERSION, segments: plan.segments, fadeMs, source: take.file })).digest("hex").slice(0, 12);
  const dir = join(voiceCacheDir(l), `edit-${key}`);
  const wav = join(dir, "voice.wav");
  if (existsSync(wav) && existsSync(join(dir, "words.json"))) return { wav, words: plan.words, plan, dir, cached: true };

  const src = take.file;
  const all = decode(src);
  const out = new Float32Array(Math.ceil((plan.duration + 0.05) * SR));
  const fadeN = Math.round((fadeMs / 1000) * SR);
  for (const sg of plan.segments) {
    const piece = sg.tempo === 1 ? all.subarray(Math.round(sg.from * SR), Math.round(sg.to * SR)) : decode(src, { from: sg.from, to: sg.to, tempo: sg.tempo });
    const at = Math.round(sg.at * SR);
    const n = piece.length;
    for (let i = 0; i < n; i++) {
      const g = fadeN ? Math.min(1, i / fadeN, (n - 1 - i) / fadeN) : 1;
      if (at + i < out.length) out[at + i] += piece[i]! * g;
    }
  }
  mkdirSync(dir, { recursive: true });
  const pcm = join(dir, "voice.f32");
  writeFileSync(pcm, Buffer.from(out.buffer));
  run("ffmpeg", ["-hide_banner", "-y", "-loglevel", "error", "-f", "f32le", "-ar", String(SR), "-ac", "1", "-i", pcm, "-c:a", "pcm_s24le", `${wav}.tmp.wav`]);
  renameSync(`${wav}.tmp.wav`, wav);
  rmSync(pcm);
  writeAtomic(join(dir, "words.json"), JSON.stringify(plan.words, null, 1));
  writeAtomic(join(dir, "segments.json"), JSON.stringify(plan.segments, null, 1));
  writeAtomic(join(dir, "stats.json"), JSON.stringify(plan.stats, null, 2));
  return { wav, words: plan.words, plan, dir, cached: false };
};

/** The narration file the mix and the video play: the gapless edit when configured, else the TTS take. */
export const playedVoiceFile = (l: Loaded) => editedVoice(l)?.wav ?? join(voiceCacheDir(l), "voice.mp3");

// ───────────────────────── pace report ─────────────────────────

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** English words for 0..999,999 (hyphenated compounds, "thirty-two", count as one word). */
const say = (n: number): string[] => {
  if (n < 20) return [ONES[n]!];
  if (n < 100) return [TENS[Math.floor(n / 10)]! + (n % 10 ? `-${ONES[n % 10]}` : "")];
  if (n < 1000) return [ONES[Math.floor(n / 100)]!, "hundred", ...(n % 100 ? say(n % 100) : [])];
  return [...say(Math.floor(n / 1000)), "thousand", ...(n % 1000 ? say(n % 1000) : [])];
};
/** How a number token is read aloud: four-digit years in pairs ("nineteen twenty-seven"), others in full. */
export const spokenWords = (token: string): string[] => {
  const n = Number(token.replace(/[^\d]/g, ""));
  if (/^\d{4}$/.test(token.replace(/[^\d,]/g, "")) && n >= 1100 && n <= 2099 && n % 100 !== 0 && !(n >= 2000 && n < 2010))
    return [...say(Math.floor(n / 100)), ...say(n % 100)];
  return say(n);
};
/** Words as spoken: each written token, with digit groups expanded to their spoken words. */
export const spokenWordCount = (text: string) =>
  text.split(/\s+/).filter(Boolean).reduce((k, t) => k + (/\d/.test(t) ? spokenWords(t.replace(/[^\d,]/g, "")).length : 1), 0);
