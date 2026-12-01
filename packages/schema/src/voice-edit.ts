/**
 * Gapless narration: a pure, deterministic edit plan for one TTS take.
 *
 * Every inter-word silence (and any breath in it) longer than the kept gap is cut down to
 * exactly that gap; each word keeps its own duration, and every later word moves earlier
 * by the time removed. The shifted word list IS the edited take's alignment, so captions,
 * beats and cuts stay synced by construction.
 *
 * Optionally, a run of one-word beats (a countdown) is laid on a fixed grid: word k starts
 * at exactly t0 + k·step. A word longer than its slot is sped up (pitch kept) by at most
 * `maxTempo`; a shorter one is followed by silence. Nothing is ever spliced in from another
 * word: each grid slot holds only its own word's audio.
 *
 * The CLI renders the plan to a WAV (packages/cli/src/voice.ts); this module only plans.
 */
import type { Episode, VoiceEdit } from "./episode";
import { headlineTokens } from "./script";
import type { AlignedWord } from "./timeline";

/** One piece of the source take placed on the edited timeline (seconds). */
export type EditSegment = {
  /** Source span in the original take. */
  from: number;
  to: number;
  /** Where the piece starts on the edited timeline. */
  at: number;
  /** Playback speed (1 = unchanged; >1 = shorter, pitch kept). */
  tempo: number;
};

export type VoiceEditStats = {
  words: number;
  /** First word start → last word end, original take. */
  originalSec: number;
  /** First word start → last word end, edited take. */
  editedSec: number;
  removedSec: number;
  /** Written words per minute over the edited speech span. */
  wpm: number;
  /** Per grid word: its start minus its exact grid time (seconds; 0 by construction). */
  gridDeviation: number[];
  gridTempos: number[];
};

export type VoiceEditPlan = { words: AlignedWord[]; segments: EditSegment[]; duration: number; stats: VoiceEditStats };

