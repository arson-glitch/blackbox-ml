import { AbsoluteFill, interpolate, Easing } from "remotion";
import type { BeatEnter } from "@blackbox/schema";

export type WhipDir = "left" | "right" | "up" | "down";

/** Frames a whip-pan lasts (the outgoing and incoming beats overlap for this long). */
export const WHIP_FRAMES = 7;

export const whipDir = (enter: BeatEnter | undefined): WhipDir | null =>
  enter?.startsWith("whip-") ? (enter.slice(5) as WhipDir) : null;

/** Unit vector the picture travels in: "whip-left" moves the frame's content to the left. */
const VEC: Record<WhipDir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** 0 → 1 over the whip with a fast middle (peak velocity mid-whip, at rest at both ends). */
const ease = (f: number) => interpolate(f, [0, WHIP_FRAMES], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.7, 0, 0.3, 1) });

/** Offset (px) of a whipping layer at whip-local frame f. `phase` in = arriving, out = leaving. */
export const whipOffset = (dir: WhipDir, f: number, phase: "in" | "out", w = 1080, h = 1920) => {
  const [vx, vy] = VEC[dir];
  const span = vx ? w : h;
  const p = ease(f);
  const d = phase === "in" ? -(1 - p) * span : p * span; // arriving from the opposite side
  return { x: vx * d, y: vy * d };
};

/** Pixels per frame at f (centred difference), for the blur. */
export const whipVelocity = (dir: WhipDir, f: number) => {
  const a = whipOffset(dir, f - 0.5, "out");
  const b = whipOffset(dir, f + 0.5, "out");
  return Math.hypot(b.x - a.x, b.y - a.y);
};

/**
 * Transform + directional motion blur for a whipping layer. The blur is a one-axis Gaussian
 * (SVG feGaussianBlur along the travel direction) whose radius scales with the velocity, so
 * it is zero at rest and peaks at the fastest frame. A faint trailing copy sells the streak.
 */
export const WhipLayer: React.FC<{ id: string; dir: WhipDir; f: number; phase: "in" | "out"; children: React.ReactNode }> = ({ id, dir, f, phase, children }) => {
  const { x, y } = whipOffset(dir, f, phase);
  const v = whipVelocity(dir, f);
  const sigma = Math.min(60, v * 0.16);
  const horizontal = dir === "left" || dir === "right";
  const fid = `whipblur-${id}`;
  const [vx, vy] = VEC[dir];
  const blurOn = sigma > 0.5;
  return (
    <AbsoluteFill>
      {blurOn ? (
        <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
          <defs>
            <filter id={fid} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={horizontal ? `${sigma.toFixed(1)} 0` : `0 ${sigma.toFixed(1)}`} edgeMode="duplicate" />
            </filter>
          </defs>
        </svg>
      ) : null}
      {blurOn ? (
        <AbsoluteFill style={{ transform: `translate(${(x - vx * v * 0.5).toFixed(1)}px, ${(y - vy * v * 0.5).toFixed(1)}px)`, opacity: 0.35, filter: `url(#${fid})` }}>
          {children}
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, filter: blurOn ? `url(#${fid})` : undefined }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
