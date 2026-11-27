import type { Episode } from "./episode";
import type { ResolvedMedia } from "./media";
import { headlineTokens, spokenText, WORDS_PER_SECOND } from "./script";

/** A spoken word with timing in seconds. */
export type AlignedWord = { text: string; start: number; end: number };

export type TimelineWord = AlignedWord & {
  beat: string;
  chunk: number;
  /** Unique per beat+group, e.g. "b01-hook:0"; null when not emphasised. */
  emphasis: string | null;
};

export type TimelineBeat = { id: string; start: number; end: number };

export type Timeline = {
  source: "voice" | "estimated";
  duration: number;
  beats: TimelineBeat[];
  words: TimelineWord[];
};

/** Data handed from the CLI to the video package for one episode. */
export type EpisodeData = {
  episode: Episode;
  timeline: Timeline;
  /** Path under video/public (for staticFile), or null when not voiced yet. */
  audio: string | null;
  /** Media by id; null when declared but not fetched yet (`bb assets`). */
  media: Record<string, ResolvedMedia | null>;
};

const LEAD_IN = 0.12; // a beat's visuals start slightly before its first word
const TAIL = 0.7; // hold after the last word, then hard cut
const BEAT_PAUSE = 0.3; // estimated pause between beats when there is no audio

/**
 * Builds beat and word timing. With `aligned` (from TTS) timings are real;
 * without it they're estimated from the voice speed so scenes can be built
 * before voicing.
 */
export const buildTimeline = (ep: Episode, aligned: AlignedWord[] | null): Timeline => {
  const perBeat = ep.beats.map((b) => {
    const tokens = headlineTokens(b);
    const spoken = spokenText(b.text).split(" ");
    if (tokens.length !== spoken.length) {
      throw new Error(`${b.id}: ${tokens.length} headline tokens vs ${spoken.length} spoken words — check markup`);
    }
    return { beat: b, tokens };
  });
  const total = perBeat.reduce((n, p) => n + p.tokens.length, 0);

  let times: AlignedWord[];
  if (aligned) {
    if (aligned.length !== total) throw new Error(`alignment has ${aligned.length} words, script has ${total}`);
    times = aligned;
  } else {
    const step = 1 / (WORDS_PER_SECOND * (ep.voice.settings.speed ?? 1));
    let t = 0.2;
    times = [];
    for (const p of perBeat) {
      for (const tok of p.tokens) {
        times.push({ text: tok.word, start: t, end: t + step * 0.9 });
        t += step;
      }
      t += BEAT_PAUSE;
    }
  }

  const words: TimelineWord[] = [];
  let i = 0;
  for (const p of perBeat) {
    for (const tok of p.tokens) {
      const w = times[i++];
      words.push({
        text: tok.word,
        start: w.start,
        end: w.end,
        beat: p.beat.id,
        chunk: tok.chunk,
        emphasis: tok.emphasisGroup === null ? null : `${p.beat.id}:${tok.emphasisGroup}`,
      });
    }
  }

  const firstWord = (id: string) => words.find((w) => w.beat === id)!;
  const lastEnd = words[words.length - 1].end;
  const beats: TimelineBeat[] = ep.beats.map((b, k) => ({
    id: b.id,
    start: k === 0 ? 0 : Math.max(0, firstWord(b.id).start - LEAD_IN),
    end: 0,
  }));
  beats.forEach((b, k) => (b.end = k < beats.length - 1 ? beats[k + 1].start : lastEnd + TAIL));

  return { source: aligned ? "voice" : "estimated", duration: lastEnd + TAIL, beats, words };
};

/** Groups ElevenLabs character alignment into whitespace-separated words. */
export const wordsFromCharacters = (chars: string[], starts: number[], ends: number[]): AlignedWord[] => {
  const out: AlignedWord[] = [];
  let cur: AlignedWord | null = null;
  chars.forEach((c, k) => {
    if (/\s/.test(c)) {
      if (cur) out.push(cur);
      cur = null;
    } else if (!cur) cur = { text: c, start: starts[k], end: ends[k] };
    else {
      cur.text += c;
      cur.end = ends[k];
    }
  });
  if (cur) out.push(cur);
  return out;
};
