import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import { useLayoutEffect } from "react";
import * as THREE from "three";
import { useVideoConfig } from "remotion";
import { PostFX, type BloomSettings } from "../fx/PostFX";
import { colors } from "../theme/tokens";

type Vec3 = [number, number, number];

/** Sets the camera from props each frame (no useFrame, no clocks). */
export const CameraRig: React.FC<{ position: Vec3; lookAt: Vec3; fov?: number }> = ({ position, lookAt, fov = 52 }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    camera.position.set(...position);
    camera.lookAt(...lookAt);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }, [camera, fov, ...position, ...lookAt]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/** Full-frame 3D canvas with the engine's background and bloom pass. */
export const Stage3D: React.FC<{ children: React.ReactNode; bloom?: BloomSettings; fog?: [number, number] }> = ({
  children,
  bloom,
  fog,
}) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} gl={{ antialias: true }} camera={{ fov: 52, near: 0.1, far: 400 }}>
      <color attach="background" args={[colors.base]} />
      {fog ? <fog attach="fog" args={[colors.base, fog[0], fog[1]]} /> : null}
      {children}
      <PostFX intensity={1.1} threshold={0.9} smoothing={0.15} radius={0.75} {...bloom} />
    </ThreeCanvas>
  );
};
