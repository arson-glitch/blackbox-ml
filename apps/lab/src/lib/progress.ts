/**
 * Duolingo-style progress, stored only in this browser (no account, no backend, no tracking).
 *
 * Streak = consecutive local calendar days on which at least one lesson was completed.
 * Every read/write is guarded: private windows and blocked storage simply mean "no progress".
 */

export const STORAGE_KEY = "blackbox-lab:v1";

export type Completion = { day: string; score: number; total: number; best?: number };
export type Progress = {
  v: 1;
  completed: Record<string, Completion>;
  streak: { count: number; last: string | null };
};

export const empty = (): Progress => ({ v: 1, completed: {}, streak: { count: 0, last: null } });

/** YYYY-MM-DD in the player's local time zone. */
export const localDay = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d + n));
};

/** The streak as it stands today: still alive if the last completion was today or yesterday. */
export const currentStreak = (p: Progress, today: string = localDay()) =>
  p.streak.last === today || p.streak.last === addDays(today, -1) ? p.streak.count : 0;

/** Pure update, so it can be unit-tested without storage. */
export const withCompletion = (p: Progress, slug: string, c: Omit<Completion, "day">, today: string = localDay()): Progress => {
  const prev = p.completed[slug];
  const best = c.best === undefined ? prev?.best : Math.max(c.best, prev?.best ?? -Infinity);
  const streak =
    p.streak.last === today
      ? p.streak
      : { count: p.streak.last === addDays(today, -1) ? p.streak.count + 1 : 1, last: today };
  return {
    ...p,
    completed: { ...p.completed, [slug]: { day: today, score: Math.max(c.score, prev?.score ?? 0), total: c.total, ...(best !== undefined ? { best } : {}) } },
    streak,
  };
};

const isProgress = (x: unknown): x is Progress =>
  !!x && typeof x === "object" && (x as Progress).v === 1 && typeof (x as Progress).completed === "object" && typeof (x as Progress).streak?.count === "number";

export const load = (): Progress => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isProgress(parsed) ? parsed : empty();
  } catch {
    return empty();
  }
};

export const save = (p: Progress) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: progress just isn't remembered */
  }
};

export const recordCompletion = (slug: string, c: Omit<Completion, "day">) => {
  const next = withCompletion(load(), slug, c);
  save(next);
  return next;
};
