/** @jsxImportSource preact */
/**
 * "Can you calm a skyscraper?": the interactive part of the Episode 4 lesson.
 *
 * Two copies of the same tower get the same wind (or quake). The left one has no damper;
 * the right one has a pendulum ball near the top, like Taipei 101's. Change the input,
 * the tuning, the hydraulic damping and the ball's mass, and watch which tower calms down.
 *
 * Every number on screen is a <Fact> (verified, from episode.yaml) or a <Measured> value
 * (the player's settings and the model's output, all marked "illustrative"). The canvas
 * draws no text.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Fact, Measured, Reticle, Text, q, usePrefersReducedMotion, type PlayResult } from "@lab/kit";
import { F } from "./facts";
import { drawScene, fitTraceScale, tracePeak } from "./draw";
import { AMP_MAX, DEFAULT_STRENGTH, defaultParams, denHartog, metresPerUnit, MU_DEFAULT, SOUDELOR_STRENGTH, steadyState, TIME_SCALE, TmdSim, type Input, type Params } from "./tmd";
import { DT, frameOf, Trace, warmUp } from "./view";

// Verified numbers that set the model's scale and the drawing.
const LIMIT_M = F.value("tmd_swing_limit") / 100; // 150 cm → m
const M_PER_UNIT = metresPerUnit(F.value("tmd_soudelor_swing")); // illustrative scale: Soudelor preset ≈ about 1 m
const BALL_AT = F.value("tmd_floor") / F.value("t101_floors");
const STRUTS = F.value("tmd_hydraulic");

type Settings = { input: Input; strength: number; omega: number; damperOn: boolean; mu: number; f: number; zetaD: number };

const textbook = (mu: number) => denHartog(mu);
const DEFAULTS: Settings = { input: "wind", strength: DEFAULT_STRENGTH, omega: 1, damperOn: true, mu: MU_DEFAULT, ...textbook(MU_DEFAULT) };

const toParams = (s: Settings): Params => ({
  ...defaultParams(),
  input: s.input,
  amp: s.strength * AMP_MAX,
  omega: s.omega,
  damperOn: s.damperOn,
  mu: s.mu,
  f: s.f,
  zetaD: s.zetaD,
  yLimit: LIMIT_M / M_PER_UNIT,
});

type Hud = {
  running: boolean;
  /** Envelopes (max |·| over the last forcing period), model units. */
  bareEnv: number;
  dampedEnv: number;
  swingCm: number;
  lag: number | null;
  /** Share of the dissipated energy taken by the hydraulic dampers + bumper, 0..1. */
  absorbed: number;
  bumpedRecently: boolean;
  seconds: number;
};

const EMPTY_HUD: Hud = { running: false, bareEnv: 0, dampedEnv: 0, swingCm: 0, lag: null, absorbed: 0, bumpedRecently: false, seconds: 0 };

const pct = (v: number) => Math.round(v * 100);

/** A labelled native range slider: large touch target, value shown as a measured (illustrative) number. */
const Slider = (p: { id: string; label: string; min: number; max: number; step: number; value: number; onInput: (v: number) => void; show: preact.ComponentChildren; valueText: string }) => (
  <div class="tmd-slider">
    <label for={p.id}>
      <span>{p.label}</span>
      <span class="tmd-slider__val">{p.show}</span>
    </label>
    <input
      id={p.id}
      type="range"
      min={p.min}
      max={p.max}
      step={p.step}
      value={p.value}
      aria-valuetext={p.valueText}
      onInput={(e) => p.onInput(Number((e.currentTarget as HTMLInputElement).value))}
    />
  </div>
);

const PhaseDial = ({ lag }: { lag: number | null }) => {
  const a = ((lag ?? 0) * Math.PI) / 180;
  return (
    <svg viewBox="-24 -24 48 48" width="44" height="44" aria-hidden="true" class="tmd-dial">
      <circle r="20" fill="none" stroke="rgba(236,239,244,0.22)" stroke-width="1.5" />
      <line x1="0" y1="0" x2="0" y2="-20" stroke="#8d95a3" stroke-width="2" />
      {lag !== null && <line x1="0" y1="0" x2={Math.sin(a) * 18} y2={-Math.cos(a) * 18} stroke="#3fe0ff" stroke-width="2.5" />}
      <circle r="2.5" fill="#eceff4" />
    </svg>
  );
};

