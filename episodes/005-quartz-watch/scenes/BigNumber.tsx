import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, ComparisonBars, DashFlow, factText, gutterPx, mono, numText, pick, platformUi, px, safeCenterX, WIDTH, type SceneProps } from "@engine";

/**
 * The halving countdown. Every number is computed from the verified facts:
 * quartz_freq ÷ 2^k for k = 0 … divider_stages (32,768 → 1).
 *   question (b17) 32,768 → 1 with a pulsing "?"; 32,768 ticks vs one tick
 *   reveal   (b18) "÷2 × 15" slams in; the divider strip of boxes draws; dashes start frantic at box 1
 *   step     (b19–b33, one 0.3 s beat each) the number snaps to the next half; box k lights;
 *            the dash speed under the strip steps down per box; the last step ("1") holds and flashes
 */
const PHASES = ["question", "reveal", "step"] as const;

const LEFT = gutterPx;
const RIGHT = WIDTH - platformUi.rightRailPx - 20;
const NUM_Y = px(0.36);
const STRIP_Y = px(0.6);

const Strip: React.FC<{ n: number; lit: number; accent: string; draw: number; flash?: number }> = ({ n, lit, accent, draw, flash = 0 }) => {
  const gap = 6;
  const bw = (RIGHT - LEFT - gap * (n - 1)) / n;
  return (
    <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: n }, (_, i) => {
        const on = i < lit;
        const current = i === lit - 1;
        const shown = draw * n > i ? 1 : 0;
        return (
          <g key={i} opacity={shown}>
            <rect
              x={LEFT + i * (bw + gap)}
              y={STRIP_Y}
              width={bw}
              height={bw * 1.3}
              fill={on ? `${accent}${current ? "88" : "40"}` : `${colors.base}`}
              stroke={on ? accent : `${colors.textMuted}aa`}
              strokeWidth={current ? 4 : 2}
              style={current ? { filter: `drop-shadow(0 0 ${12 + 20 * flash}px ${accent})` } : undefined}
            />
            {/* LED */}
            <circle cx={LEFT + i * (bw + gap) + bw / 2} cy={STRIP_Y - 16} r={6} fill={on ? accent : `${colors.textMuted}66`} style={on ? { filter: `drop-shadow(0 0 6px ${accent})` } : undefined} />
          </g>
        );
      })}
    </svg>
  );
};

/** Dashes under the strip: frantic at the crystal end, one speed step slower per box. */
const stripFlow = (n: number, upTo: number) => {
  const gap = 6;
  const bw = (RIGHT - LEFT - gap * (n - 1)) / n;
  const y = STRIP_Y + bw * 1.3 + 30;
  return Array.from({ length: Math.max(1, upTo) }, (_, i) => ({
    d: `M${LEFT + i * (bw + gap)} ${y} h${bw + gap}`,
    speed: 40 / Math.pow(1.32, i),
    dash: 10 + i * 1.5,
    gap: 10 + i * 3,
    width: 5,
  }));
};

