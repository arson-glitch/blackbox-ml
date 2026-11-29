/**
 * Quiz copy. Literal text may not contain digits (bb lint --lab); every number is a
 * verified fact (F.ref) or a distractor derived from one by an explicit factor (F.wrong).
 */
import { q, type QuizQuestion } from "@lab/kit";
import { F } from "./facts";

export const quiz: QuizQuestion[] = [
  {
    prompt: q`When strong wind pushes Taipei 101, what does the golden ball do?`,
    choices: [
      q`It swings out of step with the tower and pulls against the sway`,
      q`It moves in an exact mirror image of the tower`,
      q`It stays perfectly still`,
      q`It pushes the tower further the same way`,
    ],
    answer: 0,
    explain: q`It hangs back like a pendulum and lags the tower, so it ends up pulling against the sway. Taipei 101 says its main purpose is to reduce swaying by strong winds so working in the tower stays comfortable.`,
  },
  {
    prompt: q`How heavy is the damper ball?`,
    choices: [q`${F.wrong("tmd_mass", 0.5)}`, q`${F.ref("tmd_mass")}`, q`${F.wrong("tmd_mass", 2)}`],
    answer: 1,
    explain: q`${F.ref("tmd_mass")}: ${F.ref("tmd_layers")} of steel plate welded into a sphere about ${F.ref("tmd_diameter")} across, hung on ${F.ref("tmd_cables")}.`,
  },
  {
    prompt: q`What stops the ball swinging too far in a rare typhoon or big earthquake?`,
    choices: [q`An electric motor that brakes it`, q`A bumper ring, at ${F.ref("tmd_swing_limit")}`, q`The cables snap tight`],
    answer: 1,
    explain: q`A bumper ring limits the swing to ${F.ref("tmd_swing_limit")}, and ${F.ref("tmd_hydraulic")} under the ball soak up the motion. The system is passive: nothing drives it.`,
  },
];
