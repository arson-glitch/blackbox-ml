import { existsSync } from "node:fs";
import { join } from "node:path";
import { fullScript, sceneMediaRefs, spokenText, stripNames, WORDS_PER_SECOND, wordCount, type Episode } from "@blackbox/schema";
import { readLock } from "./assets";
import type { Loaded } from "./load";

export type Stage = "draft" | "approve" | "export";
export type Issue = { level: "error" | "warn"; where: string; msg: string };

const PLACEHOLDER = /^(TBD|TODO|CHANGE_ME)?$/i;

/**
 * Numeric tokens in narration: "$300 million", "1.3", "825", "32%", "2010".
 * Names with digits ("X-29", "YF-16", "GPT-4", "Taipei 101") are not claims and are skipped.
 */
export const numberTokens = (s: string) => stripNames(s).match(/(?<![A-Za-z]-)(?<![A-Za-z0-9])\$?\d[\d,]*(?:\.\d+)?%?/g) ?? [];
export const norm = (s: string) => s.replace(/[$,%]/g, "").toLowerCase();

export const lintEpisode = (loaded: Loaded, stage: Stage): Issue[] => {
  const { episode: ep, dir, caption } = loaded;
  const issues: Issue[] = [];
  const err = (where: string, msg: string) => issues.push({ level: "error", where, msg });
  const warn = (where: string, msg: string) => issues.push({ level: "warn", where, msg });
  // Things that are fine while drafting but block approval/export.
  const gate = (where: string, msg: string) => (stage === "draft" ? warn : err)(where, msg);

  const facts = new Map(ep.facts.map((f) => [f.id, f]));
  dupes(ep.facts.map((f) => f.id)).forEach((d) => err(`facts.${d}`, "duplicate fact id"));
  dupes(ep.beats.map((b) => b.id)).forEach((d) => err(`beats.${d}`, "duplicate beat id"));

  const usedFacts = new Set<string>();
  const usedMedia = new Set<string>();
  ep.beats.forEach((b) => {
    const where = `beats.${b.id}`;
    if ((b.text.match(/\*/g) ?? []).length % 2) err(where, "unbalanced *emphasis* markup");

    for (const fid of b.facts) {
      if (!facts.has(fid)) err(where, `unknown fact "${fid}"`);
      else usedFacts.add(fid);
    }
    for (const key of ["fact", "fromFact"] as const) {
      const fid = b.stat?.[key];
      if (!fid) continue;
      const f = facts.get(fid);
      if (!f) err(`${where}.stat.${key}`, `unknown fact "${fid}"`);
      else if (f.value === undefined) err(`${where}.stat.${key}`, `fact "${fid}" has no numeric value`);
      else usedFacts.add(fid);
    }

    // Every number spoken must come from a fact this beat cites.
    const spokenForms = b.facts.flatMap((fid) => facts.get(fid)?.spoken ?? []).map(norm);
    for (const tok of numberTokens(spokenText(b.text))) {
      const t = norm(tok);
      if (!spokenForms.some((s) => s.split(/\s+/).includes(t) || s === t)) {
        err(where, `number "${tok}" is not backed by any fact cited in this beat (add it to a fact's "spoken" list)`);
      }
    }

    const mediaRef = b.scene.props.media;
    for (const ref of sceneMediaRefs(b.scene.props)) {
      const m = typeof ref === "string" ? ep.media[ref] : undefined;
      if (!m) err(`${where}.scene.props`, `unknown media "${String(ref)}"`);
      else if (m.type !== "map" && !m.scope.includes("video")) {
        err(`${where}.scene.props`, `media "${String(ref)}" is scoped to ${m.scope.join(", ")} only and may not be used in the video`);
      } else {
        usedMedia.add(ref as string);
        const wantsMap = b.scene.name === "GeoMap";
        if (b.scene.kind === "primitive" && wantsMap !== (m.type === "map"))
          err(where, `${b.scene.name} needs ${wantsMap ? "a map" : "a photo/footage"} media item, got ${m.type}`);
      }
    }
    if (mediaRef === undefined && b.scene.kind === "primitive" && (b.scene.name === "GeoMap" || b.scene.name === "MediaBackdrop")) {
      err(where, `${b.scene.name} needs props.media`);
    }

    if (b.scene.kind === "custom") {
      const file = join(dir, "scenes", `${b.scene.name}.tsx`);
      if (!existsSync(file)) (stage === "export" ? err : warn)(where, `custom scene not built yet: scenes/${b.scene.name}.tsx`);
    }
  });

  for (const f of ep.facts) {
    if (!usedFacts.has(f.id)) warn(`facts.${f.id}`, "fact is never used by a beat");
    else if (!f.verified) gate(`facts.${f.id}`, "fact not verified yet (set verified: true after checking sources)");
  }

  for (const [id, m] of Object.entries(ep.media))
    if (!usedMedia.has(id) && (m.type === "map" || m.scope.includes("video"))) warn(`media.${id}`, "media is never used by a beat");
  if (Object.keys(ep.media).length) {
    const lock = readLock(loaded);
    for (const id of Object.keys(ep.media))
      if (!lock[id]) (stage === "export" ? err : warn)(`media.${id}`, "not fetched yet — run `bb assets`");
  }

  if (ep.music?.enterAtBeat && !ep.beats.some((b) => b.id === ep.music!.enterAtBeat)) err("music.enterAtBeat", `unknown beat "${ep.music.enterAtBeat}"`);

  const twists = ep.beats.filter((b) => b.twist).length;
  if (twists === 0) warn("beats", "no twist beat — colour escalation will never fire");
  if (twists > 1) err("beats", `${twists} twist beats; expected exactly one`);

  if (PLACEHOLDER.test(ep.voice.voiceId)) gate("voice.voiceId", "voice not chosen yet");
  if (caption === null) gate("caption", `missing ${ep.caption}`);
  else if (!caption.trim()) gate("caption", "caption is empty");

  const words = wordCount(fullScript(ep));
  const secs = words / WORDS_PER_SECOND;
  const [min, max] = ep.format.targetSeconds;
  if (secs < min || secs > max)
    warn("script", `${words} words ≈ ${secs.toFixed(0)}s at ${WORDS_PER_SECOND} wps; target ${min}–${max}s`);

  return issues;
};

const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

export const printIssues = (issues: Issue[]) => {
  for (const i of issues) console.log(`  ${i.level === "error" ? "✗" : "!"} ${i.where}: ${i.msg}`);
  const e = issues.filter((i) => i.level === "error").length;
  const w = issues.length - e;
  console.log(`\n${e} error(s), ${w} warning(s)`);
  return e;
};

export const summary = (ep: Episode) => {
  const words = wordCount(fullScript(ep));
  return `${ep.beats.length} beats · ${words} words · ~${(words / WORDS_PER_SECOND).toFixed(0)}s`;
};
