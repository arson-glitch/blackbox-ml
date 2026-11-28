/**
 * Quiz copy. Literal text may not contain digits (bb lint --lab); every number is a
 * verified fact (F.ref) or a distractor derived from one by an explicit factor (F.wrong).
 */
import { q, type QuizQuestion } from "@lab/kit";
import { F } from "./facts";

export const quiz: QuizQuestion[] = [
  {
    prompt: q`Left alone, how fast did a twitch in the X-29's nose double?`,
    choices: [q`${F.wrong("x29_time_to_double", 10)}`, q`${F.ref("x29_time_to_double")}`, q`${F.wrong("x29_time_to_double", 0.25)}`],
    answer: 1,
    explain: q`About every ${F.ref("x29_time_to_double")}. Even a fast human reaction, around ${F.ref("human_reaction")}, is slower than that.`,
  },
  {
    prompt: q`How unstable was the X-29 designed to be?`,
    choices: [q`${F.ref("x29_unstable")}`, q`${F.wrong("x29_unstable", 1 / 7)}`, q`${F.wrong("x29_unstable", 2)}`],
    answer: 0,
    explain: q`About ${F.ref("x29_unstable")} statically unstable, on purpose. Relaxing stability removes most of the tail's trim load, and the flight computers supply the stability instead.`,
  },
  {
    prompt: q`How often did the X-29's flight computers issue control commands?`,
    choices: [q`${F.wrong("x29_fcs_rate", 0.25)}`, q`${F.wrong("x29_fcs_rate", 0.025)}`, q`${F.ref("x29_fcs_rate")}`],
    answer: 2,
    explain: q`About ${F.ref("x29_fcs_rate")}, from three digital flight computers, each backed by an analog one.`,
  },
];
