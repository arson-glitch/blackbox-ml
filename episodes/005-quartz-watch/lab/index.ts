/**
 * Episode 5 lesson: "Can you count a crystal down to one second?", with the written story below it.
 * Discovered automatically by the Lab site (apps/lab/src/lib/lessons.ts).
 */
import { q, type LessonModule } from "@lab/kit";
import { article } from "./article";
import { F } from "./facts";
import { HalvingMachine } from "./HalvingMachine";
import { quiz } from "./quiz";

const cites = [
  "quartz_freq",
  "count_to_second",
  "divide_accuracy",
  "drift_offset",
  "drift_watch",
  "drift_seconds",
  "pendulum_window",
  "divider_stages",
  "standard_after_gp350",
  "curie_piezo",
  "curie_inverse",
  "marrison_problem",
  "marrison_year",
  "marrison_crystal",
  "marrison_credit",
  "marrison_divider",
  "marrison_accuracy",
  "horton_general_radio",
  "rack_sized",
  "seven_programs",
  "frei_freq",
  "frei_stages",
  "beta1_first",
  "astron_sold",
  "astron_freq",
  "astron_stages",
  "astron_accuracy",
  "astron_price",
  "one_step",
  "tuning_fork_standard",
] as const satisfies readonly (keyof typeof F.all)[];

export const lesson: LessonModule = {
  slug: "005-quartz-watch",
  title: "Can you count a crystal down to one second?",
  intro: q`A quartz watch crystal usually vibrates ${F.ref("quartz_freq", { unit: "" })} times a second. Chain up dividers until it ticks once a second.`,
  playLabel: "Count",
  Play: HalvingMachine,
  quiz,
  modelNote: q`The machine is a drawing, not a circuit simulation. The crystal frequencies, the stage counts, Marrison's divide-by-ten gear and the drift figures come from NIST, the IEEE and Seiko. The fork's speed, swing and bending shape are illustrative, LEDs on stages too fast to see show a steady glow, the pendulum bar's scale is illustrative, and the machine has no temperature effect.`,
  cites,
  article,
};
