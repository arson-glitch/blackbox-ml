import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fullScript, wordsFromCharacters, type AlignedWord } from "@blackbox/schema";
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
