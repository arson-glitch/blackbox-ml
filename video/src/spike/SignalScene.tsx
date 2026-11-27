import { ThreeCanvas } from "@remotion/three";
import { PostFX } from "../fx/PostFX";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { fbm, mulberry32 } from "../fx/rng";
import { colors } from "../theme/tokens";

const TERRAIN_W = 90;
const TERRAIN_D = 180;
const Z_START = 58; // Chicago end (near camera)
const Z_END = -90; // New Jersey end (far)

/** Height field: rolling plains with a ridge band (the Alleghenies) mid-route. */
const heightAt = (x: number, z: number) => {
  const ridge = Math.exp(-(((z + 15) / 22) ** 2)) * 5.5;
  const n = fbm(x * 0.06 + 10, z * 0.06 + 3, 5, 7);
  return (n - 0.45) * 3 + ridge * fbm(x * 0.12, z * 0.12, 4, 11);
};

const terrainVert = /* glsl */ `
  varying vec3 vWorld;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const terrainFrag = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uBase;
  uniform float uFogFar;
  varying vec3 vWorld;
  varying float vDepth;
  float gridLine(vec2 p, float spacing) {
    vec2 g = abs(fract(p / spacing - 0.5) - 0.5) / fwidth(p / spacing);
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    float minor = gridLine(vWorld.xz, 2.0) * 0.35;
    float major = gridLine(vWorld.xz, 10.0) * 0.8;
    float h = clamp(vWorld.y / 6.0, 0.0, 1.0);
    vec3 col = uBase + vec3(0.02, 0.03, 0.05) * h;
    col += uAccent * (minor + major) * (0.12 + 0.25 * h);
    float fog = smoothstep(uFogFar * 0.25, uFogFar, vDepth);
    gl_FragColor = vec4(mix(col, uBase, fog), 1.0);
  }
`;

const Terrain: React.FC<{ accent: THREE.Color }> = ({ accent }) => {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(TERRAIN_W, TERRAIN_D, 180, 360);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const uniforms = useMemo(
    () => ({
      uAccent: { value: new THREE.Color() },
      uBase: { value: new THREE.Color(colors.base) },
      uFogFar: { value: 120 },
    }),
    [],
  );
  uniforms.uAccent.value.copy(accent);
  return (
    <mesh geometry={geometry} position={[0, 0, -10]}>
      <shaderMaterial vertexShader={terrainVert} fragmentShader={terrainFrag} uniforms={uniforms} />
    </mesh>
  );
};

/**
 * Route: a straight line Chicago → NJ that glides over the terrain.
 * Heights use an upper envelope (max over a window) then a moving average, so
 * the beam clears every ridge without kinks or hooks.
 */
const useRoute = () =>
  useMemo(() => {
    const n = 240;
    const zs = Array.from({ length: n + 1 }, (_, i) => Z_START + ((Z_END - Z_START) * i) / n);
    const raw = zs.map((z) => heightAt(0, z + 10));
    const env = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 6), i + 7)));
    const k = 14;
    const smooth = env.map((_, i) => {
      const w = env.slice(Math.max(0, i - k), i + k + 1);
      return w.reduce((a, b) => a + b, 0) / w.length;
    });
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i += 8) pts.push(new THREE.Vector3(0, smooth[i] + 0.45, zs[i]));
    return new THREE.CatmullRomCurve3(pts, false, "centripetal");
  }, []);

