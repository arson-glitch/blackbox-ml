import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, gutterPx, mono, pick, platformUi, px, safeCenterX, sans, WIDTH, type SceneProps } from "@engine";

/**
 * Black cards between photos.
 *   black  (b03) "It doesn't.": a drawn dial whose hand stalls and a struck-through "SECOND?"
 *   source (b36) NIST's FAQ line on dividing down, typed on verbatim, with its source tag
 */
const KINDS = ["black", "source"] as const;

const TextCard: React.FC<SceneProps<{ kind?: string }>> = ({ props, accent, facts, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kind = pick(props.kind, KINDS, "black");
  const right = WIDTH - platformUi.rightRailPx;

  if (kind === "black") {
    // A dial outline; its hand sweeps, then stalls with a shudder: there is no "second" inside the crystal.
    const cx = safeCenterX;
    const cy = px(0.47);
    const r = 210;
    const sweep = Math.min(frame, 8) * 9 + (frame > 8 ? Math.sin(frame * 2.1) * 1.5 : 0);
    const strike = interpolate(frame, [6, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ backgroundColor: colors.base }}>
        <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at ${cx}px ${cy}px, ${accent}14 0, transparent 46%)` }} />
        <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0 }}>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={`${accent}88`} strokeWidth={4} />
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i / 60) * 2 * Math.PI;
            const l = i % 5 ? 14 : 30;
            return <line key={i} x1={cx + Math.sin(a) * (r - 10)} y1={cy - Math.cos(a) * (r - 10)} x2={cx + Math.sin(a) * (r - 10 - l)} y2={cy - Math.cos(a) * (r - 10 - l)} stroke={`${accent}66`} strokeWidth={i % 5 ? 2 : 4} />;
          })}
          <line x1={cx} y1={cy} x2={cx + Math.sin((sweep * Math.PI) / 180) * (r - 40)} y2={cy - Math.cos((sweep * Math.PI) / 180) * (r - 40)} stroke={colors.textActive} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />
          <circle cx={cx} cy={cy} r={12} fill={accent} />
        </svg>
        <div style={{ position: "absolute", left: 0, width: right + gutterPx, top: cy + r + 50, textAlign: "center", font: `800 64px ${mono}`, letterSpacing: "0.14em", color: colors.textMuted }}>
          <span style={{ position: "relative" }}>
            SECOND?
            <span style={{ position: "absolute", left: -10, right: -10, top: "52%", height: 7, background: colors.textActive, transform: `scaleX(${strike})`, transformOrigin: "0 50%" }} />
          </span>
        </div>
      </AbsoluteFill>
    );
  }

  // source card: the quote types on over the beat, verbatim from the verified fact.
  const quote = facts.divide_accuracy?.sources[0]?.quote ?? "";
  const shown = Math.ceil(quote.length * interpolate(frame, [1, Math.max(8, Math.round(durationInFrames * 0.6))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const caret = Math.floor(frame / (fps / 4)) % 2 === 0;
  const top = px(0.33);
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 6px)" }} />
      <div style={{ position: "absolute", left: gutterPx, top, width: right - gutterPx - 20, padding: "34px 36px", boxSizing: "border-box", border: `3px solid ${accent}`, background: `${colors.base}f2`, boxShadow: `0 0 40px ${accent}33` }}>
        <div style={{ font: `500 28px ${mono}`, letterSpacing: "0.14em", color: accent, marginBottom: 22 }}>NIST · TIMEKEEPING FAQ</div>
        <div style={{ font: `700 54px/1.25 ${sans}`, color: colors.textActive, minHeight: 4 * 68 }}>
          “{quote.slice(0, shown)}
          {shown < quote.length ? <span style={{ opacity: caret ? 1 : 0, color: accent }}>▍</span> : "”"}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export default TextCard;
