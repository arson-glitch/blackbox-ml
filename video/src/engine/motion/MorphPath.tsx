import { lerpShape, resample, toPath, type Shape } from "./shapes";

/**
 * One outline morphing into another (a match cut): both shapes resampled to `points`, blended
 * by `t` (0 = from, 1 = to). Optional draw-on via stroke-dash (`draw` 0..1 of the length).
 */
export const MorphPath: React.FC<{ from: Shape; to: Shape; t: number; color: string; width?: number; points?: number; glow?: number; draw?: number; opacity?: number }> = ({
  from,
  to,
  t,
  color,
  width = 6,
  points = 160,
  glow = 12,
  draw = 1,
  opacity = 1,
}) => {
  const s = lerpShape(resample(from, points), resample(to, points), Math.max(0, Math.min(1, t)));
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible", opacity, filter: `drop-shadow(0 0 ${glow}px ${color})` }}>
      <path d={toPath(s)} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={draw < 1 ? `${draw} 1` : undefined} />
    </svg>
  );
};
