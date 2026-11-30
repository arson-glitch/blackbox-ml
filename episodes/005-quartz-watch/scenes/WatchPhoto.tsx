import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, factText, gutterPx, MediaBackdrop, mono, numText, pick, platformUi, px, WIDTH, zones, type SceneProps } from "@engine";
import { toFrame, WATCH, type Shot } from "./shots";

/**
 * Francis Flinch's Chameri quartz watch (CC0).
 *   wrist (b04) whips in; slow pan; a glowing ring locks onto the case mid-beat; QUARTZ tag
 *   hand  (b12) close on the dial; a drawn second hand spins far too fast (ghost trail)
 *   blur  (b13) the hand smears into a disc, arrows bury it; "32,768 ≠ 1" in hot
 *   step  (b34) match cut: the countdown's "1" turns into the second hand, which jumps exactly one step
 */
const PHASES = ["wrist", "hand", "blur", "step"] as const;
type Phase = (typeof PHASES)[number];

const SHOTS: Record<Phase, Shot & { zoom: [number, number] }> = {
  wrist: { place: [0.47, 0.92], focus: [0.5, 0.5], zoom: [1.0, 1.08] },
  hand: { place: [0.46, 0.92], focus: [0.5, 0.497], zoom: [1.55, 1.68] },
  blur: { place: [0.46, 0.92], focus: [0.5, 0.497], zoom: [1.68, 1.76] },
  step: { place: [0.46, 0.92], focus: [0.5, 0.497], zoom: [1.6, 1.64] },
};

const WatchPhoto: React.FC<SceneProps<{ media: string; phase?: string }>> = (ctx) => {
  const { props, media, accent, facts, words, durationInFrames, speechFrame } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, PHASES, "wrist");
  const m = media[props.media] as ResolvedImage | null | undefined;
  const shot = SHOTS[phase];
  const zoom = interpolate(frame, [0, durationInFrames], shot.zoom, { easing: Easing.inOut(Easing.sin) });
  const c = m ? toFrame(m, shot, zoom, WATCH.centre[0], WATCH.centre[1]) : { x: 540, y: 900, scale: 1 };
  const w = m ? m.width * c.scale : 600;
  const caseR = WATCH.caseR * w;
  const handR = WATCH.dialR * w * 0.92;
  const freq = factText(facts.quartz_freq);
  const one = numText((facts.quartz_freq?.value ?? 0) / 2 ** (facts.divider_stages?.value ?? 0));

  const ring = spring({ frame: frame - Math.max(10, speechFrame + 14), fps, config: { damping: 15, stiffness: 160 } });
  const stepWord = words.find((x) => /^step/i.test(x.text));
  const stepAt = stepWord ? stepWord.frame : Math.round(durationInFrames * 0.6);

  // second hand angle (degrees from 12)
  let angle = 0;
  if (phase === "hand") angle = frame * 38; // far too fast to read
  if (phase === "blur") angle = 1200 + frame * 70;
  const morph = phase === "step" ? interpolate(frame, [0, 9], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }) : 1;
  const jump = phase === "step" ? spring({ frame: frame - stepAt, fps, config: { damping: 11, stiffness: 320 } }) : 0;
  if (phase === "step") angle = 6 * jump; // one step = one sixtieth of a turn

  const hand = (a: number, opacity: number, key: string | number) => (
    <line key={key} x1={c.x - Math.sin((a * Math.PI) / 180) * 40} y1={c.y + Math.cos((a * Math.PI) / 180) * 40} x2={c.x + Math.sin((a * Math.PI) / 180) * handR} y2={c.y - Math.cos((a * Math.PI) / 180) * handR} stroke={accent} strokeWidth={7} strokeLinecap="round" opacity={opacity} />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [zoom, zoom], grade: 0.3, label: phase === "wrist" ? "QUARTZ WATCH" : undefined }} />
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {phase === "wrist" ? (
          <circle cx={c.x} cy={c.y} r={caseR * (1.25 - 0.25 * ring)} fill="none" stroke={accent} strokeWidth={6} opacity={ring} strokeDasharray="30 14" strokeDashoffset={-frame * 3} style={{ filter: `drop-shadow(0 0 14px ${accent})` }} />
        ) : null}
        {phase === "hand" ? (
          <g style={{ filter: `drop-shadow(0 0 10px ${accent})` }}>{[0, 1, 2, 3, 4].map((k) => hand(angle - k * 9, 1 - k * 0.2, k))}</g>
        ) : null}
        {phase === "blur" ? (
          <g>
            <circle cx={c.x} cy={c.y} r={handR * 0.55} fill="none" stroke={accent} strokeWidth={handR * 0.9} opacity={0.22} />
            {[0, 1, 2].map((k) => {
              const a0 = ((frame * 20 + k * 120) * Math.PI) / 180;
              const r = handR * 1.12;
              const a1 = a0 + 1.2;
              return (
                <path
                  key={k}
                  d={`M${c.x + Math.sin(a0) * r} ${c.y - Math.cos(a0) * r} A${r} ${r} 0 0 1 ${c.x + Math.sin(a1) * r} ${c.y - Math.cos(a1) * r}`}
                  fill="none"
                  stroke={colors.textActive}
                  strokeWidth={8}
                  strokeLinecap="round"
                  markerEnd="url(#ep5-arrow)"
                  style={{ filter: `drop-shadow(0 0 8px ${accent})` }}
                />
              );
            })}
            <defs>
              <marker id="ep5-arrow" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={colors.textActive} />
              </marker>
            </defs>
            {[0, 1, 2, 3, 4, 5].map((k) => hand(angle - k * 14, 0.5 - k * 0.07, k))}
          </g>
        ) : null}
        {phase === "step" ? <g style={{ filter: `drop-shadow(0 0 12px ${accent})` }}>{hand(angle, morph, "h")}</g> : null}
      </svg>

      {/* b34 match cut: the countdown's big "1" shrinks and rotates into the hand */}
      {phase === "step" && morph < 1 ? (
        <div
          style={{
            position: "absolute",
            left: c.x - 100,
            top: c.y - 300 + 120 * morph,
            width: 200,
            textAlign: "center",
            font: `800 ${300 - 200 * morph}px ${mono}`,
            lineHeight: 1,
            color: colors.textActive,
            opacity: 1 - morph,
            textShadow: `0 0 40px ${accent}`,
          }}
        >
          {one}
        </div>
      ) : null}
      {phase === "step" ? (
        <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 40, padding: "12px 20px", background: `${colors.base}e6`, border: `3px solid ${accent}`, font: `800 48px ${mono}`, letterSpacing: "0.1em", color: colors.textActive, opacity: interpolate(frame, [speechFrame, speechFrame + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          ONE PULSE = ONE STEP
        </div>
      ) : null}
      {phase === "blur" ? (
        <div
          style={{
            position: "absolute",
            left: gutterPx,
            top: px(zones.stat[0]) + 10,
            width: WIDTH - gutterPx - platformUi.rightRailPx,
            font: `800 120px ${mono}`,
            letterSpacing: "-0.03em",
            color: colors.hot,
            textShadow: `0 0 30px ${colors.hot}99, 0 4px 20px ${colors.base}`,
            transform: `scale(${0.9 + 0.1 * spring({ frame: frame - 2, fps, config: { damping: 10, stiffness: 260 } })})`,
            transformOrigin: "0 50%",
            whiteSpace: "nowrap",
          }}
        >
          {freq} ≠ {one}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export default WatchPhoto;