const BigNumber: React.FC<SceneProps<{ phase?: string; step?: number }>> = ({ props, accent, facts, emphasisFrame, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, PHASES, "question");
  const f0 = facts.quartz_freq?.value ?? 0;
  const n = facts.divider_stages?.value ?? 0;
  const freq = factText(facts.quartz_freq);
  const one = numText(f0 / 2 ** n);
  const k = Math.max(1, Math.min(n, Number(props.step ?? 1)));

  if (phase === "question") {
    const q = 0.6 + 0.4 * Math.abs(Math.sin(frame / 4));
    const arrow = interpolate(frame, [2, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ backgroundColor: colors.base }}>
        <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at ${safeCenterX}px ${NUM_Y + 100}px, ${accent}1c 0, transparent 45%)` }} />
        <div style={{ position: "absolute", left: LEFT, top: NUM_Y - 40, font: `800 196px ${mono}`, lineHeight: 1, letterSpacing: "-0.04em", color: colors.textActive, textShadow: `0 0 40px ${accent}66` }}>{freq}</div>
        <div style={{ position: "absolute", left: LEFT, top: NUM_Y + 180, font: `800 196px ${mono}`, lineHeight: 1, color: colors.textActive, display: "flex", alignItems: "center", gap: 30 }}>
          <span style={{ color: accent, opacity: arrow, transform: `translateX(${(1 - arrow) * -60}px)` }}>→</span>
          <span>{one}</span>
          <span style={{ color: accent, opacity: q, textShadow: `0 0 ${20 + 30 * q}px ${accent}` }}>?</span>
        </div>
        <ComparisonBars x={LEFT} y={px(0.66)} width={RIGHT - LEFT} labels={[`${freq} A SECOND`, `${one} A SECOND`]} accent={accent} mode="ticks" at={4} />
      </AbsoluteFill>
    );
  }

  if (phase === "reveal") {
    const slam = spring({ frame: frame - Math.max(2, emphasisFrame - 2), fps, config: { damping: 10, stiffness: 280, mass: 0.7 } });
    const draw = interpolate(frame, [8, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return (
      <AbsoluteFill style={{ backgroundColor: colors.base }}>
        <div style={{ position: "absolute", left: LEFT, top: NUM_Y - 150, font: `800 80px ${mono}`, color: colors.textMuted }}>{freq}</div>
        <div style={{ position: "absolute", left: LEFT, top: NUM_Y - 30, font: `800 220px ${mono}`, lineHeight: 1, color: accent, textShadow: `0 0 50px ${accent}aa`, transform: `scale(${1.5 - 0.5 * slam})`, transformOrigin: "0 50%", opacity: Math.min(1, slam * 2), whiteSpace: "nowrap" }}>
          ÷2 × {numText(n)}
        </div>
        <Strip n={n} lit={0} accent={accent} draw={draw} />
        {draw > 0.1 ? <DashFlow color={accent} segments={stripFlow(n, 1)} /> : null}
        <div style={{ position: "absolute", left: LEFT, top: STRIP_Y + 150, font: `500 26px ${mono}`, letterSpacing: "0.12em", color: colors.textMuted, opacity: draw }}>
          DIVIDER · EACH BOX HALVES THE BEAT
        </div>
      </AbsoluteFill>
    );
  }

  // step k: the number after k halvings; the final step holds and flashes.
  const value = f0 / 2 ** k;
  const last = k === n;
  const snap = spring({ frame, fps, config: { damping: 14, stiffness: 400, mass: 0.5 } });
  const flash = last ? Math.max(0, 1 - frame / 6) : 0;
  const pulse = last ? 0.5 + 0.5 * Math.cos((frame / Math.max(1, durationInFrames / 3)) * 2 * Math.PI) : 0;
  const text = numText(value);
  const size = text.length > 5 ? 196 : 240;
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at ${safeCenterX}px ${NUM_Y + 100}px, ${accent}${last ? "33" : "14"} 0, transparent ${last ? 55 : 42}%)` }} />
      <div
        style={{
          position: "absolute",
          left: LEFT,
          width: RIGHT - LEFT,
          top: NUM_Y,
          textAlign: last ? "center" : "left",
          font: `800 ${last ? 420 : size}px ${mono}`,
          lineHeight: 1,
          letterSpacing: "-0.04em",
          color: colors.textActive,
          transform: `scale(${1.12 - 0.12 * snap})`,
          transformOrigin: last ? "50% 50%" : "0 50%",
          textShadow: `0 0 ${30 + (last ? 60 * pulse : 0)}px ${accent}${last ? "" : "88"}`,
        }}
      >
        {text}
      </div>
      {/* how far down: a bar from 32,768 to 1 (log scale) shrinking with each half */}
      <div style={{ position: "absolute", left: LEFT, top: NUM_Y - 40, width: (RIGHT - LEFT) * (1 - k / n), height: 10, background: accent, boxShadow: `0 0 12px ${accent}` }} />
      <Strip n={n} lit={k} accent={accent} draw={1} flash={last ? pulse : 0} />
      <DashFlow color={accent} segments={stripFlow(n, k)} />
      <div style={{ position: "absolute", left: LEFT, top: STRIP_Y + 150, font: `500 26px ${mono}`, letterSpacing: "0.12em", color: last ? accent : colors.textMuted }}>
        {last ? `${one} PULSE A SECOND` : `÷2 · BOX ${numText(k)} OF ${numText(n)}`}
      </div>
      {last ? <AbsoluteFill style={{ background: colors.textActive, opacity: flash * 0.8 }} /> : null}
    </AbsoluteFill>
  );
};

export default BigNumber;
