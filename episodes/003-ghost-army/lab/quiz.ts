/**
 * Quiz copy. Literal text may not contain digits (bb lint --lab); every number is a
 * verified fact (F.ref) or a distractor derived from one by an explicit factor (F.wrong).
 */
import { q, type QuizQuestion } from "@lab/kit";
import { F } from "./facts";

const casualties = { unit: "casualties" };

export const quiz: QuizQuestion[] = [
  {
    prompt: q`How much did one of the Ghost Army's rubber M-4 tank dummies weigh, fully inflated?`,
    choices: [q`${F.wrong("ga_dummy_weight", 1 / 3)}`, q`${F.ref("ga_dummy_weight")}`, q`${F.wrong("ga_dummy_weight", 10)}`],
    answer: 1,
    explain: q`About ${F.ref("ga_dummy_weight")}, light enough for a few soldiers to set up by hand. Real tanks weighed ${F.ref("ga_real_tank_weight")}.`,
  },
  {
    prompt: q`How many full-scale tactical deceptions did the Ghost Army carry out?`,
    choices: [q`${F.ref("ga_deceptions", { unit: "" })}`, q`${F.wrong("ga_deceptions", 1 / 3, { unit: "" })}`, q`${F.wrong("ga_deceptions", 5, { unit: "" })}`],
    answer: 0,
    explain: q`${F.ref("ga_deceptions")}. The last was Operation Viersen, the unit's final mission, at the Rhine.`,
  },
  {
    prompt: q`In Operation Viersen, about how many casualties did the two real divisions take in the initial Rhine crossing?`,
    choices: [q`About ${F.wrong("ga_viersen_casualties", 100, casualties)}`, q`About ${F.wrong("ga_viersen_casualties", 10, casualties)}`, q`About ${F.ref("ga_viersen_casualties", casualties)}`],
    answer: 2,
    explain: q`About ${F.ref("ga_viersen_casualties", casualties)}. While the Ghost Army played the ${F.ref("ga_viersen_div_a", { unit: "" })}th and ${F.ref("ga_viersen_div_b", { unit: "" })}th Infantry Divisions, the real ones slipped away in the dark, and the Germans were completely tricked.`,
  },
];
