import { useMemo } from "react";
import * as THREE from "three";
import { mulberry32 } from "../fx/rng";

const dotTexture = (() => {
  const s = 32;
  const data = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - s / 2 + 0.5, y - s / 2 + 0.5) / (s / 2);
      const i = (y * s + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(Math.max(0, 1 - d) ** 2 * 255);
    }
  const tex = new THREE.DataTexture(data, s, s);
  tex.needsUpdate = true;
  return tex;
})();

export type ParticlesProps = {
  frame: number;
  color: string;
  count?: number;
  seed?: number;
  /** Box: [xSpan, yMin, yMax, zMax, zSpan]. */
  bounds?: [number, number, number, number, number];
  size?: number;
  brightness?: number;
};

/** Seeded drifting dust; position is a pure function of the frame. */
export const Particles: React.FC<ParticlesProps> = ({
  frame,
  color,
  count = 1400,
  seed = 42,
  bounds = [60, 0.5, 14.5, 70, 150],
  size = 0.16,
  brightness = 1.6,
}) => {
  const [xSpan, yMin, yMax, zMax, zSpan] = bounds;
  const { base, vel } = useMemo(() => {
    const rand = mulberry32(seed);
    const b = new Float32Array(count * 3);
    const v = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      b[i * 3] = (rand() - 0.5) * xSpan;
      b[i * 3 + 1] = yMin + rand() * (yMax - yMin);
      b[i * 3 + 2] = zMax - rand() * zSpan;
      v[i * 3] = (rand() - 0.5) * 0.01;
      v[i * 3 + 1] = rand() * 0.012;
      v[i * 3 + 2] = (rand() - 0.5) * 0.01;
    }
    return { base: b, vel: v };
  }, [count, seed, xSpan, yMin, yMax, zMax, zSpan]);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const h = yMax - yMin;
  for (let i = 0; i < count * 3; i++) {
    let p = base[i] + vel[i] * frame;
    if (i % 3 === 1) p = yMin + ((((p - yMin) % h) + h) % h);
    arr[i] = p;
  }
  pos.needsUpdate = true;
  return (
    <points geometry={geometry}>
      <pointsMaterial
        map={dotTexture}
        alphaTest={0.01}
        color={new THREE.Color(color).multiplyScalar(brightness)}
        size={size}
        sizeAttenuation
        transparent
        opacity={0.7}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
};
