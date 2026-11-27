import { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, hot, mono, Particles, pick, Stage3D, type SceneProps } from "@engine";
import { useJet, useProjector, type V3 } from "./jet";

const CAM = { pos: [0, 0.4, 21] as V3, look: [0, 0.4, 0] as V3, fov: 30 };
const CL_X = -0.2; // centre of lift (local x)
const CG_STABLE = 0.75; // ahead of the lift
const CG_RELAXED = -0.85; // behind the lift
const SCALE = 0.92;
const YAW = 0.38; // slight three-quarter so the wing reads as 3D

type Phase = "stable" | "trim" | "relaxed" | "turn";

const Arrow: React.FC<{ x: number; y: number; dx: number; dy: number; len: number; color: string; width?: number; opacity?: number; label?: string; labelSide?: "left" | "right" }> = ({
  x,
  y,
  dx,
  dy,
  len,
  color,
  width = 5,
  opacity = 1,
  label,
  labelSide = "right",
}) => {
  if (len < 2) return null;
  const x2 = x + dx * len;
  const y2 = y + dy * len;
  const h = 18;
  const px_ = -dy;
  const py_ = dx;
  return (
    <g opacity={opacity} style={{ filter: `drop-shadow(0 0 8px ${color})` }}>
      <line x1={x} y1={y} x2={x2 - dx * h * 0.8} y2={y2 - dy * h * 0.8} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <polygon points={`${x2},${y2} ${x2 - dx * h + px_ * h * 0.55},${y2 - dy * h + py_ * h * 0.55} ${x2 - dx * h - px_ * h * 0.55},${y2 - dy * h - py_ * h * 0.55}`} fill={color} />
      {label ? (
        <text
          x={x2 + (labelSide === "right" ? 18 : -18) + (dx !== 0 ? dx * 10 : 0)}
          y={y2 + (dy !== 0 ? dy * 28 : 8)}
          textAnchor={labelSide === "right" ? "start" : "end"}
          fill={color}
          style={{ font: `500 22px ${mono}`, letterSpacing: "0.14em" }}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
};

/** Classic quartered centre-of-gravity symbol. */
const CgSymbol: React.FC<{ x: number; y: number; r?: number; color: string }> = ({ x, y, r = 17, color }) => (
  <g style={{ filter: `drop-shadow(0 0 8px ${color})` }}>
    <circle cx={x} cy={y} r={r} fill={colors.base} stroke={color} strokeWidth={3} />
    <path d={`M${x} ${y} L${x} ${y - r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`} fill={color} />
    <path d={`M${x} ${y} L${x} ${y + r} A${r} ${r} 0 0 1 ${x - r} ${y} Z`} fill={color} />
  </g>
);

/**
 * Episode 002: side-profile stability diagram on the wireframe jet.
 *   stable:  CG ahead of lift (stable)            trim: + tail downforce and trim drag
 *   relaxed: CG slides behind lift; tail push and drag fall away
 *   turn:    relaxed jet pulls into a tightening turn arc
 */
const LiftVsGravity: React.FC<SceneProps> = ({ props, accent, palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, ["stable", "trim", "relaxed", "turn"] as const, "stable") as Phase;
  const geo = useJet("f16");
  const project = useProjector(CAM.pos, CAM.look, CAM.fov);

  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  // Relaxed: the CG crosses behind the lift late in the beat, landing on the narrated "behind".
  const slide = interpolate(frame, [durationInFrames * 0.3, durationInFrames * 0.82], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const cgX = phase === "stable" || phase === "trim" ? CG_STABLE : phase === "relaxed" ? CG_STABLE + (CG_RELAXED - CG_STABLE) * slide : CG_RELAXED;
  const tailLen = phase === "trim" ? 120 * spring({ frame: frame - 6, fps, config: { damping: 14 } }) : phase === "relaxed" ? 120 * (1 - slide) : 0;
  const dragLen = phase === "trim" ? 210 * spring({ frame: frame - 10, fps, config: { damping: 14 } }) : phase === "relaxed" ? 210 - 130 * slide : phase === "turn" ? 80 : 0;
  const turnT = phase === "turn" ? interpolate(frame, [0, durationInFrames], [0, 1], { easing: Easing.inOut(Easing.quad) }) : 0;
  const pitchUp = phase === "turn" ? 0.32 * turnT : 0;
  const settle = Math.min(1, frame / 12);
  const shiftX = phase === "turn" ? -1.3 * settle : 0;
  const jetY = phase === "turn" ? 0.6 - 0.7 * settle : 0.6;

  // Same transform as the 3D jet, to pin 2D labels onto it.
  const obj = useMemo(() => new THREE.Object3D(), []);
  obj.position.set(shiftX, jetY, 0);
  obj.rotation.set(0, YAW, pitchUp);
  obj.scale.setScalar(SCALE);
  obj.updateMatrixWorld(true);
  const at = (x: number, y = 0, z = 0) => project(obj.localToWorld(new THREE.Vector3(x, y, z)));

  const cl = at(CL_X);
  const cg = at(cgX);
  const tail = at(-3.3, 0, 0);
  const rear = at(-3.4, 0, 0);
  // Stability gauge: needle from STABLE (CG well ahead) to UNSTABLE (CG behind).
  const margin = (cgX - CL_X) / (CG_STABLE - CL_X); // 1 = stable design, <0 = behind the lift
  const gauge = { x0: 150, x1: 870, y: 1210 };
  const needleX = gauge.x0 + (gauge.x1 - gauge.x0) * Math.min(1, Math.max(0, (1 - margin) / 2.4));
  const nose = at(3.3, 0, 0);
  const stable = cgX > CL_X;
  const statusColor = stable ? colors.textActive : accent;

  // Turn arc: a loop from the nose, radius tightening as the turn builds.
  const R = 165 - 70 * turnT;
  const sweep = Math.PI * 1.3 * Math.min(1, turnT * 1.6);
  const arc = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 63) * sweep;
    return `${i ? "L" : "M"}${(nose.x + Math.sin(a) * R).toFixed(1)} ${(nose.y - R + Math.cos(a) * R).toFixed(1)}`;
  }).join(" ");

  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={CAM.pos} lookAt={CAM.look} fov={CAM.fov} />
        <group position={[shiftX, jetY, 0]} rotation={[0, YAW, pitchUp]} scale={SCALE}>
          <lineSegments geometry={geo}>
            <lineBasicMaterial color={hot(accent, 1.5)} toneMapped={false} transparent opacity={enter} />
          </lineSegments>
        </group>
        <gridHelper args={[60, 30, new THREE.Color(accent).multiplyScalar(0.3), new THREE.Color(accent).multiplyScalar(0.14)]} position={[0, -4, 0]} />
        <Particles frame={frame} color={accent} count={500} bounds={[40, -4, 10, 10, 40]} size={0.08} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: enter }}>
        {/* fuselage reference line */}
        <line x1={rear.x - 30} y1={rear.y} x2={nose.x + 30} y2={nose.y} stroke={colors.textMuted} strokeOpacity={0.35} strokeDasharray="6 8" strokeWidth={2} />
        <Arrow x={cl.x} y={cl.y - 6} dx={0} dy={-1} len={170} color={accent} label="LIFT" />
        <Arrow x={cg.x} y={cg.y + 20} dx={0} dy={1} len={phase === "turn" ? 80 : 130} color={colors.textActive} label="WEIGHT" labelSide="left" />
        <Arrow x={tail.x} y={tail.y + 10} dx={0} dy={1} len={tailLen} color={palette.amber} opacity={Math.min(1, tailLen / 40)} label="TAIL PUSH" labelSide="right" />
        <Arrow x={cl.x + 230} y={cl.y + 70} dx={-1} dy={0} len={dragLen} color={colors.textMuted} width={4} label="DRAG" labelSide="right" />
        <CgSymbol x={cg.x} y={cg.y} color={colors.textActive} />
        <text x={cg.x} y={cg.y - 34} textAnchor="middle" fill={colors.textActive} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>
          CG
        </text>
        {phase !== "turn" ? (
          <g opacity={enter}>
            <defs>
              <linearGradient id="stab-grad" x1="0" x2="1">
                <stop offset="0" stopColor={colors.textActive} stopOpacity={0.7} />
                <stop offset="1" stopColor={accent} stopOpacity={0.95} />
              </linearGradient>
            </defs>
            <text x={gauge.x0} y={gauge.y - 34} fill={colors.textMuted} style={{ font: `500 20px ${mono}`, letterSpacing: "0.16em" }}>
              STATIC STABILITY
            </text>
            <rect x={gauge.x0} y={gauge.y - 5} width={gauge.x1 - gauge.x0} height={10} rx={5} fill="url(#stab-grad)" opacity={0.55} />
            <line x1={(gauge.x0 + gauge.x1) / 2} y1={gauge.y - 16} x2={(gauge.x0 + gauge.x1) / 2} y2={gauge.y + 16} stroke={colors.textMuted} strokeWidth={2} />
            <text x={gauge.x0} y={gauge.y + 44} fill={colors.textActive} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>STABLE</text>
            <text x={gauge.x1} y={gauge.y + 44} textAnchor="end" fill={accent} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>UNSTABLE</text>
            <polygon points={`${needleX},${gauge.y - 12} ${needleX - 14},${gauge.y - 36} ${needleX + 14},${gauge.y - 36}`} fill="#fff" style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />
          </g>
        ) : null}
        {phase === "turn" && turnT > 0 ? (
          <path d={arc} fill="none" stroke={accent} strokeWidth={4} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${accent})` }} strokeDasharray="14 10" strokeDashoffset={-frame * 2} />
        ) : null}
      </svg>
      <div style={{ position: "absolute", left: 64, top: 560, font: `500 22px ${mono}`, letterSpacing: "0.18em", color: statusColor, opacity: enter }}>
        {stable ? (phase === "trim" ? "◉ STABLE · PAYING TRIM DRAG" : "◉ STABLE · CG AHEAD OF LIFT") : phase === "turn" ? "◉ RELAXED STABILITY · TIGHTER TURN" : "◉ RELAXED STABILITY · CG BEHIND LIFT"}
      </div>
    </AbsoluteFill>
  );
};

export default LiftVsGravity;
