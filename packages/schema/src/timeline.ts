import type { Episode } from "./episode";
import type { ResolvedMedia } from "./media";
import { headlineTokens, spokenText, WORDS_PER_SECOND } from "./script";
import { playedWords } from "./voice-edit";
import type { SfxName } from "./primitives";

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
  /** Where pieces of the narration file sit on the timeline (beat pauses); absent = one piece at 0. */
  voiceSegments?: VoiceSegment[];
  /** Media by id; null when declared but not fetched yet (`bb assets`). */
  media: Record<string, ResolvedMedia | null>;
};

const LEAD_IN = 0.12; // a beat's visuals start slightly before its first word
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
    // Gapless edit: the edited take's own timings (pauseBefore is already folded into them).
    times = playedWords(ep, aligned);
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

  // Per-beat pauses: every word from a pausing beat on moves later by the pauses so far.
  const words: TimelineWord[] = [];
  let i = 0;
  let shift = 0;
  for (const p of perBeat) {
    if (p !== perBeat[0] && !(aligned && ep.voiceEdit)) shift += p.beat.pauseBefore ?? 0;
    for (const tok of p.tokens) {
      const w = times[i++];
      words.push({
        text: tok.word,
        start: w.start + shift,
        end: w.end + shift,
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
    start: k === 0 ? 0 : Math.max(0, firstWord(b.id).start - (b.leadInSec ?? LEAD_IN)),
    end: 0,
  }));
  const tail = ep.format.outroSec ?? 0.7;
  beats.forEach((b, k) => (b.end = k < beats.length - 1 ? beats[k + 1].start : lastEnd + tail));

  return { source: aligned ? "voice" : "estimated", duration: lastEnd + tail, beats, words };
};

/** A piece of the narration file placed on the episode timeline (seconds). */
export type VoiceSegment = { from: number; to: number | null; at: number };

/**
 * How to lay the single TTS take onto the timeline when beats have `pauseBefore`:
 * the take is cut halfway through the natural gap before each pausing beat, and each
 * piece starts later by the pauses so far. With no pauses this is one segment at 0.
 */
export const voiceSegments = (ep: Episode, aligned: AlignedWord[]): VoiceSegment[] => {
  const segs: VoiceSegment[] = [{ from: 0, to: null, at: 0 }];
  // An edited take already carries its pauses: it plays as one piece.
  if (ep.voiceEdit) return segs;
  let i = 0;
  let shift = 0;
  for (const b of ep.beats) {
    const n = headlineTokens(b).length;
    const pause = b.pauseBefore ?? 0;
    if (pause > 0 && i > 0) {
      const cut = (aligned[i - 1].end + aligned[i].start) / 2;
      shift += pause;
      segs[segs.length - 1].to = cut;
      segs.push({ from: cut, to: null, at: cut + shift });
    }
    i += n;
  }
  return segs;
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

/** One sound effect placed on the episode timeline. */
export type SfxCuePlaced = { name: SfxName; at: number; durSec?: number; gainDb: number; beat: string };

/** Seconds a sound starts before its anchor: whooshes swell into a cut, whips just lead it. */
export const SFX_LEAD: Partial<Record<SfxName, number>> = { whoosh: 0.45, whip: 0.08 };

/**
 * Every SFX cue of an episode, in time order. Plain names in `beat.sfx` land on the beat's
 * cut (the original behaviour); cue objects can land on the first emphasis, every word, the
 * beat's end or an offset; `sfxAuto.chunk` adds one on every caption chunk as it pops on.
 * Times are rounded to whole video frames, like the visuals they sit under.
 */
export const sfxCues = (ep: Episode, tl: Timeline): SfxCuePlaced[] => {
  const fps = ep.format.fps;
  const snap = (t: number) => Math.max(0, Math.round(t * fps) / fps);
  const out: SfxCuePlaced[] = [];
  ep.beats.forEach((b, k) => {
    const tb = tl.beats[k]!;
    const words = tl.words.filter((w) => w.beat === b.id);
    for (const c of b.sfx) {
      const cue = typeof c === "string" ? { name: c, at: "start" as const, gainDb: 0, durSec: undefined } : c;
      const lead = SFX_LEAD[cue.name] ?? 0;
      const anchors =
        cue.at === "start"
          ? [tb.start]
          : cue.at === "end"
            ? [tb.end]
            : cue.at === "emphasis"
              ? [(words.find((w) => w.emphasis) ?? words[0])!.start]
              : cue.at === "words"
                ? words.map((w) => w.start)
                : [tb.start + cue.at];
      for (const a of anchors) out.push({ name: cue.name, at: snap(a - lead), gainDb: cue.gainDb, beat: b.id, ...(cue.durSec ? { durSec: cue.durSec } : {}) });
    }
  });
  const auto = ep.sfxAuto;
  if (auto?.chunk) {
    // A chunk pops on with its first word (an emphasised phrase pops on as a unit).
    const seen = new Set<string>();
    for (const w of tl.words) {
      const key = `${w.beat}:${w.chunk}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (auto.skipBeatStart && w.chunk === 0) continue;
      out.push({ name: auto.chunk, at: snap(w.start), gainDb: auto.gainDb, beat: w.beat });
    }
  }
  if (auto?.emphasis) {
    // One sound per emphasised phrase, on its first word.
    const seen = new Set<string>();
    for (const w of tl.words) {
      if (!w.emphasis || seen.has(`${w.beat}:${w.emphasis}`)) continue;
      seen.add(`${w.beat}:${w.emphasis}`);
      out.push({ name: auto.emphasis, at: snap(w.start), gainDb: auto.gainDb, beat: w.beat });
    }
  }
  // Never two sounds on the same frame: keep the most important one.
  const sorted = out.sort((a, b) => a.at - b.at || SFX_PRIORITY.indexOf(a.name) - SFX_PRIORITY.indexOf(b.name) || a.name.localeCompare(b.name));
  const kept: SfxCuePlaced[] = [];
  for (const c of sorted) if (!kept.some((k) => Math.abs(k.at - c.at) < 0.5 / fps)) kept.push(c);
  return kept;
};

/** Which sound wins when two land on the same frame (first = most important). */
const SFX_PRIORITY: readonly string[] = ["subhit", "stamp", "whip", "whoosh", "glitch", "zap", "blip", "tick", "click", "ticker", "pop"];
