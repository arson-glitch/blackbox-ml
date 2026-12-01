/** @jsxImportSource preact */
/**
 * "The halving machine": the interactive part of the Episode 5 lesson.
 *
 * A tuning-fork crystal feeds a chain of dividers; the last one drives a second hand.
 * Add stages until exactly one pulse a second comes out. Presets swap in the Seiko Astron's
 * crystal and Marrison's divide-by-ten "reducing gear"; a mistune slider shows NIST's drift sum.
 *
 * Every number on screen is a <Fact> (verified, from episode.yaml, or exact arithmetic on one:
 * F.derived) or a <Measured> value (the player's run and settings). The canvas draws no text.
 * ILLUSTRATIVE, and labelled so: the fork's speed and swing, its bending shape, the LED timing
 * of stages too fast to show, and the pendulum bar's scale.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Fact, Measured, Reticle, Text, q, usePrefersReducedMotion, type FactRef, type PlayResult } from "@lab/kit";
import { F } from "./facts";
import { drawMachine } from "./draw";
import { blinks, driftPerDay, isOneHz, ledOn, outputAfter, secondsToOneSecondOff, vibrations, type DividerKind } from "./halving";

type PresetId = "modern" | "astron" | "marrison";
type Preset = { id: PresetId; kind: DividerKind; input: number | null; inputId: "quartz_freq" | "astron_freq" | null; stages: number };

const PRESETS: Record<PresetId, Preset> = {
  modern: { id: "modern", kind: "half", input: F.value("quartz_freq"), inputId: "quartz_freq", stages: F.value("divider_stages") },
  astron: { id: "astron", kind: "half", input: F.value("astron_freq"), inputId: "astron_freq", stages: F.value("astron_stages") },
  // NIST: the refined clock divided twice, each time by ten. Our sources give no input frequency for it.
  marrison: { id: "marrison", kind: "ten", input: null, inputId: null, stages: 2 },
};

const QUARTZ = F.value("quartz_freq");
const NIST_OFFSET = F.value("drift_offset");

/** Output of stage k (1-based) of a halving preset, as a verified-derived number. */
const stageRef = (p: Preset, k: number): FactRef | null => (p.inputId ? F.derived(p.inputId, 2 ** -k) : null);

