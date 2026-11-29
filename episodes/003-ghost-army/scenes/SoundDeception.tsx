import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, gutterPx, mono, platformUi, px, WIDTH, type SceneProps } from "@engine";

// Half-track with a loudspeaker on the bed, side view, in a 520 × 220 box (ground y = 210).
const HALFTRACK = "M20 170 L40 120 L130 112 L150 70 L230 70 L250 112 L500 112 L505 170 Z";
const TRACK = "M250 168 Q240 210 280 210 L470 210 Q505 210 495 168 Z";
const SPEAKER = "M330 112 L330 72 L360 72 L420 40 L420 112 Z";

/**
 * b03: fake radio + recorded engines. Sound rings pulse from a speaker half-track,
 * radio arcs from a mast, and a June 1944 → March 1945 timeline ticks once per deception.
 */
const SoundDeception: React.FC<SceneProps> = ({ accent, facts, durationInFrames, speechFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const n = facts.ga_deceptions?.value ?? 0;
  const [from, to] = (facts.ga_period?.spoken ?? ["", ""]).map((s) => s.toUpperCase());
  const on = spring({ frame: frame - 2, fps, config: { damping: 16, stiffness: 140 } });

  const tx = 420;
  const ty = px(0.4);
  const scale = 1.05;
  const sx = tx + 420 * scale; // speaker mouth
  const sy = ty + 70 * scale;

  // Timeline sweeps in the second half (as "Between June 1944 and March 1945" is spoken).
  const x0 = gutterPx + 30;
  const x1 = WIDTH - platformUi.rightRailPx - 30;
  const ly = px(0.535);
  const sweep = interpolate(frame, [Math.max(speechFrame, durationInFrames * 0.38), durationInFrames * 0.86], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ opacity: 0.25, backgroundImage: `linear-gradient(${accent}22 1px, transparent 1px), linear-gradient(90deg, ${accent}22 1px, transparent 1px)`, backgroundSize: "54px 54px", maskImage: "radial-gradient(ellipse 70% 40% at 50% 42%, black 0%, transparent 100%)" }} />
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        {/* sound rings from the speaker */}
        {Array.from({ length: 6 }, (_, k) => {
          const t = ((frame / 34 + k / 6) % 1 + 1) % 1;
          const r = 30 + t * 520;
          return <path key={k} d={`M${sx - r * 0.35} ${sy - r} A ${r} ${r} 0 0 1 ${sx - r * 0.35} ${sy + r}`} fill="none" stroke={accent} strokeWidth={3} opacity={(1 - t) * 0.8 * on} transform={`translate(${-r * 0.65} 0)`} />;
        })}
        {/* radio mast + arcs */}
        <line x1={tx + 90 * scale} y1={ty + 70 * scale} x2={tx + 90 * scale} y2={ty - 70} stroke={colors.textMuted} strokeWidth={3} opacity={on} />
        {Array.from({ length: 3 }, (_, k) => {
          const t = ((frame / 22 + k / 3) % 1 + 1) % 1;
          const r = 20 + t * 90;
          const cx = tx + 90 * scale;
          const cy = ty - 70;
          return <path key={k} d={`M${cx - r} ${cy - r * 0.2} A ${r} ${r} 0 0 1 ${cx + r} ${cy - r * 0.2}`} fill="none" stroke={colors.textActive} strokeWidth={2.5} opacity={(1 - t) * 0.7 * on} />;
        })}
        <g transform={`translate(${tx} ${ty}) scale(${scale}) translate(-260 0)`} opacity={on}>
          <path d={HALFTRACK} fill="#10131B" stroke={accent} strokeWidth={3.5} strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
          <path d={TRACK} fill="#0B0D13" stroke={accent} strokeWidth={3} />
          <circle cx={95} cy={180} r={28} fill="#0B0D13" stroke={accent} strokeWidth={3} />
          <path d={SPEAKER} fill={`${accent}22`} stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
        </g>

        {/* timeline */}
        <line x1={x0} y1={ly} x2={x1} y2={ly} stroke={`${colors.textMuted}66`} strokeWidth={3} />
        <line x1={x0} y1={ly} x2={x0 + (x1 - x0) * sweep} y2={ly} stroke={accent} strokeWidth={5} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
        {Array.from({ length: n }, (_, i) => {
          const at = (i + 0.5) / n;
          const lit = sweep >= at;
          const pop = lit ? spring({ frame: frame - (durationInFrames * 0.38 + at * durationInFrames * 0.48), fps, config: { damping: 12, stiffness: 200 } }) : 0;
          const x = x0 + (x1 - x0) * at;
          return <rect key={i} x={x - 4} y={ly - 16 - pop * 10} width={8} height={32 + pop * 10} rx={2} fill={lit ? accent : `${colors.textMuted}55`} style={{ filter: lit ? `drop-shadow(0 0 6px ${accent})` : undefined }} />;
        })}
      </svg>
      {[from, to].map((t, k) => (
        <div key={k} style={{ position: "absolute", top: ly + 30, [k ? "right" : "left"]: k ? WIDTH - x1 : x0, font: `500 22px ${mono}`, letterSpacing: "0.14em", color: k ? (sweep >= 1 ? accent : colors.textMuted) : accent, opacity: on }}>
          {t}
        </div>
      ))}
      <div style={{ position: "absolute", left: x0, top: ty - 120, font: `500 20px ${mono}`, letterSpacing: "0.18em", color: colors.textMuted, opacity: on }}>◉ FAKE RADIO · RECORDED ENGINES</div>
    </AbsoluteFill>
  );
};

export default SoundDeception;
