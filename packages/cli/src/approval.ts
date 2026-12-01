import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spokenText } from "@blackbox/schema";
import type { Loaded } from "./load";

export type Approval = { hash: string; approvedAt: string; script: string };

/** Stable JSON: sorted keys, so hashing doesn't depend on YAML key order. */
const canonical = (v: unknown): string =>
  Array.isArray(v)
    ? `[${v.map(canonical).join(",")}]`
    : v && typeof v === "object"
      ? `{${Object.keys(v as object)
          .sort()
          .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
          .join(",")}}`
      : JSON.stringify(v);

/**
 * What an approval covers: everything that changes what is SAID or POSTED —
 * narration (with markup), voice + settings, caption, and the facts cited.
 * Visual props (scenes, palette, stat labels) are deliberately excluded so
 * iterating on visuals never forces a re-approval or a re-voice.
 */
export const approvalPayload = ({ episode: ep, caption }: Loaded) => {
  const cited = new Set(ep.beats.flatMap((b) => [...b.facts, b.stat?.fact, b.stat?.fromFact].filter(Boolean)));
  return {
    v: 1,
    beats: ep.beats.map((b) => ({ id: b.id, text: b.text })),
    voice: ep.voice,
    caption: caption ?? "",
    facts: ep.facts.filter((f) => cited.has(f.id)).map((f) => ({ id: f.id, claim: f.claim, value: f.value ?? null })),
    // Re-voiced lines change what is said; included only when present, so older hashes are unchanged.
    ...(ep.voicePatches?.length ? { voicePatches: ep.voicePatches } : {}),
  };
};

export const approvalHash = (l: Loaded) => createHash("sha256").update(canonical(approvalPayload(l))).digest("hex");

const approvalFile = (l: Loaded) => join(l.dir, "approval.json");

export const readApproval = (l: Loaded): Approval | null =>
  existsSync(approvalFile(l)) ? (JSON.parse(readFileSync(approvalFile(l), "utf8")) as Approval) : null;

export const writeApproval = (l: Loaded): Approval => {
  const a: Approval = {
    hash: approvalHash(l),
    approvedAt: new Date().toISOString(),
    script: l.episode.beats.map((b) => spokenText(b.text)).join(" "),
  };
  writeFileSync(approvalFile(l), JSON.stringify(a, null, 2) + "\n");
  return a;
};

export type ApprovalState = "approved" | "stale" | "unapproved";

export const approvalState = (l: Loaded): ApprovalState => {
  const a = readApproval(l);
  if (!a) return "unapproved";
  return a.hash === approvalHash(l) ? "approved" : "stale";
};

/** Guard for anything that spends money or publishes (TTS, render, export). */
export const requireApproval = (l: Loaded) => {
  const s = approvalState(l);
  if (s !== "approved") {
    throw new Error(
      s === "stale"
        ? `${l.slug}: script, voice, caption or cited facts changed since approval. Run \`pnpm bb approve ${l.slug}\` again.`
        : `${l.slug}: not approved. Run \`pnpm bb approve ${l.slug}\` first.`,
    );
  }
};
