import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, px, safeCenterX, type SceneProps } from "@engine";
import { GROUND, tankPath, TANK_W, WHEELS } from "./tank";

/** One rubber dummy. `fill` 0..1 (with spring overshoot), drawn as a glowing outline. */
const Dummy: React.FC<{ x: number; y: number; scale: number; fill: number; accent: string; seed: number; solid?: boolean; opacity?: number }> = ({ x, y, scale, fill, accent, seed, solid, opacity = 1 }) => {
  const d = tankPath(fill, seed);
  const wheels = Math.max(0, Math.min(1, (fill - 0.75) / 0.25));
  return (
    <g transform={`translate(${x - (TANK_W * scale) / 2} ${y - GROUND * scale}) scale(${scale})`} opacity={opacity}>
      <path d={d} fill={solid ? "#1B2030" : `${accent}14`} stroke={solid ? "#ffffff" : accent} strokeWidth={4 / Math.max(scale, 0.4)} strokeLinejoin="round" style={{ filter: solid ? undefined : `drop-shadow(0 0 10px ${accent})` }} />
      {!solid && fill > 0.4 ? <path d={d} fill="none" stroke="#fff" strokeOpacity={0.35 * Math.min(1, fill)} strokeWidth={1.5 / Math.max(scale, 0.4)} transform="translate(0 6)" /> : null}
      {WHEELS.map((wx) => (
        <circle key={wx} cx={wx} cy={GROUND - 22} r={20 * wheels} fill="none" stroke={solid ? "#ffffff" : accent} strokeOpacity={0.8} strokeWidth={3 / Math.max(scale, 0.4)} />
      ))}
    </g>
  );
};

/** b08: full dummy, then it sighs flat on the last words. Hard cut follows. */
const Deflate: React.FC<SceneProps> = ({ accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = durationInFrames - 4;
  const fill = interpolate(frame, [end - 1.3 * fps, end], [1, 0.02], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.55, 0, 0.75, 0.4) });
  const push = interpolate(frame, [0, durationInFrames], [1.0, 1.08]);
  const y = px(0.5);
  return (
    <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: `50% ${(y / 1920) * 100}%` }}>
      <Dummy x={safeCenterX} y={y} scale={1.25} fill={fill} accent={accent} seed={frame * 0.6} />
      <ellipse cx={safeCenterX} cy={y + 8} rx={TANK_W * 0.6 * (0.7 + 0.3 * fill)} ry={14} fill={accent} opacity={0.12} style={{ filter: "blur(10px)" }} />
    </svg>
  );
};

/** Rubber M4 dummy, 2D (b08's deflate). The 3D model in tank3d.ts shares this profile. */
const InflatingTank: React.FC<SceneProps> = (p) => (
  <AbsoluteFill style={{ backgroundColor: colors.base }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 30% at 50% 48%, ${p.accent}14, transparent 70%)` }} />
    <Deflate {...p} />
  </AbsoluteFill>
);

export default InflatingTank;
