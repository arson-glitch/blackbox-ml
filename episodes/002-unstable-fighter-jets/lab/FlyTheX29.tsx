/** @jsxImportSource preact */
/**
 * "Can you fly an unstable jet?" — the interactive part of the Episode 2 lesson.
 *
 *   intro → computer OFF (retry as often as you like) → result → computer ON → onDone
 *
 * Every number on screen is either <Fact> (verified, from episode.yaml) or
 * <Measured> (something the player just did). The canvas draws no text.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Fact, Measured, Reticle, usePrefersReducedMotion, type PlayResult } from "@lab/kit";
import { F, PARAMS } from "./facts";
import { DT, PitchSim, type Mode } from "./sim";
import { drawScene } from "./draw";

type Snapshot = {
  phase: PitchSim["phase"];
  theta: number;
  flown: number;
  reaction: number | null;
  corrections: number;
  channels: [number, number, number];
  faulty: number;
  faults: number;
};

const snap = (s: PitchSim): Snapshot => ({
  phase: s.phase,
  theta: s.theta,
  flown: s.flown,
  reaction: s.reaction,
  corrections: s.corrections,
  channels: [...s.channels],
  faulty: s.faulty,
  faults: s.faults,
});

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

const KEYS_UP = new Set(["ArrowUp", "KeyW"]);
const KEYS_DOWN = new Set(["ArrowDown", "KeyS"]);

/** One flight. Remount (new `key`) for a fresh attempt. */
type FlightProps = {
  mode: Mode;
  seed: number;
  onEnd: (s: PitchSim) => void;
  /** Called with each HUD refresh (~12 Hz). */
  onHud?: (h: Snapshot) => void;
  children?: (h: Snapshot) => preact.ComponentChildren;
  /** Draw the jet level and wait: no sim, no input. Shown before and between flights. */
  idle?: boolean;
};

const Chevron = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path d={up ? "M3 10.5l5-5 5 5" : "M3 5.5l5 5 5-5"} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" />
  </svg>
);

const Flight = ({ mode, seed, onEnd, onHud, children, idle = false }: FlightProps) => {
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<PitchSim | null>(null);
  if (!simRef.current) simRef.current = new PitchSim(PARAMS, mode, seed);
  const input = useRef({ up: false, down: false, drag: 0, btn: 0, dragY: null as number | null });
  const [hud, setHud] = useState<Snapshot>(() => snap(simRef.current as PitchSim));
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const onHudRef = useRef(onHud);
  onHudRef.current = onHud;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const sim = simRef.current;
    if (!canvas || !ctx || !sim) return;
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
    if (idle) {
      // Level jet, no gust yet: redraw only when the view changes size.
      const still = () => {
        resize();
        if (w > 0) drawScene(ctx, w, h, sim, { reduced: true, tumble: 0, flash: 0 });
      };
      still();
      const ro = new ResizeObserver(still);
      ro.observe(canvas);
      return () => ro.disconnect();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const keydown = (e: KeyboardEvent) => {
      if (KEYS_UP.has(e.code)) input.current.up = true;
      else if (KEYS_DOWN.has(e.code)) input.current.down = true;
      else return;
      e.preventDefault();
    };
    const keyup = (e: KeyboardEvent) => {
      if (KEYS_UP.has(e.code)) input.current.up = false;
      if (KEYS_DOWN.has(e.code)) input.current.down = false;
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let lastHud = 0;
    let tumble = 0;
    let flash = 0;
    let ended = false;
    let lastPhase = sim.phase;
    const frame = (now: number) => {
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      const i = input.current;
      const stick = clamp((i.up ? 1 : 0) - (i.down ? 1 : 0) + i.drag + i.btn);
      while (acc >= DT) {
        sim.step(stick);
        acc -= DT;
      }
      if (sim.phase === "crashed") {
        if (lastPhase !== "crashed") flash = reducedRef.current ? 0 : 1;
        if (!reducedRef.current) tumble += Math.sign(sim.theta) * 4;
        flash *= 0.9;
      }
      if (w > 0) drawScene(ctx, w, h, sim, { reduced: reducedRef.current, tumble, flash });
      if (now - lastHud > 80 || sim.phase !== lastPhase) {
        const h = snap(sim);
        setHud(h);
        onHudRef.current?.(h);
        lastHud = now;
      }
      lastPhase = sim.phase;
      if ((sim.phase === "crashed" || sim.phase === "won") && !ended) {
        ended = true;
        window.setTimeout(() => onEndRef.current(sim), reducedRef.current ? 500 : 1200);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
    };
  }, []);

  // Touch / mouse: drag up or down on the view, relative to where you put your finger.
  const onPointerDown = (e: PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    input.current.dragY = e.clientY;
  };
  const onPointerMove = (e: PointerEvent) => {
    const y0 = input.current.dragY;
    if (y0 !== null) input.current.drag = clamp((y0 - e.clientY) / 48);
  };
  const onPointerUp = () => {
    input.current.dragY = null;
    input.current.drag = 0;
  };
  const hold = (v: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      input.current.btn = v;
    },
    onPointerUp: () => (input.current.btn = 0),
    onPointerLeave: () => (input.current.btn = 0),
    onPointerCancel: () => (input.current.btn = 0),
    onContextMenu: (e: Event) => e.preventDefault(),
  });

  const danger = Math.min(1, Math.abs(hud.theta) / (simRef.current as PitchSim).p.failDeg);
  const hot = hud.phase === "crashed" || danger > 0.6;

  return (
    <div class={`flight ${idle ? "is-idle" : ""}`}>
      <Reticle tone={hot ? "hot" : idle ? "dim" : "cool"} class="flight__view">
        <canvas
          ref={canvasRef}
          class="flight__canvas"
          role="img"
          aria-label={
            idle
              ? "Side view of the X-29, flying level and waiting for the next flight."
              : "Side view of the jet. Hold the up or down arrow keys, or drag up and down, to push the nose back to level."
          }
          onPointerDown={idle ? undefined : onPointerDown}
          onPointerMove={idle ? undefined : onPointerMove}
          onPointerUp={idle ? undefined : onPointerUp}
          onPointerCancel={idle ? undefined : onPointerUp}
        />
        <div class="flight__hud" aria-hidden="true">
          <div>
            <div class="label">Pitch error</div>
            <div class={`readout ${hot ? "is-hot" : ""}`}>
              {hud.theta > 0.05 ? "↑" : hud.theta < -0.05 ? "↓" : "·"}
              <Measured value={Math.abs(hud.theta)} decimals={1} unit="°" />
            </div>
          </div>
          <div class="right">
            <div class="label">Flying</div>
            <div class="readout">
              <Measured value={hud.flown} decimals={1} unit="s" />
            </div>
          </div>
        </div>
      </Reticle>
      {children?.(hud)}
      {!idle && (
        <>
          <div class="flight__buttons">
            <button type="button" class="btn btn--ghost hold" {...hold(1)} aria-label="Nose up (hold)">
              <Chevron up /> Nose up
            </button>
            <button type="button" class="btn btn--ghost hold" {...hold(-1)} aria-label="Nose down (hold)">
              <Chevron up={false} /> Nose down
            </button>
          </div>
          <p class="hint">Hold the up or down arrow key (or W and S), or drag up and down on the jet.</p>
        </>
      )}
    </div>
  );
};

