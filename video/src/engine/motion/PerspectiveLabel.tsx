import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono } from "../theme/fonts";
import { colors } from "../theme/tokens";

/**
 * A 2.5D tag that sits on a photo: anchored at a frame point, tilted in CSS perspective
 * (rotateX/rotateY) and slowly re-tilting with time, so it reads as lying on the subject while
 * the shot drifts. Put it inside the same Drift as the photo so it tracks the picture.
 */
export const PerspectiveLabel: React.FC<{
  x: number;
  y: number;
  text: string;
  accent: string;
  /** Local frame it pops on (spring). */
  at?: number;
  /** Base tilt (degrees). */
  rx?: number;
  ry?: number;
  /** Tilt drift per second (degrees). */
  sway?: number;
  size?: number;
  /** Leader dot at the anchor. */
  dot?: boolean;
  instant?: boolean;
}> = ({ x, y, text, accent, at = 0, rx = 18, ry = -24, sway = 3, size = 34, dot = true, instant = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const on = instant ? 1 : spring({ frame: frame - at, fps, config: { damping: 14, stiffness: 170 } });
  const t = frame / fps;
  const tiltX = rx + Math.sin(t * 0.9) * sway;
  const tiltY = ry + Math.cos(t * 0.7) * sway;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: 0, height: 0, perspective: 900, opacity: on }}>
      {dot ? <div style={{ position: "absolute", left: -9, top: -9, width: 18, height: 18, borderRadius: 9, border: `3px solid ${accent}`, boxShadow: `0 0 14px ${accent}` }} /> : null}
      <div
        style={{
          position: "absolute",
          left: 18,
          top: -26,
          transformOrigin: "0% 50%",
          transform: `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateZ(${((1 - on) * -120).toFixed(1)}px)`,
          padding: "8px 14px",
          background: `${colors.base}d9`,
          border: `2px solid ${accent}`,
          font: `500 ${size}px ${mono}`,
          letterSpacing: "0.12em",
          color: colors.textActive,
          whiteSpace: "nowrap",
          boxShadow: `0 0 18px ${accent}66`,
        }}
      >
        {text}
      </div>
    </div>
  );
};
