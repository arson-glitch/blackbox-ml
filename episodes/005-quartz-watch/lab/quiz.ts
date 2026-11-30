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
    prompt: q`How does the watch get from that down to one tick a second?`,
    choices: [q`It halves the signal, fifteen times`, q`It divides by ten, twice (that was Marrison's clock)`, q`It slows the crystal down`, q`It skips most vibrations at random`],
    answer: 0,
    explain: q`A chain of ${F.ref("divider_stages", { unit: "" })} halving stages: ${F.ref("quartz_freq", { unit: "" })} is two multiplied by itself fifteen times, so halving it fifteen times lands exactly on one. Marrison's early clock divided by ten instead, twice.`,
  },
  {
    prompt: q`Which watch was the first quartz wristwatch sold to the public?`,
    choices: [q`The Swiss CEH prototype`, q`Seiko's Quartz-Astron`, q`The Girard-Perregaux movement that set the standard`],
    answer: 1,
    explain: q`The Seiko Quartz-Astron went on sale in Tokyo on Christmas Day, ${F.ref("astron_sold")}. NIST counts the Swiss CEH prototype as the first quartz watch, but the Astron was the first sold to the public.`,
  },
];
