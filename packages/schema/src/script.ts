import type { Beat, Episode } from "./episode";

/** Narration text sent to TTS: markup removed, whitespace normalised. */
export const spokenText = (text: string) =>
  text.replace(/[*|]/g, " ").replace(/\s+/g, " ").replace(/\s+([.,!?;:])/g, "$1").trim();

export type HeadlineToken = { word: string; emphasisGroup: number | null; chunk: number };

/** Split beat markup into words, tagging emphasis groups and headline chunks. */
export const headlineTokens = (beat: Beat): HeadlineToken[] => {
  const out: HeadlineToken[] = [];
  let chunk = 0;
  let group = 0;
  let inEmphasis = false;
  for (const part of beat.text.split(/(\*|\|)/)) {
    if (part === "|") chunk++;
    else if (part === "*") {
      if (inEmphasis) group++;
      inEmphasis = !inEmphasis;
    } else {
      for (const word of part.split(/\s+/).filter(Boolean)) {
        // Punctuation split off by markup ("*1.3 milliseconds*.") joins the previous word.
        if (/^[.,!?;:]+$/.test(word) && out.length) out[out.length - 1].word += word;
        else out.push({ word, emphasisGroup: inEmphasis ? group : null, chunk });
      }
    }
  }
  return out;
};

/** Full narration, beats joined in order. This exact string is what TTS reads. */
export const fullScript = (ep: Episode) => ep.beats.map((b) => spokenText(b.text)).join(" ");

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Documentary narration pace used for duration estimates (words per second). */
export const WORDS_PER_SECOND = 2.5;
