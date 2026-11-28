import { describe, expect, it } from "vitest";
import { currentStreak, empty, withCompletion } from "./progress";

describe("streak", () => {
  it("starts at one, grows on consecutive days, ignores repeats on the same day", () => {
    let p = withCompletion(empty(), "a", { score: 1, total: 3 }, "2026-11-27");
    expect(p.streak).toEqual({ count: 1, last: "2026-11-27" });
    p = withCompletion(p, "b", { score: 2, total: 3 }, "2026-11-27");
    expect(p.streak.count).toBe(1);
    p = withCompletion(p, "a", { score: 3, total: 3 }, "2026-11-28");
    expect(p.streak.count).toBe(2);
  });

  it("crosses month boundaries", () => {
    const p = withCompletion(withCompletion(empty(), "a", { score: 1, total: 3 }, "2026-11-30"), "a", { score: 1, total: 3 }, "2026-12-01");
    expect(p.streak.count).toBe(2);
  });

  it("resets after a missed day, and reads as zero once broken", () => {
    let p = withCompletion(empty(), "a", { score: 1, total: 3 }, "2026-11-20");
    expect(currentStreak(p, "2026-11-21")).toBe(1);
    expect(currentStreak(p, "2026-11-22")).toBe(0);
    p = withCompletion(p, "a", { score: 1, total: 3 }, "2026-11-22");
    expect(p.streak.count).toBe(1);
  });

  it("keeps the best score and best result", () => {
    let p = withCompletion(empty(), "a", { score: 3, total: 3, best: 1.4 }, "2026-11-27");
    p = withCompletion(p, "a", { score: 1, total: 3, best: 0.9 }, "2026-11-27");
    expect(p.completed.a).toMatchObject({ score: 3, best: 1.4 });
  });
});
