/**
 * Episode 3 lesson: "Can you spot the fake army?"
 * Discovered automatically by the Lab site (apps/lab/src/lib/lessons.ts).
 */
import { q, type LessonModule } from "@lab/kit";
import { F } from "./facts";
import { quiz } from "./quiz";
import { SpotTheFake } from "./SpotTheFake";

const cites = [
  "ga_unit_size",
  "ga_divisions_faked",
  "ga_dummy_weight",
  "ga_real_tank_weight",
  "ga_deceptions",
  "ga_viersen_div_a",
  "ga_viersen_div_b",
  "ga_viersen_purpose",
  "ga_viersen_best",
  "ga_viersen_casualties",
  "ga_sound_range",
] as const satisfies readonly (keyof typeof F.all)[];

export const lesson: LessonModule = {
  slug: "003-ghost-army",
  title: "Can you spot the fake army?",
  intro: q`The Ghost Army fooled German recon with rubber tanks, recorded engines and fake radio. Play the analyst, then the deceiver.`,
  playLabel: "Rounds",
  Play: SpotTheFake,
  quiz,
  modelNote: q`The field is illustrative: how many tanks it holds and which are rubber are game choices, not a historical dummy count. At a distance every tank is drawn from the same outline on purpose; real wartime identification used more than silhouette, from shadows and track marks to aerial photos compared over days. The binocular view, the radio lines and the analyst's verdicts are a simplified model, and the engine and radio sounds are stand-ins generated in your browser, not wartime recordings. The sound trucks' reach of up to ${F.ref("ga_sound_range")} comes from the National WWII Museum and PBS, not the official history.`,
  cites,
};
