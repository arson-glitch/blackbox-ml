/**
 * Tuned mass damper: a two-mass model, shared by the Lab sim and the video diagram.
 * Pure maths, no DOM.
 *
 * Non-dimensional and ILLUSTRATIVE. Our sources give the ball (mass, size, cables,
 * dampers, swing limit) but not the tower's mass, stiffness, damping or natural period,
 * so those are set to plausible textbook values:
 *
 *   tower  x:  x'' + 2ζt·x' + x = μ·(ωd²·y + 2ζd·ωd·y') + F(t) − a(t)
 *   ball   y:  y'' = −(ωd²·y + 2ζd·ωd·y') − x'' − a(t)        (y = swing relative to the tower)
 *
 * Time is in units where the tower's natural frequency is 1 rad per unit. μ = ball mass /
 * tower mass, ωd = f (the tuning ratio), ζd = hydraulic damping ratio. Wind pushes the tower
 * (F); a quake shakes the ground (a), which acts on both masses.
 */

export type Input = "wind" | "quake";

export type Params = {
  /** Mass ratio, ball / tower (illustrative). */
  mu: number;
  /** Tuning ratio: ball frequency / tower frequency. */
  f: number;
  /** Hydraulic damping ratio of the ball. */
  zetaD: number;
  /** Tower's own structural damping ratio (illustrative). */
  zetaT: number;
  /** Forcing amplitude (model units) and frequency (relative to the tower's). */
  amp: number;
  omega: number;
  input: Input;
  /** Damper switched off: the right-hand tower behaves like the bare one. */
  damperOn: boolean;
  /** Bumper ring: |y| is held at or below this (model units); Infinity = no ring. */
  yLimit: number;
  /** Fraction of relative speed kept when the ball hits the ring. */
  restitution: number;
};

/** Den Hartog's classic optimum for a damper on an undamped structure under harmonic force. */
export const denHartog = (mu: number) => ({ f: 1 / (1 + mu), zetaD: Math.sqrt((3 * mu) / (8 * Math.pow(1 + mu, 3))) });

/** One tower period takes this many real seconds on screen in the Lab (sped up, illustrative). */
export const PERIOD_ON_SCREEN = 1.6;
/** Model time units per real second on screen. */
export const TIME_SCALE = (2 * Math.PI) / PERIOD_ON_SCREEN;

/** Illustrative defaults: a 2% mass ratio and a lightly damped tower, at the textbook tuning. */
export const MU_DEFAULT = 0.02;
export const ZETA_T = 0.01;

export const defaultParams = (): Params => ({
  mu: MU_DEFAULT,
  ...denHartog(MU_DEFAULT),
  zetaT: ZETA_T,
  amp: 0.01,
  omega: 1,
  input: "wind",
  damperOn: true,
  yLimit: Infinity,
  restitution: 0.3,
});

export type State = { x: number; v: number; y: number; w: number };

const forcing = (p: Params, t: number) => p.amp * Math.sin(p.omega * t);

/** Derivatives of the damped tower + ball. */
const deriv = (p: Params, t: number, s: State): State => {
  const g = forcing(p, t);
  const F = p.input === "wind" ? g : 0;
  const a = p.input === "quake" ? g : 0;
  const wd = p.f;
  const ballForce = p.damperOn ? wd * wd * s.y + 2 * p.zetaD * wd * s.w : 0; // per unit ball mass
  const xdd = -s.x - 2 * p.zetaT * s.v + (p.damperOn ? p.mu * ballForce : 0) + F - a;
  const ydd = p.damperOn ? -ballForce - xdd - a : 0;
  return { x: s.v, v: xdd, y: s.w, w: ydd };
};

/** Bare tower (no ball at all): same input. */
const derivBare = (p: Params, t: number, x: number, v: number) => {
  const g = forcing(p, t);
  return -x - 2 * p.zetaT * v + (p.input === "wind" ? g : -g);
};

/** Energy of the tower + ball (per unit tower mass): kinetic + spring. */
export const energy = (p: Params, s: State) =>
  0.5 * (s.v * s.v + s.x * s.x) + (p.damperOn ? 0.5 * p.mu * ((s.v + s.w) ** 2 + p.f * p.f * s.y * s.y) : 0);

/**
 * Both towers, side by side, under the same input. Fixed-step RK4.
 * `absorbedHyd` / `absorbedStruct` / `absorbedBump` accumulate the energy each sink has taken.
 */
export class TmdSim {
  t = 0;
  s: State = { x: 0, v: 0, y: 0, w: 0 };
  bare = { x: 0, v: 0 };
  absorbedHyd = 0;
  absorbedStruct = 0;
  absorbedBump = 0;
  bumps = 0;
  /** True on the step the ball reached the ring. */
  bumped = false;
  /** Lock-in sums at the forcing frequency (exponentially weighted): phase of x and y. */
  private lock = { xs: 0, xc: 0, ys: 0, yc: 0 };

