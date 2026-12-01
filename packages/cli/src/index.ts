#!/usr/bin/env -S npx tsx
import { createInterface } from "node:readline/promises";
import { fullScript, spokenText } from "@blackbox/schema";
import { approvalHash, approvalState, readApproval, writeApproval } from "./approval";
import { EpisodeError, loadEpisode } from "./load";
import { lintEpisode, printIssues, summary } from "./lint";
import { syncAll } from "./sync";
import { editedVoice, generateVoice, generateVoicePatches, spokenWordCount } from "./voice";
import { fetchAssets } from "./assets";
import { findCandidates } from "./assets/providers";
import { exportEpisode, mixAudio } from "./export";
import { generateMusic, generateSfx, SFX_NAMES } from "./audio/elevenlabs";
import { labAdd, labImages, labSync, lintLab } from "./lab";

const USAGE = `bb — @blackbox.ml engine CLI

  bb lint <slug>              validate episode.yaml (schema, facts, numbers, scenes)
  bb approve <slug> [--yes]   lint at approval level, show the script, record approval hash
  bb status <slug>            show approval state (approved / stale / unapproved)
  bb voice <slug> [--force]   ElevenLabs narration + word timings (approved scripts only, cached)
  bb assets <slug> [--refresh] fetch real photos/footage + build maps declared under media: (cached)
  bb candidates <slug> <media> ["alt query"]  list ranked licence-safe results (use with pick: N / file:)
  bb mix <slug>               master the audio (voice + ducked bed + SFX) to −14 LUFS, report levels
  bb export <slug>            render + master + deliver video.mp4, caption.md (+credits), cover.png to Drive
  bb music generate <name> [--force]   ElevenLabs Music → assets/music/<name>.mp3 (cached permanently)
  bb sfx generate <name|all> [--force] ElevenLabs Sound Effects → assets/sfx/<name>.mp3 (cached permanently)
  bb lint --lab               fail if a Lab lesson/quiz shows a number that isn't a verified fact
  bb lab sync                 verified facts → typed modules for the Lab site (run by the lab dev/build scripts)
  bb lab images <slug>        web copies of the episode's lab-scoped images → apps/lab/public (resized only)
  bb lab add <slug> [<export dir>]  add a published episode to the Lab hub (bb export does this automatically)
  bb sync                     write episode data, voice + media into the video package for Studio/render
`;

const cmdLint = (slug: string) => {
  const l = loadEpisode(slug);
  console.log(`${slug} — ${summary(l.episode)}\n`);
  return printIssues(lintEpisode(l, "draft")) ? 1 : 0;
};

const cmdApprove = async (slug: string, yes: boolean) => {
  const l = loadEpisode(slug);
  const errors = printIssues(lintEpisode(l, "approve"));
  if (errors) {
    console.log("\nApproval blocked — fix the errors above.");
    return 1;
  }
  console.log(`\n── Script to approve (${summary(l.episode)}) ──\n`);
  for (const b of l.episode.beats) console.log(`  [${b.id}]${b.twist ? " ⚡TWIST" : ""} ${spokenText(b.text)}`);
  console.log(`\n── Caption (${l.episode.caption}) ──\n\n${l.caption}`);
  console.log(`── Voice: ${l.episode.voice.voiceId} · ${l.episode.voice.modelId}\n`);

  if (!yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question("Approve this script for voicing and rendering? [y/N] ");
    rl.close();
    if (answer.trim().toLowerCase() !== "y") {
      console.log("Not approved.");
      return 1;
    }
  }
  const a = writeApproval(l);
  console.log(`✓ Approved ${slug} (${a.hash.slice(0, 12)})`);
  return 0;
};

const cmdStatus = (slug: string) => {
  const l = loadEpisode(slug);
  const state = approvalState(l);
  const a = readApproval(l);
  console.log(`${slug} — ${summary(l.episode)}`);
  console.log(`approval: ${state}${a ? ` (approved ${a.approvedAt}, ${a.hash.slice(0, 12)})` : ""}`);
  if (state === "stale") console.log(`current hash: ${approvalHash(l).slice(0, 12)} — re-run \`bb approve ${slug}\``);
  console.log(`\n${fullScript(l.episode)}`);
  return 0;
};

