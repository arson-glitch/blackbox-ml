import { AbsoluteFill } from "remotion";
import { mono, sans } from "../theme/fonts";
import { colors, gutterPx, platformUi, px, WIDTH, zones } from "../theme/tokens";

/** The channel mark: a small obsidian cube in outline (drawn, no image file). */
export const Mark: React.FC<{ color: string; size: number }> = ({ color, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 8 L88 28 L88 72 L50 92 L12 72 L12 28 Z" fill="#0B0D12" stroke={color} strokeWidth={4} />
    <path d="M12 28 L50 48 L88 28 M50 48 L50 92" fill="none" stroke={color} strokeWidth={3} opacity={0.7} />
  </svg>
);

/**
 * BlackBox mark + photo credits, in EP4's end-card style and placement: mark in the focal
 * zone, credits in the stat zone on the left gutter, clear of the right rail and the caption
 * band, mono ≥ 34 px so it reads on a phone. List only photos actually used in the video.
 */
export const EndCard: React.FC<{ accent: string; opacity: number; creditsOpacity: number; credits: string[]; note?: string }> = ({ accent, opacity, creditsOpacity, credits, note }) => (
  <AbsoluteFill style={{ opacity }}>
    <AbsoluteFill style={{ background: `${colors.base}e0` }} />
    <div style={{ position: "absolute", left: gutterPx, top: px(zones.focal[0]) + 40, display: "flex", alignItems: "center", gap: 28 }}>
      <Mark color={accent} size={120} />
      <div>
        <div style={{ font: `800 84px ${sans}`, letterSpacing: "0.02em", color: colors.textActive, lineHeight: 1 }}>BLACKBOX</div>
        <div style={{ font: `500 30px ${mono}`, letterSpacing: "0.1em", color: accent, marginTop: 10 }}>HIDDEN SYSTEMS</div>
      </div>
    </div>
    <div
      style={{
        position: "absolute",
        left: gutterPx,
        top: px(zones.stat[0]) - 150,
        width: WIDTH - gutterPx - platformUi.rightRailPx - 20,
        font: `500 34px/1.45 ${mono}`,
        color: colors.textActive,
        opacity: creditsOpacity,
      }}
    >
      <div style={{ color: colors.textMuted, letterSpacing: "0.08em", marginBottom: 8 }}>PHOTOS VIA WIKIMEDIA COMMONS</div>
      {credits.map((c) => (
        <div key={c}>{c}</div>
      ))}
      {note ? <div style={{ color: colors.textMuted, marginTop: 8 }}>{note}</div> : null}
    </div>
  </AbsoluteFill>
);
