/** @jsxImportSource preact */
/**
 * "Can you spot the fake army?" — the interactive part of the Episode 3 lesson.
 *
 *   intro → round one: from the air (mark, then zoom-in reveal)
 *         → round two: listen (user-triggered engine + radio cues, then reveal)
 *         → round three: deceive (pick channels, the analyst calls it) → onDone
 *
 * Every number on screen is either <Fact> (verified, from episode.yaml) or <Measured>
 * (something the player just did). The canvas draws no text; the field is illustrative.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Fact, Measured, Reticle, usePrefersReducedMotion, type PlayResult } from "@lab/kit";
import { F } from "./facts";
import { analyst, evidence, FIELD_SIZE, luckyAt, makeDummySector, makeField, score, type Channels, type Tank, type Verdict } from "./field";
import { drawField, place } from "./draw";
import { ENGINE_SECONDS, RADIO_SECONDS, playEngines, playRadio } from "./audio";

const REVEAL_MS = 1800;

const RANK_NAMES = ["Back rank", "Middle rank", "Front rank"];
const COL_NAMES = ["first", "second", "third", "fourth"];

/** Reconstructed, not real: invented lines in the style of a busy armoured net. */
const RADIO_LINES = [
  "All stations, move to the assembly area after dark.",
  "Roger. Armour closing up behind the canal.",
  "Keep the road clear for the heavy column.",
  "Fuel trucks forward by first light.",
  "Command post is up. Send traffic on this net.",
  "Engineers report the bridge site is quiet.",
];

type ViewProps = {
  field: readonly Tank[];
  marks?: ReadonlySet<number>;
  tanks?: boolean;
  revealAt?: number | null;
  dusk?: boolean;
  binoculars?: boolean;
  engineAt?: number | null;
  radioAt?: number | null;
  /** Round three: loop whichever cues are switched on. */
  loop?: { sound: boolean; radio: boolean } | null;
  marking?: boolean;
  onToggle?: (i: number) => void;
  label: string;
  tone?: "cool" | "hot" | "dim";
};

