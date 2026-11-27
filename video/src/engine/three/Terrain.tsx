import { useMemo } from "react";
import * as THREE from "three";
import { colors } from "../theme/tokens";
import { heightAt, TERRAIN } from "./heightfield";

const vert = /* glsl */ `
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

const frag = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uBase;
  uniform float uFogFar;
  uniform float uGlow;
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
    col += uAccent * (minor + major) * (0.12 + 0.25 * h) * uGlow;
    float fog = smoothstep(uFogFar * 0.25, uFogFar, vDepth);
    gl_FragColor = vec4(mix(col, uBase, fog), 1.0);
  }
`;

/** Dark wireframe-grid terrain shared by every map-style scene. */
export const Terrain: React.FC<{ accent: string; glow?: number; fogFar?: number }> = ({ accent, glow = 1, fogFar = 120 }) => {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(TERRAIN.width, TERRAIN.depth, TERRAIN.segX, TERRAIN.segZ);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, TERRAIN.centerZ);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const uniforms = useMemo(
    () => ({
      uAccent: { value: new THREE.Color() },
      uBase: { value: new THREE.Color(colors.base) },
      uFogFar: { value: fogFar },
      uGlow: { value: glow },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  uniforms.uAccent.value.set(accent);
  uniforms.uFogFar.value = fogFar;
  uniforms.uGlow.value = glow;
  return (
    <mesh geometry={geometry}>
      <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} />
    </mesh>
  );
};