const main = async () => {
  const [cmd, slug, ...rest] = process.argv.slice(2);
  if (cmd === "lint" && slug === "--lab") {
    const issues = lintLab();
    const errors = printIssues(issues);
    if (!errors) console.log("✓ Lab fact check passed: every number in lessons and quizzes comes from a verified fact");
    return errors ? 1 : 0;
  }
  if (cmd === "lab") {
    if (slug === "sync") {
      const s = labSync();
      console.log(`✓ lab facts synced (${s.length} episodes, verified facts only)`);
      return 0;
    }
    if (slug === "images" && rest[0]) {
      const files = labImages(rest[0]);
      console.log(`✓ ${files.length} web image(s) for ${rest[0]}:\n  ${files.join("\n  ")}`);
      return 0;
    }
    if (slug === "add" && rest[0]) {
      const r = labAdd(rest[0], { exportDir: rest[1] });
      console.log(`✓ ${rest[0]} in Lab manifest (cover: ${r.entry.cover ?? "none"}; ${r.hasLesson ? "lesson ready" : "lesson coming soon"})`);
      return 0;
    }
    console.log(USAGE);
    return 1;
  }
  if (cmd === "sync") {
    syncAll();
    return 0;
  }
  if ((cmd === "music" || cmd === "sfx") && slug === "generate") {
    const force = rest.includes("--force");
    const names = rest.filter((r) => !r.startsWith("--"));
    const targets = cmd === "sfx" && names[0] === "all" ? SFX_NAMES : names;
    if (!targets.length) throw new Error(`usage: bb ${cmd} generate <name>${cmd === "sfx" ? "|all" : ""} [--force]`);
    for (const name of targets) {
      const r = cmd === "music" ? await generateMusic(name, force) : await generateSfx(name, force);
      console.log(`${r.cached ? "✓ cached" : "✓ generated"} ${name} → ${r.file}`);
    }
    return 0;
  }
  if (!cmd || !slug || cmd === "help") {
    console.log(USAGE);
    return cmd ? 0 : 1;
  }
  switch (cmd) {
    case "lint":
      return cmdLint(slug);
    case "approve":
      return cmdApprove(slug, rest.includes("--yes"));
    case "status":
      return cmdStatus(slug);
    case "assets":
      await fetchAssets(loadEpisode(slug), rest.includes("--refresh"));
      syncAll();
      return 0;
    case "candidates": {
      const ep = loadEpisode(slug).episode;
      const [mediaId, altQuery] = rest;
      const m = ep.media[mediaId];
      if (!m || m.type === "map") throw new Error(`no photo/footage media "${mediaId}"`);
      const spec = { ...m, query: altQuery ?? m.query, file: altQuery ? undefined : m.file, pick: 0 };
      const { provider, candidates } = await findCandidates(spec, m.type);
      console.log(`${mediaId}: "${spec.query}" via ${provider ?? "none"}`);
      candidates.slice(0, 12).forEach((c, i) => console.log(`  [${i}] ${c.title} — ${c.author.slice(0, 40)} · ${c.license} · ${c.width}×${c.height}\n       ${c.sourceUrl}`));
      return 0;
    }
    case "mix": {
      const r = mixAudio(loadEpisode(slug));
      console.log(`✓ ${r.file}\n  pre-master ${r.premasterI} LUFS → ${r.integrated} LUFS integrated, ${r.truePeak} dBTP (${r.sfxCount} SFX, limiter ≤${r.limiterDb} dB on peaks)\n  bed: ${r.sources.bed}\n  sfx: ${r.sources.sfx.join(", ")}`);
      return 0;
    }
    case "export": {
      const r = exportEpisode(loadEpisode(slug));
      console.log(`\n✓ exported ${r.dest}\n  ${r.video} + ${r.audio} · ${r.duration.toFixed(2)}s · ${r.integrated} LUFS · ${r.truePeak} dBTP`);
      const lab = labAdd(slug, { exportDir: r.dest });
      console.log(`✓ BlackBox Lab: ${slug} added to the hub (${lab.hasLesson ? "lesson ready" : "lesson coming soon"}) — commit + push apps/lab to publish`);
      return 0;
    }
    case "voice": {
      const l = loadEpisode(slug);
      await generateVoice(l, rest.includes("--force"));
      for (const p of await generateVoicePatches(l, rest.includes("--force-patches")))
        console.log(`${p.cached ? "✓ cached" : "✓ generated"} voice patch ${p.beat} (${p.chars} chars of text)${p.headers && Object.keys(p.headers).length ? ` · ${Object.entries(p.headers).map(([k, v]) => `${k}: ${v}`).join(", ")}` : ""}`);
      const e = editedVoice(l);
      if (e) {
        const st = e.plan.stats;
        const spoken = spokenWordCount(fullScript(l.episode));
        console.log(`${e.cached ? "✓ cached" : "✓ rendered"} gapless edit → ${e.wav}`);
        console.log(`  take ${st.originalSec.toFixed(2)} s → ${st.editedSec.toFixed(2)} s of speech (${st.removedSec.toFixed(2)} s of gaps and breaths cut; file ${e.plan.duration.toFixed(2)} s)`);
        console.log(`  pace: ${spoken} spoken words / ${st.editedSec.toFixed(2)} s = ${((spoken / st.editedSec) * 60).toFixed(1)} wpm · ${st.words} written / ${st.editedSec.toFixed(2)} s = ${st.wpm.toFixed(1)} wpm`);
        if (st.gridDeviation.length)
          console.log(`  grid: ${st.gridDeviation.length} words, max deviation ${(Math.max(...st.gridDeviation.map(Math.abs)) * 1000).toFixed(3)} ms, tempos ${st.gridTempos.map((t) => t.toFixed(2)).join(" ")}`);
      }
      syncAll();
      return 0;
    }
    default:
      console.log(USAGE);
      return 1;
  }
};

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(e instanceof EpisodeError || e instanceof Error ? `✗ ${e.message}` : e);
    process.exit(1);
  });
