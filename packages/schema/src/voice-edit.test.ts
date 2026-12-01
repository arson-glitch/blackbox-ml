import { describe, expect, it } from "vitest";
import { Episode } from "./episode";
import { buildTimeline, sfxCues, voiceSegments, type AlignedWord } from "./timeline";
import { planVoiceEdit } from "./voice-edit";

const scene = { kind: "primitive", name: "MediaBackdrop", props: { media: "x" } } as const;
const base = (beats: { id: string; text: string; [k: string]: unknown }[], extra: Record<string, unknown> = {}) =>
  Episode.parse({
    schemaVersion: 1,
    slug: "999-test",
    title: "t",
    voice: { provider: "elevenlabs", voiceId: "v", modelId: "m", settings: { stability: 0.5, similarity_boost: 0.75 } },
    facts: [{ id: "f", claim: "c", sources: [{ title: "t", publisher: "p", url: "https://example.org", kind: "primary" }] }],
    beats: beats.map((b) => ({ scene, ...b })),
    ...extra,
  });

/** Words laid out with the given durations and gaps (seconds). */
const take = (spec: [string, number, number][], t0 = 0.1): AlignedWord[] => {
  let t = t0;
  return spec.map(([text, dur, gapAfter]) => {
    const w = { text, start: t, end: t + dur };
    t += dur + gapAfter;
    return w;
  });
};

const EDIT = { keepGapMs: 40, keepGapAfterPunctMs: 90, padMs: 25, fadeMs: 5 };

describe("planVoiceEdit: gap tightening", () => {
  const ep = base([{ id: "b01-a", text: "one two three. four five" }], { voiceEdit: EDIT });
  const raw = take([
    ["one", 0.2, 0.3], // long gap → 40 ms
    ["two", 0.25, 0.02], // short gap → untouched (20 ms)
    ["three.", 0.3, 0.6], // after punctuation (with a breath) → 90 ms
    ["four", 0.2, 0.05], // 50 ms > 40 → 40 ms
    ["five", 0.3, 0],
  ]);
  const plan = planVoiceEdit(ep, raw);
  const gaps = plan.words.slice(1).map((w, i) => Number((w.start - plan.words[i]!.end).toFixed(6)));

  it("collapses long gaps to the kept gap and leaves short ones alone", () => {
    expect(gaps).toEqual([0.04, 0.02, 0.09, 0.04]);
  });

  it("keeps every word's duration", () => {
    plan.words.forEach((w, i) => expect(w.end - w.start).toBeCloseTo(raw[i]!.end - raw[i]!.start, 9));
  });

  it("is monotonic, never overlaps, and never reuses source audio", () => {
    for (let i = 1; i < plan.words.length; i++) expect(plan.words[i]!.start).toBeGreaterThanOrEqual(plan.words[i - 1]!.end);
    plan.segments.forEach((s, k) => {
      expect(s.to).toBeGreaterThan(s.from);
      if (k) {
        const p = plan.segments[k - 1]!;
        expect(s.at).toBeGreaterThanOrEqual(p.at + (p.to - p.from) / p.tempo - 1e-9);
        expect(s.from).toBeGreaterThanOrEqual(p.to - 1e-9);
      }
    });
  });

  it("maps each word through its segment (source time + segment offset = edited time)", () => {
    plan.words.forEach((w, i) => {
      const s = plan.segments.find((g) => raw[i]!.start >= g.from - 1e-9 && raw[i]!.end <= g.to + 1e-9)!;
      expect(w.start).toBeCloseTo(s.at + (raw[i]!.start - s.from), 6);
    });
  });

  it("keeps at most one pad of leading silence", () => {
    expect(plan.words[0]!.start).toBeCloseTo(0.025, 9);
  });

  it("reports the removed time and the written wpm", () => {
    expect(plan.stats.removedSec).toBeCloseTo(0.3 - 0.04 + (0.6 - 0.09) + (0.05 - 0.04), 6);
    expect(plan.stats.wpm).toBeCloseTo((5 / plan.stats.editedSec) * 60, 6);
  });

  it("is deterministic", () => {
    expect(planVoiceEdit(ep, raw)).toEqual(plan);
  });
});

