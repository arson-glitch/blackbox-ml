import { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, hot, mono, mulberry32, Particles, pick, px, Stage3D, type SceneProps } from "@engine";
import { deformed, useTank, type TankKind } from "./tank3d";

type V3 = [number, number, number];
/** Three-quarter side view for the b01/b02 cameras: the Sherman profile reads, not just the nose. */
const HERO_YAW = 0.2;

/** A tank: dark occluding body + glowing edge lines. Deformed when fill ≠ 1 or wobbling. */
const Tank: React.FC<{
  kind: TankKind;
  color: string;
  fill?: number;
  seed?: number;
  wobble?: number;
  position?: V3;
  yaw?: number;
  scale?: number;
  glow?: number;
  opacity?: number;
  body?: string;
}> = ({ kind, color, fill = 1, seed = 0, wobble = 0, position = [0, 0, 0], yaw = 0, scale = 1, glow = 1.6, opacity = 1, body }) => {
  const { mesh, edges } = useTank(kind);
  const still = fill === 1 && wobble === 0;
  const m = useMemo(() => (still ? mesh : deformed(mesh, fill, seed, wobble)), [still, mesh, fill, seed, wobble]);
  const e = useMemo(() => (still ? edges : deformed(edges, fill, seed, wobble)), [still, edges, fill, seed, wobble]);
  return (
    <group position={position} rotation={[0, yaw, 0]} scale={scale}>
      <mesh geometry={m}>
        <meshBasicMaterial color={body ?? colors.base} transparent opacity={0.92 * opacity} polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} side={THREE.DoubleSide} depthWrite={opacity > 0.5} />
      </mesh>
      <lineSegments geometry={e}>
        <lineBasicMaterial color={hot(color, glow)} toneMapped={false} transparent opacity={opacity} />
      </lineSegments>
    </group>
  );
};

const Grid: React.FC<{ accent: string; y?: number }> = ({ accent, y = 0 }) => (
  <gridHelper args={[220, 88, new THREE.Color(accent).multiplyScalar(0.35), new THREE.Color(accent).multiplyScalar(0.18)]} position={[0, y, 0]} />
);

/** Faint duplicates receding into fog: an army, not a row of icons. */
const GHOSTS = (() => {
  const r = mulberry32(11);
  const out: { pos: V3; yaw: number; delay: number }[] = [];
  // Ranks receding behind the hero, like a division parked in the dark.
  for (let row = 0; row < 7; row++)
    for (let col = -4; col <= 4; col++) {
      const x = col * 8.5 + (row % 2) * 4.2 + (r() - 0.5) * 2;
      const z = -9 - row * 11 + (r() - 0.5) * 3;
      if (Math.abs(x) < 7 && row < 1) continue;
      out.push({ pos: [x, 0, z], yaw: HERO_YAW + (r() - 0.5) * 0.2, delay: 2 + row * 4 + Math.round(r() * 8) });
    }
  return out;
})();

