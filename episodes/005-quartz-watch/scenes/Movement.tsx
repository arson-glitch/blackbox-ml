import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, DashFlow, gutterPx, loop, MediaBackdrop, MorphPath, mono, pick, px, roundedRect, type Pt, type SceneProps, type Shape } from "@engine";
import { LOOP, MOVEMENT, toFrame, type Shot } from "./shots";

/**
 * Garitzko's opened quartz watch (public domain): battery, chip, crystal can, stepper coil.
 *   loop  (b10) spring zoom onto the crystal can; its outline morphs into a circuit loop
 *               (match cut), then frantic dashes race round the loop
 *   motor (b35) dash speed lines crystal → chip → coil: frantic at the crystal, slower along the
 *               divider, one pulse a second at the coil (glowing); STEPPER MOTOR
 */
const PHASES = ["loop", "motor"] as const;

const SHOT: Shot = { place: [0.47, 0.62], focus: [0.5, 0.47] };

/** The can as seen in the photo: a rounded rectangle along its axis (−50°), centred on p. */
const canShape = (p: { x: number; y: number }, z: number): Shape => {
  const r = roundedRect(0, 0, 172 * z, 56 * z, 24 * z);
  const a = (-50 * Math.PI) / 180;
  return { closed: true, pts: r.pts.map(([x, y]) => [p.x + x * Math.cos(a) - y * Math.sin(a), p.y + x * Math.sin(a) + y * Math.cos(a)] as Pt) };
};

const Movement: React.FC<SceneProps<{ media: string; phase?: string }>> = (ctx) => {
  const { props, media, accent, durationInFrames } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, PHASES, "loop");
  const m = media[props.media] as ResolvedImage | null | undefined;

  if (phase === "loop") {
    const zin = spring({ frame, fps, config: { damping: 20, stiffness: 110 } });
    const shot: Shot = { place: SHOT.place, focus: [SHOT.focus[0] + (MOVEMENT.can[0] - SHOT.focus[0]) * zin, SHOT.focus[1] + (MOVEMENT.can[1] - SHOT.focus[1]) * zin] };
    const z = 1 + 1.3 * zin;
    const can = m ? toFrame(m, shot, z, MOVEMENT.can[0], MOVEMENT.can[1]) : { x: LOOP.cx, y: LOOP.cy, scale: 1 };
    const draw = interpolate(frame, [6, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const morph = interpolate(frame, [16, 28], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
    const fade = interpolate(frame, [16, 28], [0, 0.75], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const ring = loop(LOOP.cx, LOOP.cy, LOOP.r, LOOP.r, 96);
    return (
      <AbsoluteFill style={{ backgroundColor: colors.base }}>
        <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [z, z], grade: 0.3, fill: true, label: "INSIDE A QUARTZ WATCH" }} />
        <AbsoluteFill style={{ background: colors.base, opacity: fade }} />
        <MorphPath from={canShape(can, z)} to={ring} t={morph} color={accent} width={7} draw={draw} />
        {morph >= 1 ? (
          <DashFlow color={accent} segments={[{ d: `M${LOOP.cx} ${LOOP.cy - LOOP.r} A${LOOP.r} ${LOOP.r} 0 1 1 ${LOOP.cx - 0.01} ${LOOP.cy - LOOP.r}`, speed: 42, dash: 26, gap: 30, width: 6, from: 28 }]} />
        ) : null}
        <div style={{ position: "absolute", left: gutterPx, top: px(0.66), font: `800 52px ${mono}`, letterSpacing: "0.12em", color: colors.textActive, opacity: morph, padding: "10px 20px", background: `${colors.base}e6`, border: `3px solid ${accent}` }}>
          CRYSTAL + CIRCUIT
        </div>
      </AbsoluteFill>
    );
  }

  // motor: a path from the crystal can, through the chip (the divider), to the coil.
  const z = interpolate(frame, [0, durationInFrames], [1.18, 1.26]);
  const shot: Shot = { place: SHOT.place, focus: [0.52, 0.46] };
  const P = (uv: readonly [number, number]) => (m ? toFrame(m, shot, z, uv[0], uv[1]) : { x: 500, y: 900, scale: 1 });
  const can = P(MOVEMENT.can);
  const chip = P(MOVEMENT.chip);
  const coil = P(MOVEMENT.coil);
  const mid1 = { x: (can.x + chip.x) / 2 + 40, y: (can.y + chip.y) / 2 };
  const segs = [
    { d: `M${can.x} ${can.y} L${mid1.x} ${mid1.y}`, speed: 46, dash: 14, gap: 16 },
    { d: `M${mid1.x} ${mid1.y} L${chip.x} ${chip.y}`, speed: 20, dash: 20, gap: 26 },
    { d: `M${chip.x} ${chip.y} Q${(chip.x + coil.x) / 2} ${chip.y - 120} ${coil.x} ${coil.y}`, speed: 7, dash: 26, gap: 40 },
  ];
  const coilLen = Math.hypot(coil.x - chip.x, coil.y - chip.y) * 1.2;
  const glow = 0.5 + 0.5 * Math.cos(((frame % fps) / fps) * 2 * Math.PI);
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [z, z], grade: 0.34, fill: true }} />
      <DashFlow
        color={accent}
        segments={[...segs, { d: `M${coil.x} ${coil.y} m-0.01 0 a62 62 0 1 0 0.01 0`, speed: coilLen / 12, every: fps, length: 390, dash: 60, width: 8 }]}
      />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <circle cx={coil.x} cy={coil.y} r={70 + 10 * glow} fill="none" stroke={accent} strokeWidth={5} opacity={0.5 + 0.5 * glow} style={{ filter: `drop-shadow(0 0 ${10 + 16 * glow}px ${accent})` }} />
      </svg>
      <div style={{ position: "absolute", left: gutterPx, top: px(0.66), font: `800 52px ${mono}`, letterSpacing: "0.12em", color: colors.textActive, padding: "10px 20px", background: `${colors.base}e6`, border: `3px solid ${accent}` }}>
        STEPPER MOTOR
      </div>
      <div style={{ position: "absolute", left: gutterPx, top: px(0.66) + 104, font: `500 24px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted }}>
        CRYSTAL → DIVIDER → ONE PULSE A SECOND
      </div>
    </AbsoluteFill>
  );
};

export default Movement;