const FieldView = (p: ViewProps) => {
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const props = useRef(p);
  props.current = p;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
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
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const t0 = performance.now();
    let raf = 0;
    const cue = (at: number | null | undefined, seconds: number) => {
      if (at == null) return null;
      const k = (performance.now() - at) / (seconds * 1000);
      return k >= 0 && k <= 1 ? k : null;
    };
    const frame = (now: number) => {
      const q = props.current;
      const red = reducedRef.current;
      const t = (now - t0) / 1000;
      const rev = q.revealAt == null ? 0 : red ? 1 : Math.min(1, (now - q.revealAt) / REVEAL_MS);
      if (w > 0)
        drawField(ctx, w, h, {
          field: q.field,
          marks: q.marks ?? new Set(),
          tanks: q.tanks ?? true,
          reveal: rev,
          dusk: q.dusk ?? false,
          binoculars: q.binoculars ?? true,
          rings: q.loop ? (q.loop.sound ? (t / 3) % 1 : null) : cue(q.engineAt, ENGINE_SECONDS),
          arcs: q.loop ? (q.loop.radio ? (t / 3) % 1 : null) : cue(q.radioAt, RADIO_SECONDS),
          t,
          reduced: red,
        });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <Reticle tone={p.tone ?? "cool"} class={`field__view ${p.marking ? "is-marking" : ""}`}>
      <div class="field__stage">
        <canvas ref={canvasRef} class="field__canvas" role="img" aria-label={p.label} />
        {p.marking && (
          <div class="field__marks" role="group" aria-label="Tanks in the field">
            {p.field.map((tank, i) => {
              const { x, y, s } = place(tank, 1, 1);
              const on = p.marks?.has(i) ?? false;
              return (
                <button
                  key={i}
                  type="button"
                  class={`field__tank ${on ? "is-on" : ""}`}
                  style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${Math.max(s * 640 * 100, 0)}%` }}
                  aria-pressed={on}
                  aria-label={`${RANK_NAMES[tank.rank]}, ${COL_NAMES[tank.col]} from left. Mark as rubber`}
                  onClick={() => p.onToggle?.(i)}
                />
              );
            })}
          </div>
        )}
      </div>
    </Reticle>
  );
};

type Stage = "intro" | "air" | "air-reveal" | "listen" | "listen-reveal" | "deceive";

const VERDICT: Record<Verdict, string> = {
  empty: "Empty field. Nothing to report.",
  noise: "Engine noise and chatter, but recon shows an empty field. Suspicious.",
  decoys: "Tanks, but no engines and no radio. An armoured division is never that quiet. Probably decoys.",
  probe: "Something's there, but the picture doesn't add up. Send another recon flight.",
  division: "Tanks, engines and a busy radio net. Mark a division here.",
};

export const SpotTheFake = ({ onDone }: { onDone: (r: PlayResult) => void }) => {
  const [stage, setStage] = useState<Stage>("intro");
  const seed = useMemo(() => Math.floor(Math.random() * 1e9), []);
  const field = useMemo(() => makeField(seed), [seed]);
  const sector = useMemo(() => makeDummySector(), []);
  const [marks, setMarks] = useState<Set<number>>(new Set());
  const [revealAt, setRevealAt] = useState<number | null>(null);
  const [cues, setCues] = useState(0);
  const [engineAt, setEngineAt] = useState<number | null>(null);
  const [radioAt, setRadioAt] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [belief, setBelief] = useState<"division" | "nothing" | "unsure" | null>(null);
  const [channels, setChannels] = useState<Channels>({ visual: false, sound: false, radio: false });
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [status, setStatus] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the new round's heading without scrolling the instrument away.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [stage]);

  // Space / Enter starts round one from the intro.
  useEffect(() => {
    if (stage !== "intro") return;
    const k = (e: KeyboardEvent) => {
      if ((e.code !== "Space" && e.code !== "Enter") || (e.target as HTMLElement)?.tagName === "BUTTON") return;
      e.preventDefault();
      setStage("air");
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [stage]);

  const correct = score(field, marks);
  const lucky = correct >= luckyAt(FIELD_SIZE);

  const toggle = (i: number) =>
    setMarks((m) => {
      const n = new Set(m);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const doneMarking = () => {
    setRevealAt(performance.now());
    setStage("air-reveal");
    setStatus("Zooming in on the field.");
  };

  const engines = () => {
    playEngines();
    setEngineAt(performance.now());
    setCues((c) => c + 1);
    setStatus("Engine sound: heavy tracked vehicles idling.");
  };
  const radio = () => {
    playRadio();
    setRadioAt(performance.now());
    setCues((c) => c + 1);
    setLog((l) => {
      const next = [RADIO_LINES[l.length % RADIO_LINES.length] as string, RADIO_LINES[(l.length + 1) % RADIO_LINES.length] as string];
      return [...l, ...next].slice(-4);
    });
  };

  const decide = (b: "division" | "nothing" | "unsure") => {
    setBelief(b);
    setRevealAt(performance.now());
    setStage("listen-reveal");
  };

  const finish = (usedChannels: number) =>
    onDone({
      headline: { label: "Tanks sorted correctly from the air", value: correct, unit: `/${FIELD_SIZE}` },
      stats: [
        { label: "Sound and radio cues you played", value: cues },
        { label: "Channels in your deception", value: usedChannels },
      ],
      shareLine: `From the air I sorted ${correct} of ${FIELD_SIZE} tanks correctly.`,
    });

  const flipChannel = (k: keyof Channels) => {
    setChannels((c) => ({ ...c, [k]: !c[k] }));
    setVerdict(null);
  };

  // ── The instrument for each stage ──
  const view =
    stage === "intro" ? (
      <FieldView field={field} label="Through binoculars: a field of tanks in three ranks, too far away to tell apart." tone="dim" />
    ) : stage === "air" ? (
      <FieldView field={field} marks={marks} marking onToggle={toggle} label="Through binoculars: a field of tanks in three ranks. Use the buttons over each tank to mark it as rubber." />
    ) : stage === "air-reveal" ? (
      <FieldView field={field} marks={marks} revealAt={revealAt} label="Zoomed in: the rubber tanks show seams and deflate; the steel tanks stay solid." />
    ) : stage === "listen" ? (
      <FieldView field={sector} dusk engineAt={engineAt} radioAt={radioAt} label="The same sector at night. A sound truck and a radio mast at the edge of the field." />
    ) : stage === "listen-reveal" ? (
      <FieldView field={sector} dusk revealAt={revealAt} label="Every tank in the sector deflates: all of them were rubber." tone="hot" />
    ) : (
      <FieldView
        field={sector}
        tanks={channels.visual}
        binoculars={false}
        loop={{ sound: channels.sound, radio: channels.radio }}
        label="Your deception: the field shows only the channels you switched on."
        tone={verdict === "division" ? "hot" : "cool"}
      />
    );

  return (
    <section class="play" aria-labelledby="play-heading">
      <p class="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {/* Reveals keep the instrument first on phones too: the zoom-in is the point. */}
      <div class="play__grid">
        <div class="play__instrument">{view}</div>
        <div class="play__side">
          {stage === "intro" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Round one: from the air
              </h2>
              <p class="lead">You're a German recon analyst. Some of these tanks are rubber. Mark the ones you think are fake.</p>
              <button type="button" class="btn btn--primary" onClick={() => setStage("air")}>
                Start, from the air
              </button>
            </div>
          )}

          {stage === "air" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Mark the rubber tanks
              </h2>
              <p>Tap a tank to mark it. Tap it again to clear it.</p>
              <p class="muted">
                Marked as rubber: <Measured value={marks.size} />
              </p>
              <button type="button" class="btn btn--primary" onClick={doneMarking}>
                Done marking
              </button>
            </div>
          )}

          {stage === "air-reveal" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                {lucky ? "Sharp eyes, or luck" : "That's what German recon saw too"}
              </h2>
              <p class="lead">
                You sorted <Measured value={correct} /> of <Measured value={FIELD_SIZE} /> tanks correctly.
              </p>
              <p>
                {lucky
                  ? "From up there every tank had the same outline and finish, so a score like that is mostly luck."
                  : "From the air, shape is all you see, and every tank had the same outline. Near coin-flip guessing is the point: that's why the trick worked."}
              </p>
              <p>
                Up close, the rubber ones gave themselves away: seams, a sag, then nothing. A rubber M-4 dummy weighed <Fact of={F.ref("ga_dummy_weight")} /> fully inflated. Real
                tanks weighed <Fact of={F.ref("ga_real_tank_weight")} />.
              </p>
              <button type="button" class="btn btn--primary" onClick={() => setStage("listen")}>
                Next: listen
              </button>
            </div>
          )}

          {stage === "listen" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Round two: listen
              </h2>
              <p>Night, same sector. Play what a German listening post would pick up. Sound is optional: every cue also shows on the view.</p>
              <div class="cues">
                <button type="button" class="btn btn--ghost" onClick={engines}>
                  Play engine sound
                </button>
                <button type="button" class="btn btn--ghost" onClick={radio}>
                  Play radio traffic
                </button>
              </div>
              <div class="radio-log" aria-live="polite">
                <p class="radio-log__label">Reconstructed radio chatter</p>
                {log.length ? (
                  <ul>
                    {log.map((line, i) => (
                      <li key={`${i}-${line}`}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p class="muted">Nothing on the net yet. Play the radio traffic.</p>
                )}
              </div>
              <fieldset class="belief">
                <legend>What's in this sector?</legend>
                <div class="belief__choices">
                  <button type="button" class="btn btn--ghost" onClick={() => decide("division")}>
                    A division is here
                  </button>
                  <button type="button" class="btn btn--ghost" onClick={() => decide("nothing")}>
                    Nothing much
                  </button>
                  <button type="button" class="btn btn--ghost" onClick={() => decide("unsure")}>
                    Can't tell
                  </button>
                </div>
              </fieldset>
            </div>
          )}

          {stage === "listen-reveal" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                It was all rubber
              </h2>
              <p class="lead">
                {belief === "division"
                  ? "So did the listening posts. That was the plan."
                  : "Healthy doubt. But a listening post had only sound and radio to go on, and both said armour."}
              </p>
              <p>
                Every tank in this sector was a dummy, and the engines were recordings played from sound trucks that could carry as far as{" "}
                <Fact of={F.ref("ga_sound_range")} />.
              </p>
              <p>
                In Operation Viersen, the Ghost Army played the <Fact of={F.ref("ga_viersen_div_a", { unit: "" })} />
                th and <Fact of={F.ref("ga_viersen_div_b", { unit: "" })} />
                th Infantry Divisions while the real ones slipped away in the dark. It drew German units away so the Ninth Army could cross the Rhine. In
                the initial crossing the two real divisions took about <Fact of={F.ref("ga_viersen_casualties", { unit: "casualties" })} />.
              </p>
              <p class="muted">The official history calls Viersen the Ghost Army's last deception of the war, and its best.</p>
              <div class="row">
                <button type="button" class="btn btn--primary" onClick={() => setStage("deceive")}>
                  Next: run the deception
                </button>
                <button type="button" class="btn btn--ghost" onClick={() => finish(0)}>
                  Skip to the quiz
                </button>
              </div>
            </div>
          )}

          {stage === "deceive" && (
            <div class="card">
              <h2 id="play-heading" ref={headingRef} tabIndex={-1}>
                Round three: deceive
              </h2>
              <p>Now you run it. Choose what the enemy will detect, then show the analyst.</p>
              <div class="toggles" role="group" aria-label="Deception channels">
                {(
                  [
                    ["visual", "Inflatable tanks"],
                    ["sound", "Recorded engines"],
                    ["radio", "Radio traffic"],
                  ] as const
                ).map(([k, name]) => (
                  <button key={k} type="button" class={`toggle ${channels[k] ? "is-on" : ""}`} aria-pressed={channels[k]} onClick={() => flipChannel(k)}>
                    <span class="toggle__box" aria-hidden="true" />
                    {name}
                  </button>
                ))}
              </div>
              <button type="button" class="btn btn--primary" onClick={() => setVerdict(analyst(channels))}>
                Show the analyst
              </button>
              {verdict && (
                <div class={`verdict ${verdict === "division" ? "is-sold" : ""}`} role="status">
                  <p class="verdict__call">{VERDICT[verdict]}</p>
                  {verdict === "division" ? (
                    <p>
                      Sight, sound and radio, all agreeing. That's how about <Fact of={F.ref("ga_unit_size")} /> could pass for two complete divisions, across{" "}
                      <Fact of={F.ref("ga_deceptions")} />.
                    </p>
                  ) : (
                    <p class="muted">One kind of evidence is easy to doubt. Add another channel and try again.</p>
                  )}
                </div>
              )}
              <div class="row">
                <button type="button" class="btn btn--ghost" onClick={() => finish(evidence(channels))}>
                  Continue to the quiz
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
