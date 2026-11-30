import { useCurrentFrame } from "remotion";

export type DashSegment = {
  /** SVG path data, frame pixels. */
  d: string;
  /** Dash travel speed along the path, px per frame (big = frantic). */
  speed: number;
  /** Dash and gap lengths, px. */
  dash?: number;
  gap?: number;
  width?: number;
  /** Pulse mode: one short dash launched every `every` frames (a 1-per-second tick at 30 fps = 30). */
  every?: number;
  length?: number;
  /** Fade in this segment from this local frame. */
  from?: number;
  opacity?: number;
};

/**
 * Speed lines along a circuit path: each segment's dashes run at their own speed via
 * stroke-dashoffset, so the lines can be frantic near a crystal and step down to a slow
 * one-pulse-per-second tick. Glow is a drop-shadow in the accent colour only.
 */
export const DashFlow: React.FC<{ segments: DashSegment[]; color: string; glow?: number; width?: number; height?: number }> = ({ segments, color, glow = 12, width = 1080, height = 1920 }) => {
  const frame = useCurrentFrame();
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, overflow: "visible", filter: `drop-shadow(0 0 ${glow}px ${color}) drop-shadow(0 0 ${glow / 3}px ${color})` }}>
      {segments.map((s, k) => {
        const on = s.from === undefined ? 1 : Math.max(0, Math.min(1, (frame - s.from) / 6));
        if (s.every && s.length) {
          // One dash per `every` frames, travelling the whole path at `speed`.
          const travel = s.length / Math.max(0.001, s.speed);
          const dash = s.dash ?? 26;
          const live = Math.floor(frame / s.every);
          const pulses = [];
          for (let i = live; i >= 0 && (frame - i * s.every) < travel + 2; i--) {
            const head = (frame - i * s.every) * s.speed;
            pulses.push(
              <path key={i} d={s.d} fill="none" stroke={color} strokeWidth={(s.width ?? 6) + 2} strokeLinecap="round" strokeDasharray={`${dash} ${s.length + dash}`} strokeDashoffset={-(head - dash)} opacity={on * (s.opacity ?? 1)} />,
            );
          }
          return <g key={k}>{pulses}</g>;
        }
        const dash = s.dash ?? 18;
        const gap = s.gap ?? 22;
        return (
          <path
            key={k}
            d={s.d}
            fill="none"
            stroke={color}
            strokeWidth={s.width ?? 5}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={-frame * s.speed}
            opacity={on * (s.opacity ?? 1)}
          />
        );
      })}
    </svg>
  );
};
