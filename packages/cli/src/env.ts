import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./paths";

/** Minimal .env reader (KEY=value, optional quotes). Real env vars win. */
export const env = (key: string): string | undefined => {
  if (process.env[key]) return process.env[key];
  const file = join(repoRoot, ".env");
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, "") || undefined;
  }
  return undefined;
};