describe("planVoiceEdit: sentence ends vs commas", () => {
  const ep = base([{ id: "b01-a", text: "one, two. three four? five" }], { voiceEdit: { ...EDIT, keepGapAfterPunctMs: 120, keepGapAfterSentenceMs: 400 } });
  const raw = take([
    ["one,", 0.2, 0.3], // comma → 120 ms
    ["two.", 0.25, 0.7], // sentence end with a breath → 400 ms
    ["three", 0.2, 0.3], // word join → 40 ms
    ["four?", 0.3, 0.25], // sentence end shorter than its keep → stays 250 ms (capped by the take)
    ["five", 0.3, 0],
  ]);
  const plan = planVoiceEdit(ep, raw);
  const gaps = plan.words.slice(1).map((w, i) => Number((w.start - plan.words[i]!.end).toFixed(6)));

  it("keeps more room after a sentence end than after a comma, never more than the take had", () => {
    expect(gaps).toEqual([0.12, 0.4, 0.04, 0.25]);
  });

  it("defaults the sentence keep to the punctuation keep (old episodes unchanged)", () => {
    const old = planVoiceEdit(base([{ id: "b01-a", text: "one, two. three four? five" }], { voiceEdit: { ...EDIT, keepGapAfterPunctMs: 120 } }), raw);
    expect(old.words.slice(1).map((w, i) => Number((w.start - old.words[i]!.end).toFixed(6)))).toEqual([0.12, 0.12, 0.04, 0.12]);
  });
});

describe("planVoiceEdit: countdown grid", () => {
  const beats = [
    { id: "b01-lead", text: "you halve it." },
    ...["Half.", "Half.", "Eight.", "One."].map((t, k) => ({ id: `b0${k + 2}-g`, text: t })),
    { id: "b06-after", text: "one pulse" },
  ];
  const grid = { beats: ["b02-g", "b03-g", "b04-g", "b05-g"], stepSec: 0.3, holdLastSec: 0.3, maxTempo: 1.35 };
  const ep = base(beats, { voiceEdit: { ...EDIT, grid } });
  const raw = take([
    ["you", 0.15, 0.03],
    ["halve", 0.25, 0.03],
    ["it.", 0.2, 0.4],
    ["Half.", 0.22, 0.35], // fits a 0.3 s slot as is
    ["Half.", 0.3, 0.2], // 0.3 + tail > 0.25 room → sped up
    ["Eight.", 0.24, 0.3],
    ["One.", 0.3, 0.5], // last: step + hold
    ["one", 0.2, 0.04],
    ["pulse", 0.3, 0],
  ]);
  const plan = planVoiceEdit(ep, raw);

  it("starts every grid word exactly on t0 + k·step", () => {
    const t0 = plan.words[3]!.start;
    expect(t0).toBeCloseTo(plan.words[2]!.end + 0.09, 9);
    [3, 4, 5, 6].forEach((i, k) => expect(plan.words[i]!.start).toBeCloseTo(t0 + k * 0.3, 9));
    expect(plan.stats.gridDeviation.every((d) => Math.abs(d) < 1e-9)).toBe(true);
  });

  it("speeds up only an over-long grid word, within maxTempo, and keeps it inside its slot", () => {
    expect(plan.stats.gridTempos[0]).toBe(1);
    expect(plan.stats.gridTempos[1]).toBeGreaterThan(1);
    expect(plan.stats.gridTempos[1]).toBeLessThanOrEqual(1.35);
    const s = plan.segments.find((g) => g.tempo > 1)!;
    expect(s.at + (s.to - s.from) / s.tempo).toBeLessThanOrEqual(plan.words[5]!.start);
  });

  it("starts the next word after the last slot (step + hold)", () => {
    const t0 = plan.words[3]!.start;
    expect(plan.words[7]!.start).toBeCloseTo(t0 + 4 * 0.3 + 0.3, 9);
  });

  it("puts the grid beats' cuts exactly on their words (leadInSec: 0)", () => {
    const ep2 = base(
      beats.map((b) => (grid.beats.includes(b.id) ? { ...b, leadInSec: 0 } : b)),
      { voiceEdit: { ...EDIT, grid } },
    );
    const tl = buildTimeline(ep2, raw);
    grid.beats.forEach((id, k) => expect(tl.beats.find((b) => b.id === id)!.start).toBeCloseTo(plan.words[3 + k]!.start, 9));
    // 0.3 s at 30 fps is 9 frames: consecutive cuts are exactly 9 frames apart.
    const frames = grid.beats.map((id) => tl.beats.find((b) => b.id === id)!.start * 30);
    for (let k = 1; k < frames.length; k++) expect(frames[k]! - frames[k - 1]!).toBeCloseTo(9, 6);
  });

  it("fails loudly when a word can't fit its slot within maxTempo", () => {
    const tight = base(beats, { voiceEdit: { ...EDIT, grid: { ...grid, maxTempo: 1.05 } } });
    expect(() => planVoiceEdit(tight, raw)).toThrow(/maxTempo/);
  });

  it("rejects grid beats that aren't one word or aren't consecutive", () => {
    expect(() => planVoiceEdit(base(beats, { voiceEdit: { ...EDIT, grid: { ...grid, beats: ["b01-lead", "b02-g"] } } }), raw)).toThrow(/one word/);
    expect(() => planVoiceEdit(base(beats, { voiceEdit: { ...EDIT, grid: { ...grid, beats: ["b02-g", "b04-g"] } } }), raw)).toThrow(/consecutive/);
  });
});

