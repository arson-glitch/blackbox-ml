import { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, hot, mono, mulberry32, Particles, pick, Stage3D, type SceneProps } from "@engine";

const N_GLASS = 1.47; // group index of fibre — from fact glass_slower
const Z0 = 4;
const Z1 = -44;
const LANE_X = 1.1;
const CAM = { pos: new THREE.Vector3(0, 5.5, 19), look: new THREE.Vector3(0, -1.2, -10), fov: 40 };

/** Glass tube shader: transparent body, bright fresnel rim. */
const rimVert = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const rimFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity;
  varying vec3 vN; varying vec3 vV;
  void main() {
    float f = pow(1.0 - abs(dot(vN, vV)), 2.5);
    gl_FragColor = vec4(uColor * (0.25 + 2.2 * f), (0.06 + 0.7 * f) * uOpacity);
  }
`;

const GlassTube: React.FC<{ color: string; opacity: number; radius: number }> = ({ color, opacity, radius }) => {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color() }, uOpacity: { value: 1 } }), []);
  uniforms.uColor.value.set(color);
  uniforms.uOpacity.value = opacity;
  const len = Z0 - Z1;
  return (
    <mesh position={[LANE_X, 0, (Z0 + Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius, radius, len, 48, 1, true]} />
      <shaderMaterial vertexShader={rimVert} fragmentShader={rimFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** Photon: hot core plus a fading trail of smaller spheres behind it. */
const Photon: React.FC<{ x: number; z: number; color: string; visible: boolean; flicker?: number }> = ({ x, z, color, visible, flicker = 1 }) => {
  if (!visible) return null;
  return (
    <group>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[x, 0, z + i * 0.45]} scale={0.34 * (1 - i / 11)}>
          <sphereGeometry args={[1, 20, 20]} />
          <meshBasicMaterial color={hot(i === 0 ? "#ffffff" : color, (i === 0 ? 9 : 4 * (1 - i / 10)) * flicker)} toneMapped={false} transparent opacity={1 - i / 10} />
        </mesh>
      ))}
    </group>
  );
};

/** Projects a world point to screen pixels with the scene camera (for 2D labels). */
const useProject = () => {
  const { width, height } = useVideoConfig();
  return useMemo(() => {
    const cam = new THREE.PerspectiveCamera(CAM.fov, width / height, 0.1, 400);
    cam.position.copy(CAM.pos);
    cam.lookAt(CAM.look);
    cam.updateMatrixWorld();
    return (p: THREE.Vector3) => {
      const v = p.clone().project(cam);
      return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
    };
  }, [width, height]);
};

/**
 * Episode 001: light in glass vs air.
 *   phase "intro": the glass tube materialises; a photon inside flickers (the problem).
 *   phase "race":  two photons race; the one in glass moves 1/1.47 as fast.
 */
const GlassVsAir: React.FC<SceneProps> = ({ props, accent, durationInFrames, speechFrame }) => {
  const frame = useCurrentFrame();
  const phase = pick(props.phase, ["intro", "race"] as const, "race");
  const project = useProject();

  const tube = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  let airZ = Z0;
  let glassZ = Z0;
  let flicker = 1;
  let airVisible = phase === "race";

  if (phase === "race") {
    const start = Math.max(6, speechFrame);
    const airFrames = Math.max(20, (durationInFrames - start) * 0.55);
    const zAt = (f: number) => interpolate(f, [0, 1], [Z0, Z1], { extrapolateRight: "clamp" });
    airZ = zAt(Math.max(0, frame - start) / airFrames);
    glassZ = zAt(Math.max(0, frame - start) / (airFrames * N_GLASS));
  } else {
    glassZ = interpolate(frame, [4, durationInFrames], [Z0, Z0 - 22], { extrapolateLeft: "clamp", easing: Easing.out(Easing.quad) });
    const rand = mulberry32(77 + frame);
    flicker = frame > 10 ? 0.35 + rand() * 0.9 : 1;
    airVisible = false;
  }

  const label = (x: number, text: string, sub: string, color: string, opacity: number) => {
    const p = project(new THREE.Vector3(x * 2.4, 0.9, Z0 - 6));
    return (
      <div style={{ position: "absolute", left: p.x - 150, top: p.y - 90, width: 300, textAlign: "center", opacity }}>
        <div style={{ font: `500 26px ${mono}`, letterSpacing: "0.22em", color }}>{text}</div>
        <div style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em", color: colors.textMuted, marginTop: 6 }}>{sub}</div>
      </div>
    );
  };

  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={CAM.pos.toArray() as [number, number, number]} lookAt={CAM.look.toArray() as [number, number, number]} fov={CAM.fov} />
        <GlassTube color={accent} opacity={tube} radius={0.5 * (0.6 + 0.4 * tube)} />
        {/* glass core */}
        <mesh position={[LANE_X, 0, (Z0 + Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, Z0 - Z1, 8, 1, true]} />
          <meshBasicMaterial color={hot(accent, 1.2)} transparent opacity={0.5 * tube} toneMapped={false} />
        </mesh>
        {airVisible ? (
          <mesh position={[-LANE_X, -0.5, (Z0 + Z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, Z0 - Z1, 6, 1, true]} />
            <meshBasicMaterial color={colors.textMuted} transparent opacity={0.6} />
          </mesh>
        ) : null}
        <Photon x={LANE_X} z={glassZ} color={accent} visible flicker={flicker} />
        <Photon x={-LANE_X} z={airZ} color="#bfefff" visible={airVisible} />
        <Particles frame={frame} color={accent} count={700} bounds={[24, -4, 6, 12, 60]} size={0.08} />
      </Stage3D>
      {label(LANE_X, "GLASS", `n ≈ ${N_GLASS}`, accent, tube)}
      {airVisible ? label(-LANE_X, "AIR", "n ≈ 1.00", colors.textActive, 1) : null}
    </AbsoluteFill>
  );
};

export default GlassVsAir;
