import { useMemo } from "react";
import * as THREE from "three";
import { hot } from "./color";

export type GlowPathProps = {
  curve: THREE.Curve<THREE.Vector3>;
  /** 0..1 how much of the path is drawn. */
  progress: number;
  color: string;
  radius?: number;
  /** Multiplier above 1 drives bloom. */
  intensity?: number;
  halo?: boolean;
  /** Bright head at the leading edge while drawing. */
  head?: boolean;
  opacity?: number;
};

/** A glowing tube revealed along its length (TubeGeometry indices run along the path). */
export const GlowPath: React.FC<GlowPathProps> = ({
  curve,
  progress,
  color,
  radius = 0.09,
  intensity = 6,
  halo = true,
  head = true,
  opacity = 1,
}) => {
  const segments = 600;
  const core = useMemo(() => new THREE.TubeGeometry(curve, segments, radius, 8, false), [curve, radius]);
  const haloGeo = useMemo(() => new THREE.TubeGeometry(curve, segments, radius * 3.1, 12, false), [curve, radius]);
  const p = Math.min(Math.max(progress, 0), 1);
  core.setDrawRange(0, Math.floor(segments * p) * 8 * 6);
  haloGeo.setDrawRange(0, Math.floor(segments * p) * 12 * 6);
  const headPos = curve.getPointAt(Math.max(p, 0.0001));

  return (
    <group>
      <mesh geometry={core}>
        <meshBasicMaterial color={hot(color, intensity)} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
      </mesh>
      {halo ? (
        <mesh geometry={haloGeo}>
          <meshBasicMaterial color={color} transparent opacity={0.07 * opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ) : null}
      {head && p > 0 && p < 1 ? (
        <mesh position={headPos}>
          <sphereGeometry args={[radius * 4, 24, 24]} />
          <meshBasicMaterial color={hot("#ffffff", 8)} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};
