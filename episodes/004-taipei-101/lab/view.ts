/**
 * What the Lab view of the model shares between the live simulator and the static
 * diagram in the post: the sway trace buffer, the silent warm-up that fills it, and
 * the snapshot handed to drawScene.
 */
import type { Frame } from "./draw";
import { TIME_SCALE, type TmdSim } from "./tmd";

/** Model step (model time units). */
export const DT = 0.02;
/** The trace shows the last 10 s on screen, in this many samples. */
export const TRACE_N = 360;
export const TRACE_SECONDS = 10;

export class Trace {
  bare = new Float32Array(TRACE_N);
  damped = new Float32Array(TRACE_N);
  len = 0;
  private acc = 0;

  push(bare: number, damped: number) {
    if (this.len < TRACE_N) this.len++;
    else {
      this.bare.copyWithin(0, 1);
      this.damped.copyWithin(0, 1);
    }
    this.bare[this.len - 1] = bare;
    this.damped[this.len - 1] = damped;
  }

  /** Advance `sim` by `realSeconds` of screen time, sampling the trace as it goes. Calls `onStep` after each model step. */
  run(sim: TmdSim, realSeconds: number, onStep?: () => void) {
    const every = TRACE_SECONDS / TRACE_N;
    const steps = Math.round((realSeconds * TIME_SCALE) / DT);
    for (let i = 0; i < steps; i++) {
      sim.step(DT);
      onStep?.();
      this.acc += DT / TIME_SCALE;
      while (this.acc >= every) {
        this.acc -= every;
        this.push(sim.bare.x, sim.s.x);
      }
    }
  }

  clear() {
    this.bare.fill(0);
    this.damped.fill(0);
    this.len = 0;
    this.acc = 0;
  }
}

/** Steady sway with a full trace behind it, as if the wind had been blowing for a while. */
export const warmUp = (sim: TmdSim, trace: Trace) => {
  sim.setSteady();
  trace.clear();
  trace.run(sim, TRACE_SECONDS);
};

export const frameOf = (sim: TmdSim, trace: Trace, extra: { ballAt: number; struts: number; bump?: number; reduced?: boolean; traceScale?: number }): Frame => ({
  bareX: sim.bare.x,
  dampedX: sim.s.x,
  ballY: sim.s.y,
  yLimit: sim.p.yLimit,
  damperOn: sim.p.damperOn,
  bump: extra.bump ?? 0,
  reduced: extra.reduced ?? false,
  traceBare: trace.bare,
  traceDamped: trace.damped,
  traceLen: trace.len,
  ballAt: extra.ballAt,
  struts: extra.struts,
  ...(extra.traceScale !== undefined ? { traceScale: extra.traceScale } : {}),
});
