import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { mulberry32 } from "../fx/rng";

/** The drift a beat gets at a local frame: a slow zoom, pan and roll that starts at identity. */
export const driftAt = (seed: number, frame: number, fps: number) => {
  const r = mulberry32(seed * 7919 + 17);
  const t = frame / fps;
  const zoom = 0.012 + r() * 0.012; // per second (always in, so the frame edge never shows)
  const dx = (r() * 2 - 1) * 9; // px per second
  const dy = (r() * 2 - 1) * 7;
  const roll = (r() * 2 - 1) * 0.2; // degrees per second
  return { scale: 1 + zoom * t, x: dx * t, y: dy * t, rotate: roll * t };
};

/**
 * Constant micro-motion for a held shot (fast-paced episodes): a deterministic, seeded slow
 * zoom + pan + roll from the beat's first frame. Frame 0 of the beat is untouched (identity),
 * so an instant first frame stays crisp. Wraps the beat's scene.
 */
export const Drift: React.FC<{ seed: number; children: React.ReactNode }> = ({ seed, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const d = driftAt(seed, frame, fps);
  return (
    <AbsoluteFill style={{ transform: `translate(${d.x.toFixed(2)}px, ${d.y.toFixed(2)}px) rotate(${d.rotate.toFixed(3)}deg) scale(${d.scale.toFixed(4)})` }}>
      {children}
    </AbsoluteFill>
  );
};
