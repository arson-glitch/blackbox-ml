import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "../env";
import { repoRoot } from "../paths";
import { MUSIC, SFX } from "./library";

export const musicDir = join(repoRoot, "assets", "music");
export const sfxDir = join(repoRoot, "assets", "sfx");

export const musicFile = (name: string) => join(musicDir, `${name}.mp3`);
export const sfxFile = (name: string) => join(sfxDir, `${name}.mp3`);

const key = () => {
  const k = env("ELEVENLABS_API_KEY");
  if (!k) throw new Error("ELEVENLABS_API_KEY is not set (.env)");
  return k;
};

/** POSTs to ElevenLabs; on failure throws with the exact status and response body. */
const post = async (path: string, body: unknown) => {
  const res = await fetch(`https://api.elevenlabs.io${path}`, {
    method: "POST",
    headers: { "xi-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${path} → HTTP ${res.status} ${res.statusText}\n${await res.text()}`);
  const headers = Object.fromEntries([...res.headers].filter(([k]) => /id|request|character|cost/i.test(k)));
  return { audio: Buffer.from(await res.arrayBuffer()), headers };
};

const save = (file: string, audio: Buffer, meta: object) => {
  writeFileSync(`${file}.part`, audio);
  renameSync(`${file}.part`, file);
  writeFileSync(file.replace(/\.mp3$/, ".json"), JSON.stringify({ ...meta, generatedAt: new Date().toISOString() }, null, 2) + "\n");
};

/** Generates a library track once; cached permanently unless `force`. */
export const generateMusic = async (name: string, force = false) => {
  const spec = MUSIC[name];
  if (!spec) throw new Error(`unknown track "${name}" (library: ${Object.keys(MUSIC).join(", ")})`);
  const file = musicFile(name);
  if (existsSync(file) && !force) return { file, cached: true };
  mkdirSync(musicDir, { recursive: true });
  const { audio, headers } = await post("/v1/music?output_format=mp3_44100_192", {
    prompt: spec.prompt,
    music_length_ms: spec.lengthMs,
    model_id: spec.model,
    force_instrumental: true,
  });
  save(file, audio, { name, provider: "elevenlabs", endpoint: "/v1/music", ...spec, responseHeaders: headers });
  return { file, cached: false };
};

/** Generates a library SFX once; cached permanently unless `force`. */
export const generateSfx = async (name: string, force = false) => {
  const spec = SFX[name];
  if (!spec) throw new Error(`unknown sfx "${name}" (library: ${Object.keys(SFX).join(", ")})`);
  const file = sfxFile(name);
  if (existsSync(file) && !force) return { file, cached: true };
  mkdirSync(sfxDir, { recursive: true });
  const { audio, headers } = await post("/v1/sound-generation?output_format=mp3_44100_192", {
    text: spec.text,
    duration_seconds: spec.duration,
    prompt_influence: spec.influence,
  });
  save(file, audio, { name, provider: "elevenlabs", endpoint: "/v1/sound-generation", ...spec, responseHeaders: headers });
  return { file, cached: false };
};

export const MUSIC_NAMES = Object.keys(MUSIC);
export const SFX_NAMES = Object.keys(SFX);
