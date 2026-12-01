/**
 * Voice patches: re-voice one beat (e.g. a garbled line) without re-voicing the script.
 *
 * A patch is a separate, small TTS take of one beat's line, whose TTS text may spell things
 * out differently (a number written as words, "thirty-two thousand, seven hundred
 * sixty-eight"). The CLI appends the patch audio after the main take, so the source stays
 * one file; here we only map the patch's words onto the beat's script tokens and splice
 * them into the take's word list. Captions keep the script's tokens ("32,768."), with the
 * patch's timings. Pure and deterministic.
 */
import type { Episode } from "./episode";
import { headlineTokens } from "./script";
import type { AlignedWord } from "./timeline";

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Map a patch take's words onto script tokens. Word tokens must match the patch word
 * one-to-one (ignoring case and punctuation); a token with digits takes every patch word
 * up to the next token's word (its spoken expansion), as one span. Throws on a mismatch.
 */
export const mapPatchWords = (tokens: readonly string[], patch: readonly AlignedWord[]): AlignedWord[] => {
  const out: AlignedWord[] = [];
  let j = 0;
  tokens.forEach((tok, i) => {
    if (j >= patch.length) throw new Error(`voice patch: ran out of patch words at "${tok}"`);
    if (/\d/.test(tok)) {
      const next = tokens[i + 1];
      const first = patch[j]!;
      let last = first;
      j++;
      while (j < patch.length && (next === undefined || norm(patch[j]!.text) !== norm(next))) last = patch[j++]!;
      out.push({ text: tok, start: first.start, end: last.end });
      return;
    }
    if (norm(patch[j]!.text) !== norm(tok)) throw new Error(`voice patch: expected "${tok}", patch says "${patch[j]!.text}"`);
    out.push({ text: tok, start: patch[j]!.start, end: patch[j]!.end });
    j++;
  });
  if (j !== patch.length) throw new Error(`voice patch: ${patch.length - j} patch word(s) left over ("${patch[j]!.text}"…)`);
  return out;
};

export type PatchTake = { beat: string; words: AlignedWord[]; /** Where the patch audio starts in the combined source (s). */ offset: number };

/**
 * The take's word list with each patched beat's words replaced by its patch's (mapped to the
 * script tokens and shifted by the patch's offset in the combined source).
 */
export const applyVoicePatches = (ep: Pick<Episode, "beats">, take: readonly AlignedWord[], patches: readonly PatchTake[]): AlignedWord[] => {
  const out = [...take];
  let first = 0;
  const ranges = new Map<string, { first: number; tokens: string[] }>();
  for (const b of ep.beats) {
    const tokens = headlineTokens(b).map((t) => t.word);
    ranges.set(b.id, { first, tokens });
    first += tokens.length;
  }
  if (first !== take.length) throw new Error(`voice patch: take has ${take.length} words, script has ${first}`);
  for (const p of patches) {
    const r = ranges.get(p.beat);
    if (!r) throw new Error(`voice patch: unknown beat "${p.beat}"`);
    const mapped = mapPatchWords(r.tokens, p.words);
    mapped.forEach((w, k) => (out[r.first + k] = { text: w.text, start: w.start + p.offset, end: w.end + p.offset }));
  }
  return out;
};