const PUNCT_END = /[.,?!:;]["”’)]?$/;
/** A sentence end: . ? ! (with an optional closing quote/bracket). Initials like "J.W." count too; the raw gap caps them. */
const SENTENCE_END = /[.?!]["”’)]?$/;

/** Default settings (mirrors the schema defaults, for plans built from partial objects in tests). */
const withDefaults = (e: Partial<VoiceEdit>): Required<Omit<VoiceEdit, "grid">> & Pick<VoiceEdit, "grid"> => ({
  keepGapMs: e.keepGapMs ?? 40,
  keepGapAfterPunctMs: e.keepGapAfterPunctMs ?? 90,
  keepGapAfterSentenceMs: e.keepGapAfterSentenceMs ?? e.keepGapAfterPunctMs ?? 90,
  padMs: e.padMs ?? 25,
  fadeMs: e.fadeMs ?? 5,
  grid: e.grid ? { ...e.grid, holdLastSec: e.grid.holdLastSec ?? 0.3, maxTempo: e.grid.maxTempo ?? 1.35 } : undefined,
});

/** Word index ranges per beat, in script order. */
const beatRanges = (ep: Pick<Episode, "beats">) => {
  const out = new Map<string, { first: number; count: number }>();
  let i = 0;
  for (const b of ep.beats) {
    const n = headlineTokens(b).length;
    out.set(b.id, { first: i, count: n });
    i += n;
  }
  return out;
};

const r6 = (x: number) => Math.round(x * 1e6) / 1e6;

/** Audio kept after the take's last word (seconds). */
export const FINAL_TAIL_SEC = 0.12;

/**
 * Plans the edit. `aligned` is the raw take's word timing (one entry per script word).
 * Throws if the grid is malformed or a grid word would need more than `maxTempo`.
 */
export const planVoiceEdit = (ep: Pick<Episode, "beats" | "voiceEdit">, aligned: AlignedWord[]): VoiceEditPlan => {
  if (!ep.voiceEdit) throw new Error("planVoiceEdit: episode has no voiceEdit");
  const cfg = withDefaults(ep.voiceEdit);
  const ranges = beatRanges(ep);
  const total = [...ranges.values()].reduce((n, r) => n + r.count, 0);
  if (aligned.length !== total) throw new Error(`voiceEdit: alignment has ${aligned.length} words, script has ${total}`);
  if (!aligned.length) throw new Error("voiceEdit: no words");

  // Extra silence requested by pauseBefore, keyed by the beat's first word.
  const pauseAt = new Map<number, number>();
  for (const b of ep.beats) if ((b.pauseBefore ?? 0) > 0) pauseAt.set(ranges.get(b.id)!.first, b.pauseBefore);

  // Grid words: one per listed beat, consecutive in the script.
  const gridIdx: number[] = [];
  if (cfg.grid) {
    for (const id of cfg.grid.beats) {
      const r = ranges.get(id);
      if (!r) throw new Error(`voiceEdit.grid: unknown beat "${id}"`);
      if (r.count !== 1) throw new Error(`voiceEdit.grid: beat "${id}" has ${r.count} words; grid beats must be one word each`);
      gridIdx.push(r.first);
    }
    gridIdx.forEach((w, k) => {
      if (k > 0 && w !== gridIdx[k - 1]! + 1) throw new Error("voiceEdit.grid: beats must be consecutive in the script");
    });
  }
  const gridPos = new Map(gridIdx.map((w, k) => [w, k]));

  const keepAfter = (i: number) => {
    const t = aligned[i]!.text;
    return (SENTENCE_END.test(t) ? cfg.keepGapAfterSentenceMs : PUNCT_END.test(t) ? cfg.keepGapAfterPunctMs : cfg.keepGapMs) / 1000;
  };
  const pad = cfg.padMs / 1000;

  const words: AlignedWord[] = [];
  const segments: EditSegment[] = [];
  const gridDeviation: number[] = [];
  const gridTempos: number[] = [];

  // Leading silence: keep at most `pad` before the first word.
  const w0 = aligned[0]!;
  const lead = Math.min(w0.start, pad);
  let seg: EditSegment = { from: w0.start - lead, to: w0.end, at: 0, tempo: 1 };
  let shift = seg.at - seg.from; // edited time = source time + shift, inside the open segment
  words.push({ text: w0.text, start: r6(w0.start + shift), end: r6(w0.end + shift) });

  let gridT0 = 0;
  for (let i = 1; i < aligned.length; i++) {
    const prev = aligned[i - 1]!;
    const w = aligned[i]!;
    const k = gridPos.get(i);
    const prevK = gridPos.get(i - 1);

    if (k !== undefined) {
      // Close the open segment, then place this word alone on the grid.
      const prevEndOut = words[i - 1]!.end;
      if (k === 0) gridT0 = prevEndOut + keepAfter(i - 1) + (pauseAt.get(i) ?? 0);
      const slotStart = gridT0 + k * cfg.grid!.stepSec;
      const last = k === gridIdx.length - 1;
      const slot = cfg.grid!.stepSec + (last ? cfg.grid!.holdLastSec : 0);
      const gp = Math.min(pad, (w.start - prev.end) / 2);
      const nextStart = i + 1 < aligned.length ? aligned[i + 1]!.start : w.end + pad;
      const ga = Math.min(pad, (nextStart - w.end) / 2);
      const from = w.start - Math.max(0, gp);
      const to = w.end + Math.max(0, ga);
      // From its grid time, the word plus its tail must end before the next slot's pre-roll (≤ one pad).
      const len = to - w.start;
      const room = slot - pad;
      const tempo = len > room ? len / room : 1;
      if (tempo > cfg.grid!.maxTempo + 1e-9)
        throw new Error(`voiceEdit.grid: "${w.text}" (${len.toFixed(3)} s with its tail) needs tempo ${tempo.toFixed(2)} > maxTempo ${cfg.grid!.maxTempo} to fit a ${slot.toFixed(2)} s slot`);
      // Finish the previous segment (if it isn't itself a grid piece, it's still open).
      if (prevK === undefined) {
        const tail = Math.min(pad, (w.start - prev.end) / 2);
        seg.to = prev.end + Math.max(0, tail);
        segments.push(seg);
      }
      const at = slotStart - (w.start - from) / tempo;
      segments.push({ from, to, at, tempo });
      const start = slotStart;
      words.push({ text: w.text, start: r6(start), end: r6(start + (w.end - w.start) / tempo) });
      gridDeviation.push(r6(start - (gridT0 + k * cfg.grid!.stepSec)));
      gridTempos.push(r6(tempo));
      continue;
    }

    if (prevK !== undefined) {
      // First word after the grid: starts once the last slot (step + hold) is over.
      const last = prevK === gridIdx.length - 1;
      const slotEnd = gridT0 + (prevK + 1) * cfg.grid!.stepSec + (last ? cfg.grid!.holdLastSec : 0);
      const startOut = Math.max(slotEnd, words[i - 1]!.end + keepAfter(i - 1)) + (pauseAt.get(i) ?? 0);
      const gp = Math.min(pad, (w.start - prev.end) / 2);
      seg = { from: w.start - Math.max(0, gp), to: w.end, at: startOut - Math.max(0, gp), tempo: 1 };
      shift = seg.at - seg.from;
      words.push({ text: w.text, start: r6(w.start + shift), end: r6(w.end + shift) });
      continue;
    }

    const gap = w.start - prev.end;
    const keep = keepAfter(i - 1) + (pauseAt.get(i) ?? 0);
    if (gap > keep || pauseAt.has(i)) {
      // Cut: keep `p` after the previous word and before this one, silence for the rest of `keep`.
      const p = Math.max(0, Math.min(pad, keep / 2, gap / 2));
      seg.to = prev.end + p;
      segments.push(seg);
      const startOut = words[i - 1]!.end + keep;
      seg = { from: w.start - p, to: w.end, at: startOut - p, tempo: 1 };
      shift = seg.at - seg.from;
    }
    // Short gaps stay as they are, inside the open segment.
    seg.to = w.end;
    words.push({ text: w.text, start: r6(w.start + shift), end: r6(w.end + shift) });
  }
  // Close the final segment with a longer tail than a splice pad: the last word's release
  // (and a soft breath-out) must ring out fully before the outro, never clipped.
  const lastSrc = aligned[aligned.length - 1]!;
  if (gridPos.get(aligned.length - 1) === undefined) {
    seg.to = lastSrc.end + Math.max(pad, FINAL_TAIL_SEC);
    segments.push(seg);
  }

  const seg2 = segments.map((s) => ({ from: r6(s.from), to: r6(s.to), at: r6(s.at), tempo: s.tempo }));
  // Invariants: pieces never overlap on the edited timeline or reuse source audio.
  seg2.forEach((s, k) => {
    if (s.to <= s.from) throw new Error(`voiceEdit: empty segment ${k}`);
    if (k === 0) return;
    const p = seg2[k - 1]!;
    if (s.at < p.at + (p.to - p.from) / p.tempo - 1e-6) throw new Error(`voiceEdit: segments ${k - 1} and ${k} overlap on the edited timeline (raise keepGapAfterPunctMs or lower padMs)`);
    if (s.from < p.to - 1e-6) throw new Error(`voiceEdit: segments ${k - 1} and ${k} reuse source audio`);
  });
  const lastSeg = seg2[seg2.length - 1]!;
  const duration = r6(lastSeg.at + (lastSeg.to - lastSeg.from) / lastSeg.tempo);
  const originalSec = lastSrc.end - w0.start;
  const editedSec = words[words.length - 1]!.end - words[0]!.start;
  return {
    words,
    segments: seg2,
    duration,
    stats: {
      words: words.length,
      originalSec: r6(originalSec),
      editedSec: r6(editedSec),
      removedSec: r6(originalSec - editedSec),
      wpm: r6((words.length / editedSec) * 60),
      gridDeviation,
      gridTempos,
    },
  };
};

/** Raw take → the alignment the episode actually plays (the edit when `voiceEdit` is set). */
export const playedWords = (ep: Pick<Episode, "beats" | "voiceEdit">, aligned: AlignedWord[]): AlignedWord[] =>
  ep.voiceEdit ? planVoiceEdit(ep, aligned).words : aligned;