const Beam: React.FC<{ curve: THREE.CatmullRomCurve3; progress: number; accent: THREE.Color }> = ({
  curve,
  progress,
  accent,
}) => {
  const segments = 600;
  const core = useMemo(() => new THREE.TubeGeometry(curve, segments, 0.09, 8, false), [curve]);
  const halo = useMemo(() => new THREE.TubeGeometry(curve, segments, 0.28, 12, false), [curve]);
  // TubeGeometry indices are ordered along the path → drawRange reveals the beam.
  core.setDrawRange(0, Math.floor(segments * progress) * 8 * 6);
  halo.setDrawRange(0, Math.floor(segments * progress) * 12 * 6);

  const coreColor = accent.clone().multiplyScalar(6); // >1 so bloom picks it up
  const head = curve.getPointAt(Math.min(Math.max(progress, 0.0001), 1));

  return (
    <group>
      <mesh geometry={core}>
        <meshBasicMaterial color={coreColor} toneMapped={false} />
      </mesh>
      <mesh geometry={halo}>
        <meshBasicMaterial color={accent} transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {progress > 0 && progress < 1 ? (
        <mesh position={head}>
          <sphereGeometry args={[0.35, 24, 24]} />
          <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(8)} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};

const dotTexture = (() => {
  const s = 32;
  const data = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - s / 2 + 0.5, y - s / 2 + 0.5) / (s / 2);
      const a = Math.max(0, 1 - d) ** 2;
      const i = (y * s + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    }
  const tex = new THREE.DataTexture(data, s, s);
  tex.needsUpdate = true;
  return tex;
})();

const Particles: React.FC<{ frame: number; accent: THREE.Color }> = ({ frame, accent }) => {
  const count = 1400;
  const { base, vel } = useMemo(() => {
    const rand = mulberry32(42);
    const b = new Float32Array(count * 3);
    const v = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      b[i * 3] = (rand() - 0.5) * 60;
      b[i * 3 + 1] = rand() * 14 + 0.5;
      b[i * 3 + 2] = Z_START - rand() * 150;
      v[i * 3] = (rand() - 0.5) * 0.01;
      v[i * 3 + 1] = rand() * 0.012;
      v[i * 3 + 2] = (rand() - 0.5) * 0.01;
    }
    return { base: b, vel: v };
  }, []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, []);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < count * 3; i++) {
    let p = base[i] + vel[i] * frame;
    if (i % 3 === 1) p = 0.5 + ((p - 0.5) % 14);
    (pos.array as Float32Array)[i] = p;
  }
  pos.needsUpdate = true;
  return (
    <points geometry={geometry}>
      <pointsMaterial map={dotTexture} alphaTest={0.01} color={accent.clone().multiplyScalar(1.6)} size={0.16} sizeAttenuation transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
};

/** Camera driven only by the Remotion frame (no useFrame / clocks). */
const CameraRig: React.FC<{ frame: number; durationInFrames: number }> = ({ frame, durationInFrames }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const t = interpolate(frame, [0, durationInFrames - 1], [0, 1], { easing: Easing.inOut(Easing.cubic) });
    camera.position.set(interpolate(t, [0, 1], [-1.2, 0.8]), interpolate(t, [0, 1], [4.5, 8.5]), interpolate(t, [0, 1], [84, 70]));
    camera.lookAt(0, 0, interpolate(t, [0, 1], [30, 14]));
    camera.fov = 52;
    camera.updateProjectionMatrix();
  }, [camera, frame, durationInFrames]);
  return null;
};

export const SignalScene: React.FC<{ accent: string; heat: number }> = ({ accent }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const curve = useRoute();
  const accentColor = useMemo(() => new THREE.Color(), []);
  accentColor.set(accent);

  const progress = interpolate(frame, [6, 54], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });

  return (
    <ThreeCanvas width={width} height={height} gl={{ antialias: true }} camera={{ fov: 52, near: 0.1, far: 400 }}>
      <color attach="background" args={[colors.base]} />
      <CameraRig frame={frame} durationInFrames={durationInFrames} />
      <Terrain accent={accentColor} />
      <Beam curve={curve} progress={progress} accent={accentColor} />
      <Particles frame={frame} accent={accentColor} />
      <PostFX intensity={1.1} threshold={0.9} smoothing={0.15} radius={0.75} />
    </ThreeCanvas>
  );
};
