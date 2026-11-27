import { useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, GlowPath, heightAt, hot, mix, Particles, ROUTE_Z, Stage3D, straightRoute, Terrain, terrainRoute, type SceneProps } from "@engine";

const TOWERS = 9;
const H = 7;

/** Lattice tower as line segments: 4 tapered legs, rings and cross-braces. */
const latticeGeometry = () => {
  const pts: number[] = [];
  const w = (y: number) => 0.7 - (y / H) * 0.55;
  const corner = (y: number, i: number): [number, number, number] => {
    const s = w(y);
    return [i % 3 === 0 ? -s : s, y, i < 2 ? -s : s];
  };
  const seg = (a: number[], b: number[]) => pts.push(...a, ...b);
  const levels = [0, 1.2, 2.4, 3.6, 4.8, 6, H];
  for (let k = 0; k < levels.length - 1; k++) {
    const [y0, y1] = [levels[k], levels[k + 1]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      seg(corner(y0, i), corner(y1, i)); // leg
      seg(corner(y1, i), corner(y1, j)); // ring
      seg(corner(y0, i), corner(y1, j)); // brace
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return g;
};

/**
 * Episode 001: microwave towers rise along the route and an amber beam hops
 * tower to tower through the air, above the buried fiber.
 */
const MicrowaveTowers: React.FC<SceneProps> = ({ accent, palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lattice = useMemo(latticeGeometry, []);
  const fiber = useMemo(() => terrainRoute(() => 0, 0.12), []);
  const straight = useMemo(() => straightRoute(), []);

  const towers = useMemo(
    () =>
      Array.from({ length: TOWERS }, (_, i) => {
        const t = 0.04 + (i / (TOWERS - 1)) * 0.92;
        const z = ROUTE_Z.start + (ROUTE_Z.end - ROUTE_Z.start) * t;
        const x = i % 2 ? 0.8 : -0.8;
        const base = Math.max(heightAt(x, z), straight.getPointAt(t).y - 0.45);
        return { x, z, base };
      }),
    [straight],
  );

  const rise = towers.map((_, i) => spring({ frame: frame - (2 + i * 4), fps, config: { damping: 14, stiffness: 120 } }));
  const hops = useMemo(() => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < TOWERS - 1; i++) {
      const a = new THREE.Vector3(towers[i].x, towers[i].base + H + 0.4, towers[i].z);
      const b = new THREE.Vector3(towers[i + 1].x, towers[i + 1].base + H + 0.4, towers[i + 1].z);
      path.add(new THREE.LineCurve3(a, b));
    }
    return path;
  }, [towers]);
  const beam = interpolate(frame, [14, durationInFrames * 0.85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });

  const t = interpolate(frame, [0, durationInFrames - 1], [0, 1], { easing: Easing.inOut(Easing.cubic) });
  const latticeColor = mix(accent, "#ffffff", 0.35).multiplyScalar(0.55);
  const fiberColor = `#${mix(accent, colors.textMuted, 0.7).getHexString()}`;

  return (
    <Stage3D>
      <CameraRig position={[14 - t * 5, 7 + t * 5, 72 - t * 16]} lookAt={[0, 5, 20 - t * 22]} fov={50} />
      <Terrain accent={accent} glow={0.7} fogFar={140} />
      <GlowPath curve={fiber} progress={1} color={fiberColor} intensity={1.4} halo={false} head={false} radius={0.07} />
      {towers.map((tw, i) => (
        <group key={i} position={[tw.x, tw.base, tw.z]} scale={[1, Math.max(0.001, rise[i]), 1]}>
          <lineSegments geometry={lattice}>
            <lineBasicMaterial color={latticeColor} transparent opacity={0.9} />
          </lineSegments>
          <mesh position={[0, H - 0.9, i % 2 ? -0.35 : 0.35]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.45, 0.25, 0.2, 24]} />
            <meshBasicMaterial color={latticeColor} />
          </mesh>
          <mesh position={[0, H + 0.15, 0]}>
            <sphereGeometry args={[0.16, 16, 16]} />
            <meshBasicMaterial color={hot(colors.hot, (frame + i * 7) % 30 < 15 ? 6 : 0.6)} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <GlowPath curve={hops} progress={beam} color={palette.amber} radius={0.08} intensity={7} />
      <Particles frame={frame} color={palette.amber} count={900} brightness={1.2} />
    </Stage3D>
  );
};

export default MicrowaveTowers;
