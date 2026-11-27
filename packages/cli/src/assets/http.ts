import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Generic client id (no personal details), as Wikimedia's API etiquette asks for a descriptive UA. */
export const USER_AGENT = "blackbox-ml-engine/0.1 (short-form video tooling; non-bulk, cached)";

export const getJson = async <T>(url: string, headers: Record<string, string> = {}): Promise<T> => {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, ...headers } });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return (await res.json()) as T;
};

/** Downloads to a temp file then renames, so a partial download never looks cached. */
export const download = async (url: string, file: string, headers: Record<string, string> = {}) => {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, ...headers } });
  if (!res.ok) throw new Error(`download ${url} → ${res.status}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.part`, Buffer.from(await res.arrayBuffer()));
  renameSync(`${file}.part`, file);
};
