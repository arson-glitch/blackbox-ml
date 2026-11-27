import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { sans, mono } from "../theme/fonts";
import { colors, gutterPx, px, WIDTH, zones } from "../theme/tokens";

export type HeadlineWord = {
  text: string;
  /** Frame at which this word is spoken (from TTS alignment). */
  start: number;
  /** Emphasis words get the reticle lock-on and stay white. */
  emphasis?: boolean;
};

/** Corner-bracket reticle that springs in and locks onto its parent span. */
const Reticle: React.FC<{ start: number; accent: string; tag?: string }> = ({ start, accent, tag }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lock = spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 180, mass: 0.6 } });
  const insetX = -14 - (1 - lock) * 46; // starts wide, snaps to the word
  const insetY = -2 - (1 - lock) * 30; // tighter vertically so it never touches adjacent lines
  const arm = 26;
  const t = 5;
  const glow = `0 0 12px ${accent}, 0 0 2px ${accent}`;
  const corner = (v: "top" | "bottom", h: "left" | "right"): React.CSSProperties => ({
    position: "absolute",
    [v]: insetY,
    [h]: insetX,
    width: arm,
    height: arm,
    borderColor: accent,
    borderStyle: "solid",
    borderWidth: 0,
    [`border${v === "top" ? "Top" : "Bottom"}Width`]: t,
    [`border${h === "left" ? "Left" : "Right"}Width`]: t,
    filter: `drop-shadow(${glow.split(",")[0]})`,
  });
  return (
    <span style={{ position: "absolute", inset: 0, opacity: Math.min(1, lock * 1.6), pointerEvents: "none" }}>
      <span style={corner("top", "left")} />
      <span style={corner("top", "right")} />
      <span style={corner("bottom", "left")} />
      <span style={corner("bottom", "right")} />
      {tag ? (
        <span
          style={{
            position: "absolute",
            left: insetX,
            top: insetY - 34,
            font: `500 20px ${mono}`,
            letterSpacing: "0.12em",
            color: accent,
            opacity: lock,
          }}
        >
          {tag}
        </span>
      ) : null}
    </span>
  );
};

/**
 * Top-zone caption. All words of the group are laid out up-front (future words
 * are invisible) and only colour/transform change, so lines never reflow.
 */
export const KineticHeadline: React.FC<{ words: HeadlineWord[]; accent: string; fontSize?: number }> = ({
  words,
  accent,
  fontSize = 88,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeIndex = words.reduce((acc, w, i) => (frame >= w.start ? i : acc), -1);

  return (
    <div
      style={{
        position: "absolute",
        top: px(zones.headline[0]),
        height: px(zones.headline[1] - zones.headline[0]),
        left: gutterPx,
        width: WIDTH - gutterPx * 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
      }}
    >
      <div style={{ fontFamily: sans, fontWeight: 800, fontSize, lineHeight: 1.2, letterSpacing: "-0.025em" }}>
        {words.map((w, i) => {
          const spoken = i <= activeIndex;
          const active = i === activeIndex;
          const pop = spring({ frame: frame - w.start, fps, config: { damping: 12, stiffness: 220, mass: 0.5 } });
          const color = !spoken ? "transparent" : active || w.emphasis ? colors.textActive : colors.textMuted;
          return (
            <span key={i}>
              <span
                style={{
                  position: "relative",
                  display: "inline-block",
                  color,
                  transform: spoken ? `translateY(${(1 - pop) * 18}px) scale(${0.92 + 0.08 * pop})` : undefined,
                  textShadow: active ? "0 0 24px rgba(255,255,255,0.35)" : undefined,
                  padding: w.emphasis ? "0 0.08em" : undefined,
                }}
              >
                {w.text}
                {w.emphasis && spoken ? <Reticle start={w.start} accent={accent} /> : null}
              </span>{" "}
            </span>
          );
        })}
      </div>
    </div>
  );
};