type Stage = "intro" | "manual" | "manual-result" | "fbw-intro" | "fbw";

export const FlyTheX29 = ({ onDone }: { onDone: (r: PlayResult) => void }) => {
  const [stage, setStage] = useState<Stage>("intro");
  const [attempt, setAttempt] = useState(0);
  const [last, setLast] = useState<{ flown: number; reaction: number | null; won: boolean } | null>(null);
  const [best, setBest] = useState(0);
  const [status, setStatus] = useState("");
  const [fbwStats, setFbwStats] = useState({ corrections: 0, faults: 0 });
  const [canFinish, setCanFinish] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the new round's heading without scrolling the instrument away.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [stage]);

  // Space / Enter starts a flight from the intro screens.
  useEffect(() => {
    if (stage !== "intro" && stage !== "fbw-intro" && stage !== "manual-result") return;
    const k = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement)?.tagName === "BUTTON") return;
      e.preventDefault();
      if (stage === "fbw-intro") setStage("fbw");
      else startManual();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [stage]);

  const startManual = () => {
    setAttempt((a) => a + 1);
    setStage("manual");
    setStatus("Hands off. Wait for the gust.");
  };

  const endManual = (s: PitchSim) => {
    const flown = s.flown;
    setLast({ flown, reaction: s.reaction, won: s.phase === "won" });
    setBest((b) => Math.max(b, flown));
    setStatus(s.phase === "won" ? "You held it. That almost never happens." : "Departed controlled flight.");
    setStage("manual-result");
  };

  useEffect(() => {
    if (stage !== "fbw") return;
    setCanFinish(false);
    const t = window.setTimeout(() => setCanFinish(true), 4000);
    return () => window.clearTimeout(t);
  }, [stage]);

  const finish = () => {
    const reaction = last?.reaction ?? null;
    onDone({
      headline: { label: "Survived with the computer off", value: best, unit: "s", decimals: 1 },
      stats: [
        ...(reaction !== null ? [{ label: "Your first reaction", value: Math.round(reaction * 1000), unit: "ms" }] : []),
        { label: "Corrections the computer made for you", value: fbwStats.corrections },
        { label: "Computer failures outvoted", value: fbwStats.faults },
      ],
      shareLine: `I survived ${best.toFixed(1)} s flying the X-29 without a computer.`,
    });
  };

  const instrument =
    stage === "manual" ? (
      <Flight key={`m${attempt}`} mode="manual" seed={attempt * 7919 + Date.now()} onEnd={endManual}>
        {(h) => (
          <p class={`callout ${h.phase === "flying" ? "is-hot" : ""}`} aria-hidden="true">
            {h.phase === "waiting" ? "Hands off. Wait for the gust." : h.phase === "flying" ? (h.reaction === null ? "Gust! Push it back!" : "Keep it level!") : "Lost it."}
          </p>
        )}
      </Flight>
    ) : stage === "fbw" ? (
      <Flight key="fbw" mode="fbw" seed={Date.now()} onEnd={() => undefined} onHud={(h) => setFbwStats({ corrections: h.corrections, faults: h.faults })}>
        {(h) => (
          <div class="voting">
            <div class="channels" role="group" aria-label="Flight computer channels">
              {(["A", "B", "C"] as const).map((name, i) => {
                const bad = h.faulty === i;
                return (
                  <div key={name} class={`channel ${bad ? "is-bad" : ""}`} aria-label={`Channel ${name} ${bad ? "failed, outvoted" : "agrees"}`}>
                    <span class="light" />
                    <span class="name">{name}</span>
                    <span class="state">{bad ? "outvoted" : "agree"}</span>
                  </div>
                );
              })}
            </div>
            <div class="counter">
              <span class="label">Corrections</span>
              <Measured value={h.corrections} />
            </div>
          </div>
        )}
      </Flight>
    ) : (
      <Flight key="idle" idle mode="manual" seed={0} onEnd={() => undefined} />
    );

  return (
    <section class="play" aria-labelledby="play-heading">
      <p class="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      <div class={`play__grid ${stage === "manual-result" ? "is-result" : ""}`}>
        <div class="play__instrument">{instrument}</div>
        <div class="play__side">
          {stage === "intro" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Round one: computer <span class="hot">off</span>
              </h2>
              <p class="lead">
                The X-29 was <Fact of={F.ref("x29_unstable")} /> unstable. With its computers off, any twitch of the nose doubles every{" "}
                <Fact of={F.ref("x29_time_to_double")} />.
              </p>
              <p>A gust will knock the nose. Push it back toward level and keep it out of the red lines for as long as you can.</p>
              <button type="button" class="btn btn--primary" onClick={startManual}>
                Start, computer off
              </button>
            </div>
          )}

          {stage === "manual" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Computer <span class="hot">off</span>. The error doubles every <Fact of={F.ref("x29_time_to_double")} />.
              </h2>
            </div>
          )}

          {stage === "manual-result" && last && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                {last.won ? "You held it" : "You lasted"}
              </h2>
              <p class="big hot">
                <Measured value={last.flown} decimals={1} unit="s" />
              </p>
              <dl class="compare">
                <div>
                  <dt>Your reaction</dt>
                  <dd>{last.reaction === null ? "no input" : <Measured value={last.reaction * 1000} unit="ms" />}</dd>
                </div>
                <div>
                  <dt>Typical human reaction</dt>
                  <dd>
                    <Fact of={F.ref("human_reaction")} />
                  </dd>
                </div>
                <div class="is-hot">
                  <dt>X-29 error doubles every</dt>
                  <dd>
                    <Fact of={F.ref("x29_time_to_double")} />
                  </dd>
                </div>
              </dl>
              {last.reaction !== null && (
                <p>
                  Before you even moved, the error had already doubled <Measured value={last.reaction / PARAMS.doubleTimeSec} decimals={1} /> times.
                  No human can keep up with that, which is why the real jet was never flown this way.
                </p>
              )}
              {best > last.flown && (
                <p class="muted">
                  Your best: <Measured value={best} decimals={1} unit="s" />
                </p>
              )}
              <div class="row">
                <button type="button" class="btn btn--primary" onClick={() => setStage("fbw-intro")}>
                  Turn the computer on
                </button>
                <button type="button" class="btn btn--ghost" onClick={startManual}>
                  Try again
                </button>
              </div>
            </div>
          )}

          {stage === "fbw-intro" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Round two: computer <span class="cool">on</span>
              </h2>
              <p class="lead">
                Now the flight computer corrects the nose <Fact of={F.ref("x29_fcs_rate")} />, far faster than you can.
              </p>
              <p>
                The real X-29 flew on three digital flight computers, each backed by an analog one. Here, channels A, B and C each compute a
                correction and vote, so when one fails, the other two outvote it.
              </p>
              <p>Try to crash it: shake the controls as hard as you like.</p>
              <button type="button" class="btn btn--primary" onClick={() => setStage("fbw")}>
                Start, computer on
              </button>
            </div>
          )}

          {stage === "fbw" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Computer <span class="cool">on</span>, correcting <Fact of={F.ref("x29_fcs_rate")} />.
              </h2>
              <div class="row">
                <button type="button" class="btn btn--primary" disabled={!canFinish} onClick={finish}>
                  {canFinish ? "Continue to the quiz" : "Keep shaking…"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
