import { describe, expect, it } from "vitest";
import { Episode } from "./episode";
import { planVoiceEdit } from "./voice-edit";
import { applyVoicePatches, mapPatchWords } from "./voice-patch";
import type { AlignedWord } from "./timeline";

const w = (text: string, start: number, end: number): AlignedWord => ({ text, start, end });

describe("mapPatchWords", () => {
  const tokens = ["The", "chip", "just", "counts", "to", "32,768."];
  const patch = [
    w("The", 0.1, 0.2),
    w("chip", 0.22, 0.4),
    w("just", 0.42, 0.55),
    w("counts", 0.57, 0.8),
    w("to", 0.82, 0.9),
    w("thirty-two", 0.92, 1.3),
    w("thousand,", 1.32, 1.7),
    w("seven", 1.75, 2.0),
    w("hundred", 2.02, 2.3),
    w("sixty-eight.", 2.32, 2.8),
  ];

  it("maps words one-to-one and a number token to its whole spoken span", () => {
    const m = mapPatchWords(tokens, patch);
    expect(m.map((x) => x.text)).toEqual(tokens);
    expect(m[0]).toEqual(w("The", 0.1, 0.2));
    expect(m[5]).toEqual(w("32,768.", 0.92, 2.8));
  });

  it("maps a number in the middle up to the next script word", () => {
    const m = mapPatchWords(["about", "1,100", "soldiers"], [w("about", 0, 0.2), w("eleven", 0.25, 0.5), w("hundred", 0.5, 0.8), w("soldiers.", 0.85, 1.3)]);
    expect(m[1]).toEqual(w("1,100", 0.25, 0.8));
    expect(m[2]!.text).toBe("soldiers");
  });

  it("fails loudly when the patch doesn't say the script's words", () => {
    expect(() => mapPatchWords(tokens, [w("A", 0, 0.1), ...patch.slice(1)])).toThrow(/expected "The"/);
    expect(() => mapPatchWords(["one", "two"], [w("one", 0, 0.1)])).toThrow(/ran out/);
    expect(() => mapPatchWords(["one"], [w("one", 0, 0.1), w("two", 0.2, 0.3)])).toThrow(/left over/);
  });
});

describe("applyVoicePatches", () => {
  const scene = { kind: "primitive", name: "MediaBackdrop", props: { media: "x" } } as const;
  const ep = Episode.parse({
    schemaVersion: 1,
    slug: "999-test",
    title: "t",
    voice: { provider: "elevenlabs", voiceId: "v", modelId: "m", settings: { stability: 0.5, similarity_boost: 0.75 } },
    facts: [{ id: "f", claim: "c", sources: [{ title: "t", publisher: "p", url: "https://example.org", kind: "primary" }] }],
    beats: [
      { id: "b01-a", text: "It *was*.", scene },
      { id: "b02-b", text: "Count | to *32,768*.", scene },
    ],
    voiceEdit: { keepGapMs: 40, keepGapAfterPunctMs: 90, keepGapAfterSentenceMs: 300, padMs: 25, fadeMs: 5 },
  });
  const take = [w("It", 0.1, 0.3), w("was.", 0.32, 0.6), w("Count", 0.63, 0.9), w("to", 0.92, 1.0), w("32,768.", 1.02, 2.2)];
  const patch = [w("Count", 0.05, 0.3), w("to", 0.32, 0.4), w("thirty-two", 0.45, 0.8), w("thousand,", 0.82, 1.1), w("seven", 1.15, 1.3), w("hundred", 1.32, 1.5), w("sixty-eight.", 1.52, 2.0)];
  const OFFSET = 3; // the patch audio is appended after the 2.5 s take, 0.5 s later
  const patched = applyVoicePatches(ep, take, [{ beat: "b02-b", words: patch, offset: OFFSET }]);

  it("replaces only the patched beat's words, shifted into the combined source", () => {
    expect(patched.slice(0, 2)).toEqual(take.slice(0, 2));
    expect(patched.slice(2)).toEqual([w("Count", 3.05, 3.3), w("to", 3.32, 3.4), w("32,768.", 3.45, 5.0)]);
  });

  it("the edit uses the patch audio and keeps the script's tokens for captions", () => {
    const plan = planVoiceEdit(ep, patched);
    expect(plan.words.map((x) => x.text)).toEqual(["It", "was.", "Count", "to", "32,768."]);
    // The last segment comes from the patch (source time ≥ offset), never from the take's own last line.
    const last = plan.segments[plan.segments.length - 1]!;
    expect(last.from).toBeGreaterThanOrEqual(OFFSET);
    expect(plan.segments.every((s) => s.to <= 0.6 + 0.03 || s.from >= OFFSET - 0.03)).toBe(true);
    // The sentence gap before the patched line is the kept sentence gap, not the 2.4 s jump in the source.
    expect(plan.words[2]!.start - plan.words[1]!.end).toBeCloseTo(0.3, 6);
  });

  it("rejects unknown beats and a take that doesn't match the script", () => {
    expect(() => applyVoicePatches(ep, take, [{ beat: "nope", words: patch, offset: 3 }])).toThrow(/unknown beat/);
    expect(() => applyVoicePatches(ep, take.slice(1), [])).toThrow(/take has/);
  });
});
