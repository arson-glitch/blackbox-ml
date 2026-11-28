/**
 * A deliberately simple pitch model of an unstable jet. Pure and deterministic
 * (seeded RNG, fixed time step), so it can be unit-tested and replayed.
 *
 *   θ̇ = λ·θ + A·u + turbulence,   λ = ln 2 / t₂
 *
 * θ is the pitch error in degrees, t₂ the time for an uncorrected error to double
 * (the X-29's verified time-to-double), u ∈ [−1, 1] the elevator command and A its
 * authority. With no input, θ(t) = θ₀·2^(t/t₂).
 *
 * Mode "manual": u is the player. Mode "fbw": three channels compute u at the
 * flight-computer rate, a voter takes the median (the odd one out loses), and the
 * player's input is only a small disturbance on top.
 */

export type SimParams = {
  /** Seconds for an uncorrected error to double (fact x29_time_to_double). */
  doubleTimeSec: number;
  /** Flight-computer corrections per second (fact x29_fcs_rate). */
  controlRateHz: number;
  /** |θ| at which the jet departs controlled flight. */
  failDeg: number;
  /** Pitch rate from full elevator, °/s. */
  authorityDegPerSec: number;
  /** Size of the gust that starts the divergence, °. */
  gustDeg: number;
  /** Turbulence strength, °/s (random walk). */
  turbulence: number;
  /** In fbw mode, how much of the player's stick still reaches the elevator. */
  pilotShareFbw: number;
  /** A manual flight that lasts this long counts as a win. */
  winAfterSec: number;
};

/**
 * Game rules, not facts (tuned so a human lasts ~1–3 s: hard, but you feel it slip away).
 * The doubling time and the computer rate always come from verified facts.
 */
export const DEFAULTS: Omit<SimParams, "doubleTimeSec" | "controlRateHz"> = {
  failDeg: 30,
  authorityDegPerSec: 120,
  gustDeg: 0.5,
  turbulence: 3,
  pilotShareFbw: 0.35,
  winAfterSec: 10,
};

export type Mode = "manual" | "fbw";
export type Phase = "waiting" | "flying" | "crashed" | "won";

/** Fixed physics step. */
export const DT = 1 / 240;

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const clamp = (v: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v));
export const median3 = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

export class PitchSim {
  readonly p: SimParams;
  readonly mode: Mode;
  readonly lambda: number;
  private rand: () => number;

  phase: Phase = "waiting";
  /** Seconds since start. */
  t = 0;
  /** Seconds the gust hits (random, so it can't be anticipated). */
  readonly gustAt: number;
  theta = 0;
  /** Seconds survived since the gust. */
  flown = 0;
  /** Seconds from gust to the player's first input; null until they react. */
  reaction: number | null = null;
  /** Last elevator command actually applied, for drawing. */
  elevator = 0;
  private turb = 0;

  // ── flight computer (fbw) ──
  /** Commands issued so far. */
  corrections = 0;
  /** Latest command per channel A, B, C. */
  channels: [number, number, number] = [0, 0, 0];
  /** Channel currently misbehaving (−1 = none). */
  faulty = -1;
  /** Corrections issued while one channel was faulty (each one outvoted it). */
  outvoted = 0;
  /** Channel failures injected so far. */
  faults = 0;
  private held = 0;
  private nextTick = 0;
  private faultUntil = 0;
  private nextFault: number;
  /** Elevator history at each correction, for the control tape. */
  readonly tape: number[] = [];

  constructor(params: Pick<SimParams, "doubleTimeSec" | "controlRateHz"> & Partial<SimParams>, mode: Mode, seed = 1) {
    this.p = { ...DEFAULTS, ...params };
    this.mode = mode;
    this.lambda = Math.LN2 / this.p.doubleTimeSec;
    this.rand = mulberry32(seed);
    this.gustAt = mode === "manual" ? 0.8 + this.rand() * 0.9 : 0.4;
    this.nextFault = 1.5 + this.rand();
  }

  /** Proportional gain that places the closed-loop pole at −2λ (fast, well damped at the computer's rate). */
  private get gain() {
    return (3 * this.lambda) / this.p.authorityDegPerSec;
  }

  private computerTick() {
    const ideal = clamp(-this.gain * this.theta);
    this.channels = [0, 1, 2].map((i) => clamp(ideal + (this.rand() - 0.5) * 0.04 * (i + 1))) as [number, number, number];
    if (this.faulty >= 0) this.channels[this.faulty] = this.rand() < 0.5 ? 1 : -1; // hard-over failure
    const [a, b, c] = this.channels;
    this.held = median3(a, b, c);
    if (this.faulty >= 0) this.outvoted++;
    this.corrections++;
    this.tape.push(this.held);
    if (this.tape.length > 160) this.tape.shift();
  }

  /** Advance one fixed step. `stick` is the player's input in [−1, 1] (positive = nose up). */
  step(stick: number) {
    if (this.phase === "crashed" || this.phase === "won") return;
    const dt = DT;
    this.t += dt;
    const input = clamp(stick);

    if (this.phase === "waiting") {
      if (this.t < this.gustAt) return; // perfectly balanced until disturbed
      this.phase = "flying";
      this.theta = (this.rand() < 0.5 ? -1 : 1) * this.p.gustDeg;
    }

    this.flown += dt;
    if (input !== 0 && this.reaction === null) this.reaction = this.flown;

    if (this.mode === "fbw") {
      if (this.faulty >= 0 && this.t >= this.faultUntil) this.faulty = -1;
      if (this.faulty < 0 && this.t >= this.nextFault) {
        this.faulty = Math.floor(this.rand() * 3);
        this.faults++;
        this.faultUntil = this.t + 0.7;
        this.nextFault = this.t + 2 + this.rand() * 1.5;
      }
      while (this.t >= this.nextTick) {
        this.computerTick();
        this.nextTick += 1 / this.p.controlRateHz;
      }
      this.elevator = clamp(this.held + this.p.pilotShareFbw * input);
    } else {
      this.elevator = input;
    }

    this.turb = this.turb * 0.98 + (this.rand() - 0.5) * this.p.turbulence * 0.4;
    this.theta += (this.lambda * this.theta + this.p.authorityDegPerSec * this.elevator + this.turb) * dt;

    if (Math.abs(this.theta) >= this.p.failDeg) {
      this.theta = Math.sign(this.theta) * this.p.failDeg;
      this.phase = "crashed";
    } else if (this.mode === "manual" && this.flown >= this.p.winAfterSec) {
      this.phase = "won";
    }
  }

  /** Run for `seconds` with a stick function (for tests and replays). */
  run(seconds: number, stick: (s: PitchSim) => number = () => 0) {
    const n = Math.round(seconds / DT);
    for (let i = 0; i < n && this.phase !== "crashed" && this.phase !== "won"; i++) this.step(stick(this));
    return this;
  }

  /** How many times the error doubled before the player first reacted. */
  get doublingsBeforeReaction() {
    return this.reaction === null ? null : this.reaction / this.p.doubleTimeSec;
  }
}