  constructor(public p: Params) {}

  /**
   * Jump straight to the steady-state sway for the current wind (t = 0 of the forced
   * response), as if it had been blowing for a long time. Both towers, same input.
   * Quake input (or no input) starts from rest instead.
   */
  setSteady() {
    this.reset();
    const p = this.p;
    if (p.input !== "wind" || p.amp === 0) return;
    const ph = steadyPhasors(p);
    const at = (z: C) => ({ pos: z[1], vel: p.omega * z[0] }); // Im(Z·e^{iΩt}) and its derivative at t = 0
    const x = at(ph.X);
    const y = at(ph.Y);
    const b = at(ph.bare);
    this.s = { x: x.pos, v: x.vel, y: y.pos, w: y.vel };
    this.bare = { x: b.pos, v: b.vel };
    this.lock = { xs: ph.X[0] / 2, xc: ph.X[1] / 2, ys: ph.Y[0] / 2, yc: ph.Y[1] / 2 };
  }

  reset() {
    this.t = 0;
    this.s = { x: 0, v: 0, y: 0, w: 0 };
    this.bare = { x: 0, v: 0 };
    this.absorbedHyd = this.absorbedStruct = this.absorbedBump = 0;
    this.bumps = 0;
    this.lock = { xs: 0, xc: 0, ys: 0, yc: 0 };
  }

