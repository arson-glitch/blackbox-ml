import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono, sans } from "../theme/fonts";
import { colors, gutterPx, px, WIDTH, zones } from "../theme/tokens";

export type HeadlineWord = {
  text: string;
  /** Frame at which the word is spoken (from TTS alignment). */
  start: number;
  /** Words sharing a key get one reticle; null = not emphasised. */
  emphasis: string | null;
  /** Words sharing a key are shown together as one headline. */
  chunk: string;
  /** Shown already settled (no pop, reticle locked) from `start`, e.g. a frame-0 hook line. */
  instant?: boolean;
};

/** Corner-bracket reticle that springs in and locks onto its parent span. */
const Reticle: React.FC<{ start: number; accent: string; tag?: string; settled?: boolean }> = ({ start, accent, tag, settled }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lock = settled ? 1 : spring({ frame: frame - start, fps, config: { damping: 14, stiffness: 180, mass: 0.6 } });
  const insetX = -14 - (1 - lock) * 46; // starts wide, snaps to the word
  const insetY = -2 - (1 - lock) * 30; // tighter vertically so it never touches adjacent lines
  const arm = 26;
  const t = 5;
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
    filter: `drop-shadow(0 0 10px ${accent})`,
  });
  return (
    <span style={{ position: "absolute", inset: 0, opacity: Math.min(1, lock * 1.6), pointerEvents: "none" }}>
      <span style={corner("top", "left")} />
      <span style={corner("top", "right")} />
      <span style={corner("bottom", "left")} />
      <span style={corner("bottom", "right")} />
      {tag ? (
        <span style={{ position: "absolute", left: insetX, top: insetY - 34, font: `500 20px ${mono}`, letterSpacing: "0.12em", color: accent, opacity: lock }}>
          {tag}
        </span>
      ) : null}
    </span>
  );
};

const fontSizeFor = (chars: number) => (chars <= 18 ? 96 : chars <= 30 ? 86 : chars <= 42 ? 76 : 66);

/**
 * Top-zone caption driven by word timings. Shows the current chunk; all its
 * words are laid out up front (future words invisible) so lines never reflow.
 */
export const KineticHeadline: React.FC<{ words: HeadlineWord[]; accent: string }> = ({ words, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeIndex = words.reduce((acc, w, i) => (frame >= w.start ? i : acc), -1);
  if (activeIndex < 0) return null;
  const chunk = words[activeIndex].chunk;
  const shown = words.map((w, i) => ({ ...w, i })).filter((w) => w.chunk === chunk);

  // Group consecutive emphasised words so one reticle wraps the whole phrase.
  const groups: { emphasis: string | null; words: typeof shown }[] = [];
  for (const w of shown) {
    const last = groups[groups.length - 1];
    if (last && w.emphasis !== null && last.emphasis === w.emphasis) last.words.push(w);
    else groups.push({ emphasis: w.emphasis, words: [w] });
  }
  const chars = shown.reduce((n, w) => n + w.text.length + 1, 0);

  const renderWord = (w: (typeof shown)[number]) => {
    const spoken = w.i <= activeIndex;
    const active = w.i === activeIndex;
    const pop = w.instant ? 1 : spring({ frame: frame - w.start, fps, config: { damping: 12, stiffness: 220, mass: 0.5 } });
    const color = !spoken ? "transparent" : active || w.emphasis ? colors.textActive : colors.textMuted;
    return (
      <span
        key={w.i}
        style={{
          display: "inline-block",
          color,
          transform: spoken ? `translateY(${(1 - pop) * 18}px) scale(${0.92 + 0.08 * pop})` : undefined,
          textShadow: active ? "0 0 24px rgba(255,255,255,0.35)" : undefined,
        }}
      >
        {w.text}
      </span>
    );
  };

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
      <div style={{ fontFamily: sans, fontWeight: 800, fontSize: fontSizeFor(chars), lineHeight: 1.2, letterSpacing: "-0.025em" }}>
        {groups.map((g, gi) => {
          const firstSpoken = g.words[0].i <= activeIndex;
          const content = g.words.map((w, k) => (
            <span key={w.i}>
              {k > 0 ? " " : null}
              {renderWord(w)}
            </span>
          ));
          return (
            <span key={gi}>
              {g.emphasis ? (
                <span style={{ position: "relative", display: "inline-block", padding: "0 0.08em" }}>
                  {content}
                  {firstSpoken ? <Reticle start={g.words[0].start} accent={accent} settled={g.words[0].instant} /> : null}
                </span>
              ) : (
                content
              )}{" "}
            </span>
          );
        })}
      </div>
    </div>
  );
};