export const CalmTheTower = ({ onDone }: { onDone: (r: PlayResult) => void }) => {
  const reduced = usePrefersReducedMotion();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [running, setRunning] = useState(false);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [preset, setPreset] = useState<string>("textbook");
  const [touchedDamper, setTouchedDamper] = useState(false);
  const [canFinish, setCanFinish] = useState(false);
  const [status, setStatus] = useState("");
  const best = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const simRef = useRef<TmdSim | null>(null);
  if (!simRef.current) simRef.current = new TmdSim(toParams(DEFAULTS));
  const runningRef = useRef(running);
  runningRef.current = running;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  // Settings flow straight into the running model (no restart).
  useEffect(() => {
    if (simRef.current) simRef.current.p = toParams(settings);
  }, [settings]);

  useEffect(() => {
    if (running) headingRef.current?.focus({ preventScroll: true });
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setCanFinish(true), 8000);
    return () => window.clearTimeout(t);
  }, [running]);
  useEffect(() => {
    if (touchedDamper) setCanFinish(true);
  }, [touchedDamper]);

  // The view state shared by the loop, Start, Restart and the presets.
  const traceRef = useRef<Trace | null>(null);
  if (!traceRef.current) traceRef.current = new Trace();
  /** Tower/ball envelopes over the last forcing period (model units). */
  const lastRef = useRef({ bare: 0, damped: 0, y: 0 });
  const envRef = useRef({ bare: 0, damped: 0, y: 0, tStart: 0 });
  const runStartRef = useRef(0);
  const hudOf = (sim: TmdSim, bumped: boolean): Hud => {
    const last = lastRef.current;
    const sinks = sim.absorbedHyd + sim.absorbedBump + sim.absorbedStruct;
    return {
      running: runningRef.current,
      bareEnv: last.bare,
      dampedEnv: last.damped,
      swingCm: Math.min(LIMIT_M, last.y * M_PER_UNIT) * 100,
      lag: sim.p.damperOn ? sim.phaseLagDeg() : null,
      absorbed: sinks > 0 ? (sim.absorbedHyd + sim.absorbedBump) / sinks : 0,
      bumpedRecently: bumped,
      seconds: (sim.t - runStartRef.current) / TIME_SCALE,
    };
  };

  /** Jump to the steady sway for the current settings (wind), with a full trace behind it. */
  const warm = () => {
    const sim = simRef.current!;
    warmUp(sim, traceRef.current!);
    const ss = steadyState(sim.p);
    lastRef.current = sim.p.input === "wind" ? { bare: ss.bare, damped: ss.x, y: ss.y } : { bare: 0, damped: 0, y: 0 };
    envRef.current = { bare: 0, damped: 0, y: 0, tStart: sim.t };
    runStartRef.current = sim.t;
    setHud(hudOf(sim, false));
  };

  // The loop: RK4 substeps at a fixed model step, drawn every animation frame.
  // The opening view is already the built-up sway at resonance (warm), paused until Start.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const sim = simRef.current;
    const trace = traceRef.current;
    if (!canvas || !ctx || !sim || !trace) return;
    warm();
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      draw();
    });
    ro.observe(canvas);

    let bump = 0;
    let traceScale: number | undefined; // smoothed, shared by both trace lines
    let prev = performance.now();
    let lastHud = 0;
    let carry = 0; // real seconds not yet simulated
    let raf = 0;

    const draw = () => {
      traceScale = fitTraceScale(tracePeak(trace.bare, trace.damped, trace.len), traceScale);
      if (w > 0) drawScene(ctx, w, h, frameOf(sim, trace, { ballAt: BALL_AT, struts: STRUTS, bump, reduced: reducedRef.current, traceScale }));
    };

    const onStep = () => {
      if (sim.bumped) bump = 1;
      const env = envRef.current;
      env.bare = Math.max(env.bare, Math.abs(sim.bare.x));
      env.damped = Math.max(env.damped, Math.abs(sim.s.x));
      env.y = Math.max(env.y, Math.abs(sim.s.y));
      if (sim.t - env.tStart >= (2 * Math.PI) / Math.max(0.2, sim.p.omega)) {
        lastRef.current = { bare: env.bare, damped: env.damped, y: env.y };
        envRef.current = { bare: 0, damped: 0, y: 0, tStart: sim.t };
      }
    };

    const frame = (now: number) => {
      const real = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      if (runningRef.current) {
        // Whole model steps only; the remainder carries to the next frame.
        carry += real;
        const stepSec = DT / TIME_SCALE;
        const n = Math.floor(carry / stepSec);
        carry -= n * stepSec;
        trace.run(sim, n * stepSec, onStep);
        bump = Math.max(0, bump - real / 1.2);
      }
      draw();
      if (runningRef.current && now - lastHud > 100) {
        lastHud = now;
        const next = hudOf(sim, bump > 0);
        setHud(next);
        if (sim.p.damperOn && next.bareEnv > 0) {
          const ratio = next.dampedEnv / next.bareEnv;
          best.current = best.current === null ? ratio : Math.min(best.current, ratio);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // Live status for screen readers: the bumper, and when the damper wins.
  useEffect(() => {
    if (hud.bumpedRecently) setStatus("Bumper ring hit: the ball reached its swing limit.");
  }, [hud.bumpedRecently]);

  const set = (patch: Partial<Settings>, name = "custom") => {
    setSettings((s) => ({ ...s, ...patch }));
    setPreset(name);
  };

  // Start continues from the built-up sway already on screen.
  const start = () => {
    runStartRef.current = simRef.current?.t ?? 0;
    setRunning(true);
    setStatus("Wind on. The bare tower swings hard; the damped one stays calmer.");
  };

  const restart = () => {
    const sim = simRef.current!;
    sim.reset();
    traceRef.current?.clear();
    lastRef.current = { bare: 0, damped: 0, y: 0 };
    envRef.current = { bare: 0, damped: 0, y: 0, tStart: 0 };
    runStartRef.current = 0;
    best.current = null;
    setHud(hudOf(sim, false));
    setStatus("Restarted from rest.");
  };

  const applyPreset = (name: string) => {
    const tb = textbook(settings.mu);
    if (name === "textbook") set({ ...tb, damperOn: true }, name);
    if (name === "mistuned") set({ f: tb.f * 0.8, zetaD: tb.zetaD, damperOn: true }, name);
    if (name === "undamped") set({ f: tb.f, zetaD: 0, damperOn: true }, name);
    if (name === "soudelor") {
      const next: Settings = { ...settings, ...textbook(MU_DEFAULT), mu: MU_DEFAULT, input: "wind", strength: SOUDELOR_STRENGTH, omega: 1, damperOn: true };
      set(next, name);
      // Straight to the storm's steady swing (about the reported metre, in the illustrative scale).
      simRef.current!.p = toParams(next);
      warm();
    }
    setStatus(
      name === "textbook" ? "Classic textbook tuning." : name === "mistuned" ? "Ball mistuned." : name === "undamped" ? "Hydraulic damping off." : "Soudelor preset: strong wind on resonance.",
    );
  };

  const ratio = hud.bareEnv > 0 && hud.running ? hud.dampedEnv / hud.bareEnv : null;

  const finish = () => {
    const r = best.current ?? ratio ?? 1;
    const p = Math.max(1, Math.round(r * 100));
    onDone({
      headline: { label: "Lowest sway with your damper, as a share of the bare tower (illustrative)", value: p, unit: "%" },
      stats: [
        { label: "Seconds of wind and shaking you ran", value: Math.round(hud.seconds) },
        ...(hud.lag !== null ? [{ label: "How far the ball lagged the tower, at the end (degrees)", value: Math.round(hud.lag) }] : []),
      ],
      shareLine: `My tuned damper cut a skyscraper's sway to ${p}% of the bare tower (illustrative model).`,
    });
  };

  const tb = textbook(settings.mu);

  return (
    <section class="play tmd" aria-labelledby="play-heading">
      <p class="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      <div class="play__grid">
        <div class="play__instrument">
          <Reticle tone={hud.bumpedRecently ? "hot" : running ? "cool" : "dim"} class="tmd__view">
            <canvas
              ref={canvasRef}
              class="tmd__canvas"
              role="img"
              aria-label="Two copies of the same tower side by side under the same wind. Left: no damper. Right: a pendulum ball near the top, shown enlarged in the box, with dampers under it and a bumper ring on each side. The band at the bottom traces both towers' sway over time."
            />
            <div class="tmd__tags" aria-hidden="true">
              <span>No damper</span>
              <span class={settings.damperOn ? "cool" : ""}>{settings.damperOn ? "With damper" : "Damper off"}</span>
            </div>
            <div class="tmd__traceTag" aria-hidden="true">
              <span class="muted">Sway trace</span>
            </div>
          </Reticle>

          <div class="tmd__readouts">
            <div class={`tmd__gauge ${hud.bumpedRecently ? "is-hot" : ""}`}>
              <p class="label">Ball swing · illustrative scale</p>
              <div class="tmd__bar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, (hud.swingCm / (LIMIT_M * 100)) * 100)}%` }} />
              </div>
              <p class="tmd__nums">
                <Measured value={hud.swingCm} unit="cm" /> <span class="muted">of</span> <Fact of={F.ref("tmd_swing_limit")} />
                {hud.bumpedRecently && <span class="hot"> · bumper</span>}
              </p>
            </div>
            <div class="tmd__phase">
              <PhaseDial lag={hud.lag} />
              <div>
                <p class="label">Ball lags tower</p>
                <p class="tmd__nums">{hud.lag === null ? <span class="muted">none</span> : <><Measured value={hud.lag} />°</>}</p>
              </div>
            </div>
            <div class="tmd__energy">
              <p class="label">Energy soaked up by dampers</p>
              <div class="tmd__bar tmd__bar--cool" aria-hidden="true">
                <span style={{ width: `${pct(hud.absorbed)}%` }} />
              </div>
              <p class="tmd__nums">
                <Measured value={pct(hud.absorbed)} unit="%" /> <span class="muted">illustrative</span>
              </p>
            </div>
          </div>
        </div>

        <div class="play__side">
          {!running ? (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Push the tower with wind
              </h2>
              <p>Both towers get the same wind. Then tune the ball and see which one calms down.</p>
              <button type="button" class="btn btn--primary" onClick={start}>
                Start the wind
              </button>
            </div>
          ) : (
            <div class="card tmd__controls">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                {ratio === null ? (
                  "Wind on"
                ) : (
                  <>
                    Damped sway: <Measured value={pct(ratio)} unit="%" /> <span class="muted small">of the bare tower</span>
                  </>
                )}
              </h2>

              <div class="tmd__seg" role="group" aria-label="Input">
                {(["wind", "quake"] as const).map((k) => (
                  <button key={k} type="button" class="btn btn--ghost" aria-pressed={settings.input === k} onClick={() => set({ input: k })}>
                    {k === "wind" ? "Wind" : "Quake"}
                  </button>
                ))}
                <button
                  type="button"
                  class={`btn ${settings.damperOn ? "btn--ghost is-on" : "btn--ghost"}`}
                  aria-pressed={settings.damperOn}
                  onClick={() => {
                    set({ damperOn: !settings.damperOn });
                    setTouchedDamper(true);
                    setStatus(settings.damperOn ? "Damper off: both towers are the same now." : "Damper on.");
                  }}
                >
                  {settings.damperOn ? "Damper on" : "Damper off"}
                </button>
              </div>

              <Slider
                id="tmd-strength"
                label="Strength"
                min={0}
                max={1}
                step={0.01}
                value={settings.strength}
                onInput={(v) => set({ strength: v })}
                show={<Measured value={pct(settings.strength)} unit="%" />}
                valueText={`${pct(settings.strength)} percent`}
              />
              <Slider
                id="tmd-omega"
                label="Input frequency vs the tower's"
                min={0.6}
                max={1.4}
                step={0.005}
                value={settings.omega}
                onInput={(v) => set({ omega: v })}
                show={<Measured value={settings.omega} decimals={2} unit="×" />}
                valueText={`${settings.omega.toFixed(2)} times the tower's own frequency`}
              />

              <details class="tmd__more">
                <summary>More controls</summary>
                <Slider
                  id="tmd-tuning"
                  label="Tuning: ball frequency vs the tower's"
                  min={0.6}
                  max={1.4}
                  step={0.005}
                  value={settings.f}
                  onInput={(v) => set({ f: v })}
                  show={<Measured value={settings.f} decimals={2} unit="×" />}
                  valueText={`${settings.f.toFixed(2)} times the tower's frequency`}
                />
                <Slider
                  id="tmd-damping"
                  label="Hydraulic damping"
                  min={0}
                  max={0.5}
                  step={0.005}
                  value={settings.zetaD}
                  onInput={(v) => set({ zetaD: v })}
                  show={<Measured value={pct(settings.zetaD)} unit="%" />}
                  valueText={`${pct(settings.zetaD)} percent of critical damping`}
                />
                <Slider
                  id="tmd-mass"
                  label="Ball mass vs the tower's"
                  min={0.005}
                  max={0.08}
                  step={0.001}
                  value={settings.mu}
                  onInput={(v) => set({ mu: v })}
                  show={<Measured value={settings.mu * 100} decimals={1} unit="%" />}
                  valueText={`${(settings.mu * 100).toFixed(1)} percent of the tower's mass`}
                />
                <p class="tmd__textbook muted">
                  Classic textbook tuning for this mass: <Measured value={tb.f} decimals={2} unit="×" /> and <Measured value={pct(tb.zetaD)} unit="%" /> damping.
                </p>
                <div class="tmd__presets" role="group" aria-label="Presets">
                  <button type="button" class="btn btn--ghost" aria-pressed={preset === "textbook"} onClick={() => applyPreset("textbook")}>
                    Classic textbook tuning
                  </button>
                  <button type="button" class="btn btn--ghost" aria-pressed={preset === "mistuned"} onClick={() => applyPreset("mistuned")}>
                    Mistuned ball
                  </button>
                  <button type="button" class="btn btn--ghost" aria-pressed={preset === "undamped"} onClick={() => applyPreset("undamped")}>
                    No hydraulic damping
                  </button>
                  <button type="button" class="btn btn--ghost tmd__soudelor" aria-pressed={preset === "soudelor"} onClick={() => applyPreset("soudelor")}>
                    <Text t={q`Typhoon Soudelor: about ${F.ref("tmd_soudelor_swing")} of swing, as reported by Power Transmission Engineering`} />
                    <span class="muted"> (illustrative scale)</span>
                  </button>
                </div>
              </details>

              <p class="tmd__note muted">
                Illustrative model: the tower's mass, stiffness, period and damping, the ball-to-tower mass ratio, the input strength and the swing scale are not in
                our sources. The tower sways far more here than the real one.
              </p>

              <div class="row">
                <button type="button" class="btn btn--primary" disabled={!canFinish} onClick={finish}>
                  {canFinish ? "Continue to the quiz" : "Try the damper switch…"}
                </button>
                <button type="button" class="btn btn--ghost" onClick={restart}>
                  Restart from rest
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <dl class="tmd__specs" aria-label="The real damper">
        <div>
          <dt>Ball</dt>
          <dd>
            <Fact of={F.ref("tmd_mass")} />, about <Fact of={F.ref("tmd_diameter")} /> across
          </dd>
        </div>
        <div>
          <dt>Hung on</dt>
          <dd>
            <Fact of={F.ref("tmd_cables")} />, each <Fact of={F.ref("tmd_cable_length")} /> long
          </dd>
        </div>
        <div>
          <dt>Hangs from</dt>
          <dd>
            floor <Fact of={F.ref("tmd_floor", { unit: "" })} /> of <Fact of={F.ref("t101_floors", { unit: "" })} />, in a <Fact of={F.ref("t101_height")} /> tower
          </dd>
        </div>
        <div>
          <dt>Underneath</dt>
          <dd>
            <Fact of={F.ref("tmd_hydraulic")} />, and a bumper ring at <Fact of={F.ref("tmd_swing_limit")} />
          </dd>
        </div>
      </dl>
    </section>
  );
};
