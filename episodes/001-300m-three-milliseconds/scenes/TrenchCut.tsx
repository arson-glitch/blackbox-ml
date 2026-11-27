import { useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import {
  CameraRig,
  colors,
  GlowPath,
  heightAt,
  hot,
  mix,
  mulberry32,
  Particles,
  pick,
  RIDGE_Z,
  ROUTE_Z,
  Stage3D,
  straightRoute,
  Terrain,
  windingRoute,
  type SceneProps,
} from "@engine";

type Vec3 = [number, number, number];
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Vec3;

/** Flickering sparks around the cutting head; positions re-seeded each frame. */
const Sparks: React.FC<{ at: THREE.Vector3; frame: number; color: string; count?: number; spread?: number }> = ({
  at,
  frame,
  color,
  count = 60,
  spread = 1.2,
}) => {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const rand = mulberry32(1000 + frame);
  const arr = (geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
  for (let i = 0; i < count; i++) {
    const r = rand() ** 2 * spread;
    const a = rand() * Math.PI * 2;
    arr[i * 3] = at.x + Math.cos(a) * r;
    arr[i * 3 + 1] = at.y + rand() * spread * 0.9;
    arr[i * 3 + 2] = at.z + Math.sin(a) * r;
  }
  geometry.attributes.position.needsUpdate = true;
  return (
    <points geometry={geometry}>
      <pointsMaterial color={hot(color, 4)} size={0.12} sizeAttenuation transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
};

/** Expanding flash for a rock blast. */
const Blast: React.FC<{ at: THREE.Vector3; age: number; color: string }> = ({ at, age, color }) => {
  if (age < 0 || age > 18) return null;
  const k = age / 18;
  return (
    <mesh position={at} scale={0.4 + k * 3.2}>
      <sphereGeometry args={[1, 24, 24]} />
      <meshBasicMaterial color={hot(color, 3 * (1 - k))} transparent opacity={(1 - k) ** 2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  );
};

/**
 * Episode 001: a straight trench cut across the terrain.
 *   phase "cut":   old winding rail route dims while the straight line is cut.
 *   phase "ridge": close on the Alleghenies; blasts open the way for the line.
 */
const TrenchCut: React.FC<SceneProps> = ({ props, accent, palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const phase = pick(props.phase, ["cut", "ridge"] as const, "cut");
  const straight = useMemo(() => straightRoute(), []);
  const winding = useMemo(() => windingRoute(), []);
  const t = interpolate(frame, [0, durationInFrames - 1], [0, 1], { easing: Easing.inOut(Easing.cubic) });

  if (phase === "ridge") {
    // Route progress across the ridge band only.
    const zToT = (z: number) => (z - ROUTE_Z.start) / (ROUTE_Z.end - ROUTE_Z.start);
    const p = interpolate(frame, [0, durationInFrames * 0.85], [zToT(RIDGE_Z + 30), zToT(RIDGE_Z - 25)], {
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    });
    const head = straight.getPointAt(p);
    const blasts = [RIDGE_Z + 14, RIDGE_Z + 5, RIDGE_Z - 4, RIDGE_Z - 13].map((z, i) => ({
      at: new THREE.Vector3(i % 2 ? 1.2 : -1.2, heightAt(0, z) + 0.8, z),
      age: frame - (8 + i * 12),
    }));
    return (
      <Stage3D>
        <CameraRig position={lerp3([9, 5, RIDGE_Z + 34], [5, 7.5, RIDGE_Z + 18], t)} lookAt={[0, 2.5, RIDGE_Z - 4 - t * 6]} fov={48} />
        <Terrain accent={accent} glow={1.3} fogFar={90} />
        <GlowPath curve={straight} progress={p} color={accent} />
        <Sparks at={head} frame={frame} color={palette.amber} />
        {blasts.map((b, i) => (
          <Blast key={i} at={b.at} age={b.age} color={palette.amber} />
        ))}
        <Particles frame={frame} color={accent} count={1000} bounds={[40, 0.5, 12, RIDGE_Z + 40, 80]} />
      </Stage3D>
    );
  }

  const cut = interpolate(frame, [6, durationInFrames * 0.8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  const oldColor = `#${mix(accent, colors.textMuted, interpolate(frame, [0, 24], [0.3, 0.8], { extrapolateRight: "clamp" })).getHexString()}`;
  return (
    <Stage3D>
      <CameraRig position={lerp3([-30, 48, 70], [-16, 40, 64], t)} lookAt={lerp3([0, 0, 0], [0, 0, -6], t)} fov={50} />
      <Terrain accent={accent} glow={0.8} fogFar={170} />
      <GlowPath curve={winding} progress={1} color={oldColor} intensity={1.3} halo={false} head={false} radius={0.16} />
      <GlowPath curve={straight} progress={cut} color={accent} radius={0.16} />
      {cut > 0 && cut < 1 ? <Sparks at={straight.getPointAt(cut)} frame={frame} color={palette.amber} spread={1.8} /> : null}
      <Particles frame={frame} color={accent} count={900} />
    </Stage3D>
  );
};

export default TrenchCut;