/** b01: hero rubber M4 on the grid, slow orbit + push-in, the phantom army behind it. */
const Hook: React.FC<SceneProps> = ({ accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = interpolate(frame, [0, durationInFrames], [0, 1], { easing: Easing.inOut(Easing.cubic) });
  const a = 0.95 - t * 0.22;
  const r = 15.5 - t * 3.2;
  // Low, heroic angle: the horizon sits just under the headline, the army recedes behind the tank.
  const cam: V3 = [r * Math.cos(a), 2.75 - t * 0.35, r * Math.sin(a)];
  const on = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const flash = interpolate(frame, [0, 10], [2.2, 0], { extrapolateRight: "clamp" });
  return (
    <Stage3D fog={[22, 110]}>
      <CameraRig position={cam} lookAt={[-0.6, 0.25, -0.5]} fov={46} />
      <Grid accent={accent} />
      {GHOSTS.map((g, i) => (
        <Tank key={i} kind="rubber" color={accent} position={g.pos} scale={0.9} yaw={g.yaw} glow={1.25} opacity={0.6 * interpolate(frame, [g.delay, g.delay + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      ))}
      {/* Soft rubber: a slow, barely-there breathing wobble. */}
      <Tank kind="rubber" color={accent} yaw={HERO_YAW} scale={0.9} glow={1.6 + flash} opacity={on} wobble={0.006 * Math.sin(frame * 0.16)} seed={frame} />
      <Particles frame={frame} color={accent} count={700} bounds={[60, -6, 14, 40, 80]} size={0.1} />
    </Stage3D>
  );
};

/** Split framing (b02). */
const SPLIT_X = 1.69;
/** Split centre, nudged left of frame centre (away from the button rail). */
const SPLIT_C = 0.0;
/** Label column centres (frame px); the tanks above were placed to sit over them. */
const LABEL_COLS = [245, 755];
const SPLIT_SCALE = 0.45;
const SPLIT_YAW = -0.72;
const CAM_B: V3 = [0, 2.3, 13];
const LOOK_B_Y = -0.35;
const LABEL_TOP = 0.5;

/** b02: the sheet puffs up into a rubber tank, then splits against the real one. */
const Inflate: React.FC<SceneProps> = ({ accent, facts, speechFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = speechFrame;
  const tInflate = sp - 6;
  const tSplit = sp + Math.round(1.05 * fps); // "Each weighed…"
  const tLeft = sp + Math.round(1.45 * fps); // "93"
  const tReal = sp + Math.round(2.5 * fps); // "Real tanks…"
  const tRight = sp + Math.round(3.3 * fps); // "32"

  // Puff from the sheet that lands on "rubber" (~0.65 s after the first word), then a rubbery overshoot.
  const tFull = sp + Math.round(0.68 * fps);
  const puff = interpolate(frame, [tInflate, tFull], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const fill = puff + (frame > tFull ? 0.07 * Math.sin((frame - tFull) * 0.55) * Math.exp(-(frame - tFull) / 9) : 0);
  // Settle wobble after it fills, then a gentle rubbery breathing that never quite stops.
  const wob = frame > tFull ? 0.035 * Math.sin((frame - tFull) * 0.75) * Math.exp(-(frame - tFull) / 14) + 0.006 * Math.sin(frame * 0.16) : 0;
  const bob = 0.05 * Math.sin(frame * 0.18);

  const k = interpolate(frame, [tSplit, tSplit + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  // Side by side at the SAME three-quarter angle, each ~45% of the frame wide, above its label.
  const LEFT_X = SPLIT_C - SPLIT_X;
  const RIGHT_X = SPLIT_C + SPLIT_X;
  const rubberPos: V3 = [LEFT_X * k, bob * k, 0];
  const rubberScale = 1 - (1 - SPLIT_SCALE) * k;
  const rubberYaw = HERO_YAW + (SPLIT_YAW - HERO_YAW) * k;

  // Real tank: heavy drop, lands hard, settles a little INTO the grid.
  const drop = spring({ frame: frame - tReal, fps, config: { damping: 15, stiffness: 140, mass: 2.2 } });
  const realY = frame < tReal ? 8 : 8 * (1 - Math.min(1, drop)) - 0.14 * Math.min(1, drop);
  const landed = frame - (tReal + 7);
  const ring = landed > 0 ? interpolate(landed, [0, 22], [0, 1], { extrapolateRight: "clamp" }) : 0;
  const shake = landed > 0 && landed < 10 ? Math.exp(-landed / 3) * 0.12 * Math.sin(landed * 2.7) : 0;

  const camA: V3 = [9.5, 3.4, 11.5];
  const camB: V3 = CAM_B;
  const cam: V3 = [camA[0] + (camB[0] - camA[0]) * k, camA[1] + (camB[1] - camA[1]) * k + shake, camA[2] + (camB[2] - camA[2]) * k];
  const look: V3 = [-1.2 * (1 - k), -1.1 * (1 - k) + LOOK_B_Y * k, -1 * (1 - k)];

  const appear = (t: number) => spring({ frame: frame - t, fps, config: { damping: 14, stiffness: 170 } });
  const left = appear(tLeft);
  const right = appear(tRight);
  const dummy = facts.ga_dummy_weight?.value;
  const real = facts.ga_real_tank_weight?.value;
  const cols = LABEL_COLS;
  const labelTop = px(LABEL_TOP);

  return (
    <AbsoluteFill>
      <Stage3D fog={[20, 80]}>
        <CameraRig position={cam} lookAt={look} fov={46} />
        <Grid accent={accent} />
        <Tank kind="rubber" color={accent} fill={fill} seed={frame} wobble={wob} position={rubberPos} yaw={rubberYaw} scale={rubberScale} glow={1.7} />
        {frame >= tReal ? <Tank kind="steel" color="#ffffff" position={[RIGHT_X, realY, 0]} yaw={SPLIT_YAW} scale={SPLIT_SCALE} glow={1.5} body="#1E2433" /> : null}
        {ring > 0 && ring < 1 ? (
          <mesh position={[RIGHT_X, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={SPLIT_SCALE * (1.2 + ring * 3.6)}>
            <ringGeometry args={[0.95, 1, 64]} />
            <meshBasicMaterial color={hot("#ffffff", 3)} transparent opacity={1 - ring} toneMapped={false} />
          </mesh>
        ) : null}
        <Particles frame={frame} color={accent} count={600} bounds={[60, -6, 14, 40, 80]} size={0.1} />
      </Stage3D>
      {/* split divider */}
      <div style={{ position: "absolute", left: (LABEL_COLS[0] + LABEL_COLS[1]) / 2, top: px(0.33), width: 2, height: px(0.3) * k, background: `linear-gradient(${colors.textMuted}00, ${colors.textMuted}aa, ${colors.textMuted}00)` }} />
      {[
        { on: left, value: dummy, unit: "LB", tag: "RUBBER DUMMY", color: accent, glow: true },
        { on: right, value: real, unit: "TONS", tag: "REAL TANK", color: colors.textActive, glow: false },
      ].map((c, i) => (
        <div key={c.tag} style={{ position: "absolute", left: cols[i] - 230, width: 460, top: labelTop, textAlign: "center", opacity: c.on, transform: `translateY(${(1 - c.on) * 40}px) scale(${0.9 + 0.1 * c.on})` }}>
          <div style={{ font: `500 22px ${mono}`, letterSpacing: "0.22em", color: colors.textMuted }}>{c.tag}</div>
          <div style={{ font: `700 132px ${mono}`, lineHeight: 1.05, letterSpacing: "-0.04em", color: c.color, textShadow: c.glow ? `0 0 30px ${c.color}` : "0 0 18px #ffffff55" }}>
            {c.value ?? ""}
          </div>
          <div style={{ font: `700 40px ${mono}`, letterSpacing: "0.2em", color: c.color }}>{c.unit}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};

/** Rubber M4 in 3D. Props: phase = hook (b01) | inflate (b02). */
const RubberTank3D: React.FC<SceneProps> = (p) => {
  const phase = pick(p.props.phase, ["hook", "inflate"] as const, "hook");
  return <AbsoluteFill style={{ backgroundColor: colors.base }}>{phase === "hook" ? <Hook {...p} /> : <Inflate {...p} />}</AbsoluteFill>;
};

export default RubberTank3D;
