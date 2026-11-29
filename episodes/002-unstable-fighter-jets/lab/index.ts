/**
 * Episode 2 lesson: "Can you fly an unstable jet?"
 * Discovered automatically by the Lab site (apps/lab/src/lib/lessons.ts).
 */
import { q, type LessonModule } from "@lab/kit";
import { F } from "./facts";
import { FlyTheX29 } from "./FlyTheX29";
import { quiz } from "./quiz";

const cites = ["x29_unstable", "x29_time_to_double", "x29_fcs_rate", "x29_triplex", "human_reaction", "static_stability"] as const satisfies readonly (keyof typeof F.all)[];

export const lesson: LessonModule = {
  slug: "002-unstable-fighter-jets",
  title: "Can you fly an unstable jet?",
  intro: q`The X-29 was built to be unstable. Fly it without its flight computer, then with it.`,
  playLabel: "Fly",
  Play: FlyTheX29,
  quiz,
  modelNote: q`The pitch error grows exponentially, doubling every ${F.ref("x29_time_to_double")} as in the X-29's verified time-to-double; real pitch dynamics change with speed, altitude and configuration, and the real control laws were far more complex than this single-gain controller. The A/B/C vote illustrates redundancy in general, not the X-29's exact redundancy-management logic, and the red limit lines are a game rule. Your reaction time includes your screen's and keyboard's own delay.`,
  cites,
};