  step(dt: number) {
    const p = this.p;
    const t = this.t;
    const s = this.s;
    const add = (a: State, b: State, k: number): State => ({ x: a.x + b.x * k, v: a.v + b.v * k, y: a.y + b.y * k, w: a.w + b.w * k });
    const k1 = deriv(p, t, s);
    const k2 = deriv(p, t + dt / 2, add(s, k1, dt / 2));
    const k3 = deriv(p, t + dt / 2, add(s, k2, dt / 2));
    const k4 = deriv(p, t + dt, add(s, k3, dt));
    const next: State = {
      x: s.x + (dt / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
      v: s.v + (dt / 6) * (k1.v + 2 * k2.v + 2 * k3.v + k4.v),
      y: s.y + (dt / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
      w: s.w + (dt / 6) * (k1.w + 2 * k2.w + 2 * k3.w + k4.w),
    };
    // Energy sinks (trapezoid on the step).
    const wd = p.f;
    if (p.damperOn) this.absorbedHyd += p.mu * 2 * p.zetaD * wd * 0.5 * (s.w * s.w + next.w * next.w) * dt;
    this.absorbedStruct += 2 * p.zetaT * 0.5 * (s.v * s.v + next.v * next.v) * dt;

    // Bumper ring: an inelastic bounce off the stop; the kinetic energy lost is "absorbed".
    this.bumped = false;
    if (p.damperOn && Math.abs(next.y) > p.yLimit) {
      const sign = Math.sign(next.y);
      next.y = sign * p.yLimit;
      if (next.w * sign > 0) {
        const before = 0.5 * p.mu * (next.v + next.w) ** 2;
        next.w = -p.restitution * next.w;
        const after = 0.5 * p.mu * (next.v + next.w) ** 2;
        this.absorbedBump += Math.max(0, before - after);
        this.bumps++;
        this.bumped = true;
      }
    }
    this.s = next;

    // Bare tower: the same RK4 on (x, v).
    const b = this.bare;
    const fb = (tt: number, x: number, v: number): [number, number] => [v, derivBare(p, tt, x, v)];
    const [b1x, b1v] = fb(t, b.x, b.v);
    const [b2x, b2v] = fb(t + dt / 2, b.x + (b1x * dt) / 2, b.v + (b1v * dt) / 2);
    const [b3x, b3v] = fb(t + dt / 2, b.x + (b2x * dt) / 2, b.v + (b2v * dt) / 2);
    const [b4x, b4v] = fb(t + dt, b.x + b3x * dt, b.v + b3v * dt);
    this.bare = { x: b.x + (dt / 6) * (b1x + 2 * b2x + 2 * b3x + b4x), v: b.v + (dt / 6) * (b1v + 2 * b2v + 2 * b3v + b4v) };

    // Lock-in at the forcing frequency, ~3 forcing periods of memory.
    const tau = (3 * 2 * Math.PI) / Math.max(0.05, p.omega);
    const k = Math.min(1, dt / tau);
    const sn = Math.sin(p.omega * this.t);
    const cs = Math.cos(p.omega * this.t);
    const L = this.lock;
    L.xs += (s.x * sn - L.xs) * k;
    L.xc += (s.x * cs - L.xc) * k;
    L.ys += (s.y * sn - L.ys) * k;
    L.yc += (s.y * cs - L.yc) * k;

    this.t += dt;
  }

  /** How far the ball's swing lags the tower's sway, in degrees (0-180); null when too small to tell. */
  phaseLagDeg(): number | null {
    const L = this.lock;
    const ax = Math.hypot(L.xs, L.xc);
    const ay = Math.hypot(L.ys, L.yc);
    if (ax < 1e-9 || ay < 1e-9) return null;
    // x ≈ A sin(Ωt + φ): sum(x·sin) ∝ cos φ, sum(x·cos) ∝ sin φ.
    const phx = Math.atan2(L.xc, L.xs);
    const phy = Math.atan2(L.yc, L.ys);
    let lag = ((phx - phy) * 180) / Math.PI;
    lag = ((lag % 360) + 360) % 360;
    return lag > 180 ? 360 - lag : lag;
  }
}

// ───────────── steady state (analytic) ─────────────

type C = [number, number];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const cdiv = (a: C, b: C): C => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const cabs = (a: C) => Math.hypot(a[0], a[1]);

/** Complex steady-state responses to wind forcing amp·sin(Ωt): x = Im(X·e^{iΩt}), likewise Y and the bare tower. */
const steadyPhasors = (p: Params, omega = p.omega) => {
  const s: C = [0, omega];
  const s2: C = [-omega * omega, 0];
  const A = cadd(cadd(s2, cmul([2 * p.zetaT, 0], s)), [1, 0]);
  const wd = p.f;
  const Cd: C = cadd([wd * wd, 0], cmul([2 * p.zetaD * wd, 0], s));
  const Bf = cadd(cadd(s2, cmul([2 * p.zetaD * wd, 0], s)), [wd * wd, 0]);
  const bare = cdiv([p.amp, 0], A);
  if (!p.damperOn) return { X: bare, Y: [0, 0] as C, bare };
  const den = cadd(cmul(A, Bf), cmul([p.mu, 0], cmul(s2, Cd)));
  const X = cdiv(cmul([p.amp, 0], Bf), den);
  const Y = cdiv(cmul([-1, 0], cmul(s2, X)), Bf);
  return { X, Y, bare };
};

/**
 * Steady-state amplitudes for wind forcing of amplitude `amp` at frequency Ω:
 * tower |X|, ball swing |Y| (relative), the bare tower, and the lag of Y behind X in degrees.
 */
export const steadyState = (p: Params, omega = p.omega) => {
  const { X, Y, bare: Xb } = steadyPhasors(p, omega);
  const bare = cabs(Xb);
  if (!p.damperOn) return { x: bare, y: 0, bare, lagDeg: null as number | null };
  const r = cdiv(Y, X);
  let lag = (-Math.atan2(r[1], r[0]) * 180) / Math.PI;
  lag = ((lag % 360) + 360) % 360;
  return { x: cabs(X), y: cabs(Y), bare, lagDeg: lag > 180 ? 360 - lag : lag };
};

/** Peak tower amplitude over a frequency sweep, and where it happens. */
export const sweepPeaks = (p: Params, from = 0.6, to = 1.4, n = 1600) => {
  const xs: { omega: number; x: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const omega = from + ((to - from) * i) / n;
    xs.push({ omega, x: steadyState(p, omega).x });
  }
  const peaks = xs.filter((pt, i) => i > 0 && i < xs.length - 1 && pt.x > xs[i - 1]!.x && pt.x >= xs[i + 1]!.x);
  const max = xs.reduce((m, pt) => (pt.x > m.x ? pt : m), xs[0]!);
  return { max, peaks, curve: xs };
};

// ───────────── scale (illustrative) ─────────────

/** Strength slider (0..1) → forcing amplitude. */
export const AMP_MAX = 0.03;
/** The Lab's opening view: wind on resonance at this strength, the ball at the textbook tuning. */
export const DEFAULT_STRENGTH = 0.35;
export const defaultViewParams = (): Params => ({ ...defaultParams(), amp: DEFAULT_STRENGTH * AMP_MAX, omega: 1 });
/** The Soudelor preset's strength: chosen so the ball swings about 1 m at the textbook tuning, on resonance. */
export const SOUDELOR_STRENGTH = 0.5;

/**
 * Metres of ball swing per model unit. ILLUSTRATIVE: fixed so the Soudelor preset
 * (wind, on resonance, textbook tuning, default mass ratio) gives `soudelorMetres`
 * of steady swing, the figure reported by Power Transmission Engineering.
 */
export const metresPerUnit = (soudelorMetres: number) => {
  const p = { ...defaultParams(), amp: SOUDELOR_STRENGTH * AMP_MAX, omega: 1 };
  return soudelorMetres / steadyState(p).y;
};
