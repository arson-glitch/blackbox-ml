/**
 * Quiz copy. Literal text may not contain digits (bb lint --lab); every number is a
 * verified fact (F.ref) or a distractor derived from one by an explicit factor (F.wrong).
 */
import { q, type QuizQuestion } from "@lab/kit";
import { F } from "./facts";

export const quiz: QuizQuestion[] = [
  {
    prompt: q`How many times a second does a quartz watch crystal usually vibrate?`,
    choices: [q`${F.ref("quartz_freq")}`, q`${F.wrong("quartz_freq", 0.5)}`, q`${F.wrong("quartz_freq", 2)}`],
    answer: 0,
    explain: q`NIST: the crystal usually vibrates at ${F.ref("quartz_freq")}, and the watch counts that down to one-second ticks.`,
  },
  {
    prompt: q`With a ${F.ref("quartz_freq")} crystal, how does the watch get down to one tick a second?`,
    choices: [q`It halves the signal, fifteen times`, q`It divides by ten, twice (that was Marrison's reducing gear)`, q`It slows the crystal down`, q`It skips most vibrations at random`],
    answer: 0,
    explain: q`NIST: the frequency is counted by dividing it by ${F.ref("quartz_freq", { unit: "" })} to make one-second ticks. ${F.ref("quartz_freq", { unit: "" })} is two multiplied by itself fifteen times, so a ${F.ref("divider_stages", { unit: "" })}-stage divider that halves at each stage lands exactly on one. Marrison's "reducing gear" divided by ten instead, twice.`,
  },
  {
    prompt: q`Which watch was the first quartz wristwatch sold to the public?`,
    choices: [q`The Swiss CEH prototype`, q`Seiko's Quartz-Astron`, q`The Girard-Perregaux movement that set the standard`],
    answer: 1,
    explain: q`The Seiko Quartz-Astron was introduced in Tokyo on December twenty-fifth, ${F.ref("astron_sold")}: the first quartz wristwatch sold to the public. NIST says the Swiss CEH's Beta prototype qualifies as the first quartz watch, and after Girard-Perregaux's movement, NIST says, its frequency became the standard for the quartz watch industry.`,
  },
];