export const HalvingMachine = ({ onDone }: { onDone: (r: PlayResult) => void }) => {
  const reduced = usePrefersReducedMotion();
  const [running, setRunning] = useState(false);
  const [presetId, setPresetId] = useState<PresetId>("modern");
  const [stages, setStages] = useState(0);
  // Starts at NIST's own example (0.1 Hz off), so the drift readout, the NIST badge and the pendulum line show at once.
  const [offset, setOffset] = useState(NIST_OFFSET);
  const [t, setT] = useState(0);
  const [reachedAt, setReachedAt] = useState<number | null>(null);
  const [canFinish, setCanFinish] = useState(false);
  const [status, setStatus] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const oneSince = useRef<number | null>(null);
  const tRef = useRef(0);

  const preset = PRESETS[presetId];
  const one = preset.input !== null && isOneHz(preset.input, stages, preset.kind);
  const out = preset.input !== null ? outputAfter(preset.input, stages, preset.kind) : null;

  useEffect(() => {
    if (running) headingRef.current?.focus({ preventScroll: true });
  }, [running]);

  // One clock for the fork, the LEDs and the counter.
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const t0 = performance.now() - tRef.current * 1000;
    let lastShown = -1;
    const loop = (now: number) => {
      const s = (now - t0) / 1000;
      tRef.current = s;
      // Reduced motion: no animation, the readouts update once a second.
      if (!reduced || Math.floor(s) !== lastShown) {
        lastShown = Math.floor(s);
        setT(s);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, reduced]);

  useEffect(() => {
    const id = window.setTimeout(() => running && setCanFinish(true), 12000);
    return () => window.clearTimeout(id);
  }, [running]);

  // The second hand only steps while exactly one pulse a second comes out.
  if (one && oneSince.current === null) oneSince.current = t;
  if (!one) oneSince.current = null;
  const ticks = one && oneSince.current !== null ? Math.floor(t - oneSince.current) : 0;
  const sinceStep = one && oneSince.current !== null ? (t - oneSince.current) % 1 : 1;

  useEffect(() => {
    if (one && running) {
      if (reachedAt === null) setReachedAt(stages);
      setCanFinish(true);
      setStatus("One pulse a second. The second hand steps.");
    }
  }, [one, running]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) cv.width = Math.round(w * dpr);
    if (cv.height !== Math.round(h * dpr)) cv.height = Math.round(h * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMachine(ctx, w, h, { t, running, step: ticks % 60, ticking: one && running, flash: reduced ? 0 : Math.max(0, 1 - sinceStep * 4), reduced });
  });

  const start = () => {
    setRunning(true);
    setStatus("The crystal is vibrating. Add divider stages.");
  };

  const choose = (id: PresetId) => {
    setPresetId(id);
    setStages(0);
    setStatus(id === "modern" ? "Modern watch crystal." : id === "astron" ? "Seiko Astron crystal." : "Marrison's reducing gear: divide by ten, twice.");
  };

  const finish = () => {
    const n = reachedAt ?? stages;
    onDone({
      headline: { label: "Halvings you used to reach one tick a second", value: n },
      stats: [{ label: "Crystal vibrations while you watched (your run time × the crystal's rate)", value: vibrations(t, QUARTZ) }],
      shareLine: `I halved a quartz crystal's beat ${n} times to get one tick a second.`,
    });
  };

  const drift = driftPerDay(offset, QUARTZ);
  const atNist = Math.abs(Math.abs(offset) - NIST_OFFSET) < 1e-9;
  const pendulumWindow = secondsToOneSecondOff(offset, 1);

  return (
    <section class="play hm" aria-labelledby="play-heading">
      <p class="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      <div class="play__grid">
        <div class="play__instrument">
          <Reticle tone={one && running ? "cool" : running ? "cool" : "dim"} class="hm__view">
            <canvas
              ref={canvasRef}
              class="hm__canvas"
              role="img"
              aria-label="Left: a tuning-fork quartz crystal, its two tines vibrating, slowed down. A wire runs from it to the right: a watch dial whose second hand steps once each time the last divider stage sends a pulse."
            />
            <div class="hm__tags" aria-hidden="true">
              <span>Crystal</span>
              <span class={one && running ? "cool" : ""}>Second hand</span>
            </div>
          </Reticle>
          <p class="hm__illustrative muted small">
            Illustrative: the fork is slowed down and its swing exaggerated. <Text t={q`${F.ref("quartz_freq")}`} /> is far too fast to see.
          </p>

          {running ? (
            <div class="hm__chain" aria-label="Divider chain">
              <p class="label">
                {preset.kind === "half" ? "Divider chain: each box halves the beat" : "Reducing gear: each box divides by ten"}
                {preset.input !== null ? (
                  <>
                    {" "}
                    · in: <Fact of={F.ref(preset.inputId!)} />
                  </>
                ) : null}
              </p>
              <ol class={`hm__boxes ${preset.kind === "ten" ? "hm__boxes--ten" : ""}`}>
                {Array.from({ length: preset.stages }, (_, i) => {
                  const k = i + 1;
                  const active = k <= stages;
                  const hz = preset.input !== null ? outputAfter(preset.input, k, preset.kind) : null;
                  const slow = hz !== null && blinks(hz);
                  const lit = active && running && (hz === null || !slow || reduced ? true : ledOn(hz, t));
                  const ref = stageRef(preset, k);
                  return (
                    <li key={`${presetId}-${k}`} class={`hm__box ${active ? "is-on" : ""} ${active && slow ? "is-slow" : ""}`}>
                      <span class={`hm__led ${lit ? "is-lit" : ""} ${active && hz !== null && !slow ? "is-glow" : ""}`} aria-hidden="true" />
                      <span class="hm__kind">{preset.kind === "half" ? "halve" : <>divide by <Fact of={F.ref("marrison_divider", { unit: "" })} /></>}</span>
                      <span class="hm__hz">{ref ? <Fact of={ref} /> : <span class="muted">no input given</span>}</span>
                    </li>
                  );
                })}
              </ol>
              {preset.kind === "half" ? <p class="muted small">Steady glow: blinking far too fast to show (illustrative). Slow stages blink at their real rate.</p> : null}
            </div>
          ) : null}
        </div>

        <div class="play__side">
          {!running ? (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Count a crystal down to one second
              </h2>
              <p>The crystal vibrates far too fast for a second hand. Chain up dividers until exactly one pulse a second comes out.</p>
              <button type="button" class="btn btn--primary" onClick={start}>
                Start the crystal
              </button>
            </div>
          ) : (
            <div class="card hm__controls">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                {preset.input === null ? (
                  "Divide by ten, twice"
                ) : one ? (
                  <>
                    <span class="cool">✓</span> One tick a second
                  </>
                ) : (
                  <>Output: {stages === 0 ? <Fact of={F.ref(preset.inputId!)} /> : <Fact of={stageRef(preset, stages)!} />}</>
                )}
              </h2>
              <p class="hm__count small">
                {preset.input !== null ? (
                  <>
                    Vibrations so far: <Measured value={vibrations(t, preset.input)} group /> <span class="muted">(your run time × the crystal's rate)</span>
                  </>
                ) : (
                  <span class="muted">NIST: Marrison's refined clock divided its frequency twice, each time by ten, to drive a synchronous motor. Our sources don't give its input frequency.</span>
                )}
              </p>
              <p class="hm__out small">{one ? "The second hand steps once each pulse." : out !== null && out > 1 ? "Not one tick a second yet: still too fast." : out !== null && out < 1 ? "Too many stages: slower than one a second." : ""}</p>

              <div class="hm-slider">
                <label for="hm-stages">
                  <span>Divider stages</span>
                  <span class="hm-slider__val">
                    <Measured value={stages} /> <span class="muted">of</span> {preset.id === "marrison" ? "two" : <Fact of={F.ref(preset.id === "modern" ? "divider_stages" : "astron_stages", { unit: "" })} />}
                  </span>
                </label>
                <input
                  id="hm-stages"
                  type="range"
                  min={0}
                  max={preset.stages}
                  step={1}
                  value={stages}
                  aria-valuetext={`${stages} stages${one ? ", one pulse a second" : ""}`}
                  onInput={(e) => setStages(Number((e.currentTarget as HTMLInputElement).value))}
                />
              </div>

              <div class="hm__presets" role="group" aria-label="Presets">
                <button type="button" class="btn btn--ghost" aria-pressed={presetId === "modern"} onClick={() => choose("modern")}>
                  <span>
                    <Text t={q`Modern watch: usually ${F.ref("quartz_freq")}`} />
                  </span>
                </button>
                <button type="button" class="btn btn--ghost" aria-pressed={presetId === "astron"} onClick={() => choose("astron")}>
                  <span>
                    <Text t={q`Seiko Astron, ${F.ref("astron_sold")}: ${F.ref("astron_freq")}`} />
                    <span class="muted"> · first sold to the public</span>
                  </span>
                </button>
                <button type="button" class="btn btn--ghost" aria-pressed={presetId === "marrison"} onClick={() => choose("marrison")}>
                  <span>
                    <Text t={q`Marrison's reducing gear: divide by ${F.ref("marrison_divider", { unit: "" })}, twice`} />
                  </span>
                </button>
              </div>

              <details class="hm__more" open>
                <summary>Mistune the crystal</summary>
                <div class="hm-slider">
                  <label for="hm-offset">
                    <span>Off by</span>
                    <span class="hm-slider__val">
                      <Measured value={offset} decimals={2} unit="Hz" />
                    </span>
                  </label>
                  <input
                    id="hm-offset"
                    type="range"
                    min={-0.5}
                    max={0.5}
                    step={0.01}
                    value={offset}
                    aria-valuetext={`${offset.toFixed(2)} hertz off`}
                    onInput={(e) => setOffset(Math.round(Number((e.currentTarget as HTMLInputElement).value) * 100) / 100)}
                  />
                </div>
                <p class="hm__drift">
                  A modern watch drifts <Measured value={drift} decimals={2} unit="s a day" />
                  {atNist ? (
                    <span class="hm__badge">
                      <Text t={q`NIST: roughly ${F.ref("drift_watch")}`} />
                    </span>
                  ) : null}
                </p>
                <div class="hm__bars" aria-hidden="true">
                  <span class="label">Pendulum clock, same error</span>
                  <div class="hm__bar hm__bar--hot">
                    <span style={{ width: offset === 0 ? "0%" : "100%" }} />
                  </div>
                  <span class="label">Quartz watch</span>
                  <div class="hm__bar">
                    <span style={{ width: `${Math.min(100, drift * 6)}%` }} />
                  </div>
                </div>
                <p class="small">
                  {offset === 0 ? (
                    <span class="muted">Spot on: no drift.</span>
                  ) : atNist ? (
                    <Text t={q`A pendulum clock ${F.ref("drift_offset")} off is wrong by one second in ${F.ref("pendulum_window", { unit: "seconds" })} (NIST).`} />
                  ) : (
                    <>
                      A pendulum clock this far off is wrong by one second every <Measured value={pendulumWindow} decimals={1} unit="s" />.
                    </>
                  )}{" "}
                  <span class="muted">Bar lengths illustrative.</span>
                </p>
              </details>

              <div class="row">
                <button type="button" class="btn btn--primary" disabled={!canFinish} onClick={finish}>
                  {canFinish ? "Continue to the quiz" : "Reach one tick a second…"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