describe("episodes without voiceEdit are unchanged", () => {
  const beats = [
    { id: "b01-a", text: "one two." },
    { id: "b02-b", text: "three four", pauseBefore: 0.5 },
  ];
  const raw = take([
    ["one", 0.2, 0.1],
    ["two.", 0.2, 0.4],
    ["three", 0.2, 0.1],
    ["four", 0.2, 0],
  ]);

  it("keeps the raw timings plus pauseBefore, and the old voice segments", () => {
    const ep = base(beats);
    const tl = buildTimeline(ep, raw);
    expect(tl.words.map((w) => w.start)).toEqual([raw[0]!.start, raw[1]!.start, raw[2]!.start + 0.5, raw[3]!.start + 0.5]);
    expect(voiceSegments(ep, raw)).toHaveLength(2);
    expect(tl.beats[1]!.start).toBeCloseTo(raw[2]!.start + 0.5 - 0.12, 9);
  });

  it("folds pauseBefore into the edit when voiceEdit is set (one voice segment)", () => {
    const ep = base(beats, { voiceEdit: EDIT });
    const tl = buildTimeline(ep, raw);
    expect(tl.words[2]!.start - tl.words[1]!.end).toBeCloseTo(0.09 + 0.5, 9);
    expect(voiceSegments(ep, raw)).toEqual([{ from: 0, to: null, at: 0 }]);
  });
});

describe("sfxCues", () => {
  const ep = base(
    [
      { id: "b01-a", text: "one *two* | three", sfx: ["subhit", { name: "tick", at: "words" }] },
      { id: "b02-b", text: "four | five", sfx: ["whoosh", "whip", { name: "pop", at: "emphasis" }, { name: "ticker", at: 0.2, durSec: 1, gainDb: -3 }] },
    ],
    { sfxAuto: { chunk: "pop", skipBeatStart: true } },
  );
  const raw = take([
    ["one", 0.2, 0.1],
    ["two", 0.2, 0.1],
    ["three", 0.2, 0.4],
    ["four", 0.2, 0.1],
    ["five", 0.2, 0],
  ]);
  const tl = buildTimeline(ep, raw);
  const cues = sfxCues(ep, tl);
  const snap = (t: number) => Math.round(t * 30) / 30;

  it("keeps plain names on the cut, with the whoosh/whip leads", () => {
    expect(cues.find((c) => c.name === "subhit")!.at).toBe(0);
    expect(cues.find((c) => c.name === "whoosh")!.at).toBe(snap(tl.beats[1]!.start - 0.45));
    expect(cues.find((c) => c.name === "whip")!.at).toBe(snap(tl.beats[1]!.start - 0.08));
  });

  it("places word, emphasis, offset and chunk cues", () => {
    expect(cues.filter((c) => c.name === "tick").map((c) => c.at)).toEqual(tl.words.filter((w) => w.beat === "b01-a").map((w) => snap(w.start)));
    expect(cues.find((c) => c.name === "ticker")).toMatchObject({ at: snap(tl.beats[1]!.start + 0.2), durSec: 1, gainDb: -3 });
    // b02 has no emphasis: falls back to its first word.
    const pops = cues.filter((c) => c.name === "pop").map((c) => c.at);
    expect(pops).toContain(snap(tl.words[3]!.start));
    // Auto chunk pops skip each beat's first chunk: only "three" and "five" chunks.
    expect(pops).toContain(snap(tl.words[4]!.start));
    expect(pops).not.toContain(snap(tl.words[0]!.start));
    // "three" gets a word tick on the same frame, and the tick wins (no doubled sounds).
    expect(pops).not.toContain(snap(tl.words[2]!.start));
    expect(cues.filter((c) => c.at === snap(tl.words[2]!.start)).map((c) => c.name)).toEqual(["tick"]);
  });

  it("is sorted by time and never puts two sounds on one frame", () => {
    for (let i = 1; i < cues.length; i++) {
      expect(cues[i]!.at).toBeGreaterThanOrEqual(cues[i - 1]!.at);
      expect(Math.round(cues[i]!.at * 30)).not.toBe(Math.round(cues[i - 1]!.at * 30));
    }
  });

  it("can sound only the bracket-highlighted phrases instead of every chunk", () => {
    const ep2 = base([{ id: "b01-a", text: "one *two three* | four *five*" }], { sfxAuto: { emphasis: "pop" } });
    const raw2 = take([
      ["one", 0.2, 0.1],
      ["two", 0.2, 0.1],
      ["three", 0.2, 0.1],
      ["four", 0.2, 0.1],
      ["five", 0.2, 0],
    ]);
    const tl2 = buildTimeline(ep2, raw2);
    expect(sfxCues(ep2, tl2).map((c) => [c.name, c.at])).toEqual([
      ["pop", snap(tl2.words[1]!.start)],
      ["pop", snap(tl2.words[4]!.start)],
    ]);
  });
});
