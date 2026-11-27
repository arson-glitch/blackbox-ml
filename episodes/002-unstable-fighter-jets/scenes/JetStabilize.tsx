import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, hot, mix, mono, Particles, pick, px, Stage3D, zones, type SceneProps } from "@engine";
import { anchors, useJet, wobble, type JetVariant, type V3 } from "./jet";

/** Up/down correction arrow: thin shaft + cone, glowing. */
const Vector: React.FC<{ at: V3; len: number; color: string; opacity: number }> = ({ at, len, color, opacity }) => {
  const dir = Math.sign(len) || 1;
  const L = Math.max(0.05, Math.abs(len));
  return (
    <group position={at} scale={[1, dir, 1]}>
      <mesh position={[0, L / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.03, L, 8]} />
        <meshBasicMaterial color={hot(color, 4)} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh position={[0, L + 0.12, 0]}>
        <coneGeometry args={[0.1, 0.26, 12]} />
        <meshBasicMaterial color={hot(color, 5)} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial color={hot("#ffffff", 4)} transparent opacity={opacity} toneMapped={false} />
      </mesh>
    </group>
  );
};

/**
 * Episode 002: a wireframe fighter.
 *   phase "chaos-lock": tumbles with growing pitch/roll, then snaps steady as telemetry locks on.
 *   phase "lock":       already locked; small continuous corrections on every control surface.
 *   variant f16 | x29 · camera "orbit" | "pull-out" · lockAt: fraction of the beat (default 0.55)
 */
const JetStabilize: React.FC<SceneProps> = ({ props, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const variant = pick(props.variant, ["f16", "x29"] as const, "f16") as JetVariant;
  const phase = pick(props.phase, ["chaos-lock", "lock"] as const, "lock");
  const camMode = pick(props.camera, ["orbit", "pull-out"] as const, "orbit");
  const geo = useJet(variant);

  const lockFrac = typeof props.lockAt === "number" ? props.lockAt : 0.55;
  const lockAt = phase === "chaos-lock" ? Math.round(durationInFrames * lockFrac) : -1;
  const chaosAmp = (f: number) => 0.18 + 0.75 * Math.min(1, Math.max(0, f) / Math.max(1, lockAt));
  const chaos = (f: number) => ({
    pitch: chaosAmp(f) * wobble(f, 0.21, 0.47, 0.3),
    roll: chaosAmp(f) * 0.7 * wobble(f, 0.15, 0.33, 1.7),
    yaw: chaosAmp(f) * 0.25 * wobble(f, 0.11, 0.29, 2.9),
  });
  const s = phase === "lock" ? 1 : spring({ frame: frame - lockAt, fps, config: { damping: 11, stiffness: 210, mass: 0.7 } });
  const c = phase === "lock" ? { pitch: 0, roll: 0, yaw: 0 } : chaos(Math.min(frame, lockAt));
  const micro = 0.012 * Math.sin(frame * 0.9);
  const pitch = c.pitch * (1 - s) + micro;
  const roll = c.roll * (1 - s) + micro * 0.6;
  const yaw = c.yaw * (1 - s);
  const locked = phase === "lock" || frame >= lockAt;
  const vecOn = locked ? (phase === "lock" ? interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }) : s) : 0;
  const flash = phase === "chaos-lock" && frame >= lockAt ? interpolate(frame - lockAt, [0, 14], [1, 0], { extrapolateRight: "clamp" }) : 0;

  const t = interpolate(frame, [0, durationInFrames], [0, 1], { easing: Easing.inOut(Easing.cubic) });
  const camPos: V3 =
    camMode === "pull-out"
      ? [10 + t * 4, 3.5 + t * 2.5, 13 + t * 9]
      : [13 * Math.cos(0.55 + t * 0.35), 3.8, 15 * Math.sin(0.95 + t * 0.35) + 2];
  const jetColor = locked ? accent : `#${mix(accent, colors.textMuted, 0.35).getHexString()}`;

  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={camPos} lookAt={[0, 0.2, 0]} fov={42} />
        <gridHelper args={[160, 64, new THREE.Color(accent).multiplyScalar(0.35), new THREE.Color(accent).multiplyScalar(0.18)]} position={[0, -7, 0]} />
        <group rotation={[roll, yaw, pitch]}>
          <lineSegments geometry={geo}>
            <lineBasicMaterial color={hot(jetColor, 1.6 + flash * 3)} toneMapped={false} />
          </lineSegments>
          {anchors(variant).map((a, i) => (
            <Vector key={i} at={a} len={(0.55 + 0.45 * Math.sin(frame * 0.8 + i * 1.7)) * (i % 2 ? -1 : 1)} color={accent} opacity={vecOn} />
          ))}
        </group>
        {flash > 0 ? (
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={1 + (1 - flash) * 5}>
            <torusGeometry args={[1.2, 0.02, 8, 96]} />
            <meshBasicMaterial color={hot(accent, 6 * flash)} transparent opacity={flash} toneMapped={false} />
          </mesh>
        ) : null}
        <Particles frame={frame} color={accent} count={900} bounds={[60, -6, 14, 40, 80]} size={0.1} />
      </Stage3D>
      <div
        style={{
          position: "absolute",
          left: 64,
          top: px(zones.focal[0]) + 8,
          font: `500 22px ${mono}`,
          letterSpacing: "0.18em",
          color: locked ? accent : colors.textMuted,
          opacity: locked ? vecOn : 0.9,
        }}
      >
        {locked ? "◉ FLY-BY-WIRE · LOCKED" : `○ UNSTABLE · PITCH ${(pitch * 57.3).toFixed(0).padStart(3, " ")}°`}
      </div>
    </AbsoluteFill>
  );
};

export default JetStabilize;
