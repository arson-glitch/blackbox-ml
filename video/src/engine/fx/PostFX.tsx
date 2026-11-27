import { useFrame, useThree } from "@react-three/fiber";
import { BloomEffect, EffectComposer, EffectPass, RenderPass, KernelSize } from "postprocessing";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

export type BloomSettings = {
  intensity?: number;
  threshold?: number;
  smoothing?: number;
  radius?: number;
};

/**
 * Bloom built directly on `postprocessing`. The composer is created
 * synchronously during render, so it is ready before Remotion's ThreeCanvas
 * calls advance() for the frame. Rendering happens in a priority-1 frame
 * callback (this replaces R3F's default render); nothing here depends on
 * clock time, so output is deterministic per frame.
 */
export const PostFX: React.FC<BloomSettings> = ({ intensity = 1.1, threshold = 0.9, smoothing = 0.15, radius = 0.75 }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  const { composer, bloom } = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    const b = new BloomEffect({
      mipmapBlur: true,
      intensity,
      luminanceThreshold: threshold,
      luminanceSmoothing: smoothing,
      radius,
      kernelSize: KernelSize.LARGE,
    });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new EffectPass(camera, b));
    return { composer: c, bloom: b };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  bloom.intensity = intensity;
  bloom.luminanceMaterial.threshold = threshold;
  bloom.luminanceMaterial.smoothing = smoothing;

  useLayoutEffect(() => {
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);

  useLayoutEffect(() => () => composer.dispose(), [composer]);

  useFrame(() => {
    composer.render();
  }, 1);

  return null;
};
