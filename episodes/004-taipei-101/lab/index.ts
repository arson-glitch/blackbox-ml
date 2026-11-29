/**
 * Episode 4 lesson: "Can you calm a skyscraper?", with the written story below it.
 * Discovered automatically by the Lab site (apps/lab/src/lib/lessons.ts).
 */
import { q, type LessonModule } from "@lab/kit";
import { article } from "./article";
import { CalmTheTower } from "./CalmTheTower";
import { F } from "./facts";
import { quiz } from "./quiz";

const cites = [
  "t101_architect",
  "t101_completed",
  "t101_height",
  "t101_floors",
  "t101_peaks",
  "t101_bamboo",
  "t101_wind_form",
  "tmd_purpose",
  "tmd_passive",
  "tmd_on_show",
  "tmd_shaft_open",
  "tmd_floor",
  "tmd_diameter",
  "tmd_layers",
  "tmd_plate",
  "tmd_mass",
  "tmd_cables",
  "tmd_cable_length",
  "tmd_hydraulic",
  "tmd_swing_limit",
  "tmd_builder",
  "tmd_spire",
  "tmd_why_pendulum",
  "tmd_soudelor_swing",
  "tmd_soudelor_year",
  "damper_baby",
] as const satisfies readonly (keyof typeof F.all)[];

export const lesson: LessonModule = {
  slug: "004-taipei-101",
  title: "Can you calm a skyscraper?",
  intro: q`Taipei 101 hangs a ${F.ref("tmd_mass", { unit: "" })}-metric-ton steel ball near its top. Push a tower with wind, then tune the ball to calm it.`,
  playLabel: "Tune",
  Play: CalmTheTower,
  quiz,
  modelNote: q`The simulator is a textbook two-mass model (a tower and a pendulum ball with a damper between them), not Taipei 101's engineering model. The tower's mass, stiffness, natural period and damping, the ball's mass ratio, the wind and quake strength, and the scale of the swing are illustrative: our sources don't give them. "Classic textbook tuning" is Den Hartog's rule for a damper on a lightly damped structure. The real damper is passive, so nothing drives it.`,
  cites,
  article,
};
