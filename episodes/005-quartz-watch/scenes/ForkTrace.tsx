import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, fork, gutterPx, MediaBackdrop, mono, px, resample, toPath, WIDTH, zones, type Pt, type SceneProps } from "@engine";
import { toFrame, type Shot } from "./shots";

/**
 * b05: Chribbe76's photo of an opened crystal can (public domain; top panel only), placed
 * over a blurred copy of itself. The fork's outline traces on with glow along the tines; the
 * traced tines wiggle (illustrative); the TUNING FORK tag pops on the emphasis.
 */
const SHOT: Shot = { place: [0.47, 0.9], focus: [0.43, 0.25] };
/** Tine tips (between the two tines) and the fork's base where it meets the can, in the top panel. */
const TIP: Pt = [0.18, 0.17];
const BASE: Pt = [0.62, 0.315];

const ForkTrace: React.FC<SceneProps<{ media: string }>> = (ctx) => {
  const { props, media, accent, emphasisFrame, durationInFrames } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = media[props.media] as ResolvedImage | null | undefined;
  const zoom = interpolate(frame, [0, durationInFrames], [1.0, 1.1]);
  const a = m ? toFrame(m, SHOT, zoom, TIP[0], TIP[1]) : { x: 200, y: 700, scale: 1 };
  const b = m ? toFrame(m, SHOT, zoom, BASE[0], BASE[1]) : { x: 800, y: 900, scale: 1 };
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ang = (Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI + 90; // fork() points its tines up; turn them toward the tips
  const width = len * 0.2;
  // Built around the origin (tines up), then rotated onto the photo's fork.
  const outline = resample(fork(0, -len, len * 1.25, width), 180);
  const draw = interpolate(frame, [2, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const wiggle = 2.4 * Math.sin(frame * 1.9) * interpolate(frame, [16, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Tines splay slightly (illustrative): points above the crotch move sideways with the wiggle.
  const pts = outline.pts.map(([x, y]) => [x + (y < -len * 0.3 ? Math.sign(x) * wiggle * (-y / len) * 6 : 0), y] as Pt);
  const tag = spring({ frame: frame - emphasisFrame + 2, fps, config: { damping: 13, stiffness: 190 } });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <MediaBackdrop {...ctx} props={{ media: props.media, place: SHOT.place, focus: SHOT.focus, zoom: [zoom, zoom], grade: 0.3, fill: true }} />
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <g transform={`translate(${b.x} ${b.y}) rotate(${ang})`} style={{ filter: `drop-shadow(0 0 12px ${accent}) drop-shadow(0 0 4px ${accent})` }}>
          <path d={toPath({ pts, closed: true })} fill="none" stroke={accent} strokeWidth={5} strokeLinejoin="round" pathLength={1} strokeDasharray={`${draw} 1`} />
        </g>
      </svg>
      <div
        style={{
          position: "absolute",
          left: gutterPx,
          top: px(zones.stat[0]) + 30,
          padding: "12px 22px",
          background: `${colors.base}e6`,
          border: `3px solid ${accent}`,
          font: `800 58px ${mono}`,
          letterSpacing: "0.14em",
          color: accent,
          textShadow: `0 0 18px ${accent}88`,
          opacity: tag,
          transform: `scale(${0.8 + 0.2 * tag})`,
          transformOrigin: "0 50%",
        }}
      >
        TUNING FORK
      </div>
      <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 140, font: `500 22px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted, opacity: tag }}>
        OPENED CRYSTAL CAN · TINE MOTION ILLUSTRATIVE
      </div>
    </AbsoluteFill>
  );
};

export default ForkTrace;
