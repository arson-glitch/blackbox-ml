/**
 * The post's "how it works" illustration, drawn at build time by the simulator's own
 * drawing code (draw.ts) into SVG: both towers in the opening wind, frozen at the moment
 * the damped tower leans one way and its ball has swung the other. No text, no digits.
 */
import { SvgCanvas } from "@lab/kit";
import { drawScene } from "./draw";
import { F } from "./facts";
import { defaultViewParams, metresPerUnit, steadyState, TIME_SCALE, TmdSim } from "./tmd";
import { DT, frameOf, Trace, warmUp } from "./view";

export const DIAGRAM_SIZE = { width: 680, height: 320 } as const;
const BALL_EXAGGERATION = 2.4;

export const tmdDiagramSvg = (label: string) => {
  const sim = new TmdSim({ ...defaultViewParams(), yLimit: F.value("tmd_swing_limit") / 100 / metresPerUnit(F.value("tmd_soudelor_swing")) });
  const trace = new Trace();
  warmUp(sim, trace);

  // Over the next forcing period, find the instant that best shows the lag: tower right, ball left
  // (each as a fraction of its own steady amplitude).
  const ss = steadyState(sim.p);
  const probe = new TmdSim(sim.p);
  probe.s = { ...sim.s };
  probe.bare = { ...sim.bare };
  let bestT = 0;
  let bestScore = -Infinity;
  for (let t = 0; t < (2 * Math.PI) / sim.p.omega; t += DT) {
    const score = probe.s.x / ss.x - probe.s.y / ss.y;
    if (score > bestScore) {
      bestScore = score;
      bestT = t;
    }
    probe.step(DT);
  }
  trace.run(sim, bestT / TIME_SCALE);

  const c = new SvgCanvas(DIAGRAM_SIZE.width, DIAGRAM_SIZE.height);
  const frame = frameOf(sim, trace, { ballAt: F.value("tmd_floor") / F.value("t101_floors"), struts: F.value("tmd_hydraulic") });
  // A still can't show motion, so the ball's out-of-step offset is drawn larger than the model's (not to scale).
  drawScene(c.asContext(), DIAGRAM_SIZE.width, DIAGRAM_SIZE.height, { ...frame, ballY: frame.ballY * BALL_EXAGGERATION });
  return c.toSvg({ label, class: "story__svg" });
};
