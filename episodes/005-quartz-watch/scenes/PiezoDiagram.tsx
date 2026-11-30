import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, factText, gutterPx, mono, mulberry32, pick, px, safeCenterX, WIDTH, zones, type SceneProps } from "@engine";

/**
 * The piezoelectric effect, drawn (ILLUSTRATION, not to scale).
 *   squeeze (b08) clamps squeeze a crystal block; + and − charges spark off its faces (Curie, 1880)
 *   bend    (b09) the reverse: charge flows in at the electrodes and the block flexes (Curie, 1881)
 */
const MODES = ["squeeze", "bend"] as const;

const BW = 300;
const BH = 420;

const PiezoDiagram: React.FC<SceneProps<{ mode?: string }>> = ({ props, accent, facts, emphasisFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mode = pick(props.mode, MODES, "squeeze");
  const cx = safeCenterX;
  const cy = px(0.45);
  const year = factText(mode === "squeeze" ? facts.curie_piezo : facts.curie_inverse);

  const press = spring({ frame: frame - 3, fps, config: { damping: 12, stiffness: 140 } });
  const sparkT = Math.max(0, frame - Math.max(4, emphasisFrame - 6));
  // squeeze: width shrinks; bend: the block flexes side to side once charged
  const squeeze = mode === "squeeze" ? 34 * press : 0;
  const flex = mode === "bend" ? Math.sin(frame * 0.9) * 22 * interpolate(frame, [6, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const w = BW - squeeze;
  const x0 = cx - w / 2;
  const y0 = cy - BH / 2;
  const block = `M${x0} ${y0} Q${cx + flex} ${y0 - 8} ${x0 + w} ${y0} L${x0 + w + flex * 0.6} ${y0 + BH} Q${cx + flex * 1.6} ${y0 + BH + 8} ${x0 + flex * 0.6} ${y0 + BH} Z`;

  // Charges: squeeze = they fly off the faces; bend = they stream in from the electrodes.
  const r = mulberry32(mode === "squeeze" ? 3 : 5);
  const sparks = Array.from({ length: 18 }, (_, i) => {
    const plus = i % 2 === 0;
    const side = plus ? -1 : 1;
    const along = r() * BH;
    const speed = 9 + r() * 10;
    const born = i * 0.8;
    const t = Math.max(0, sparkT - born);
    const out = mode === "squeeze" ? t * speed : Math.max(0, 260 - t * speed);
    const x = side < 0 ? x0 - 30 - out : x0 + w + 30 + out;
    const y = y0 + along;
    const op = t <= 0 ? 0 : mode === "squeeze" ? Math.max(0, 1 - out / 360) : Math.min(1, t / 4) * (out > 0 ? 1 : 0);
    return { plus, x, y, op };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(circle at ${cx}px ${cy}px, ${accent}18 0, transparent 50%), repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 60px), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 60px)` }} />
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {mode === "squeeze" ? (
          <g fill="none" stroke={colors.textActive} strokeWidth={6}>
            {/* clamps closing on the left and right faces */}
            <path d={`M${x0 - 40 - (1 - press) * 120} ${y0 + 40} v${BH - 80} M${x0 - 40 - (1 - press) * 120} ${cy} h-120`} />
            <path d={`M${x0 + w + 40 + (1 - press) * 120} ${y0 + 40} v${BH - 80} M${x0 + w + 40 + (1 - press) * 120} ${cy} h120`} />
            <path d={`M${x0 - 220} ${cy - 30} l40 30 l-40 30 M${x0 + w + 220} ${cy - 30} l-40 30 l40 30`} stroke={accent} />
          </g>
        ) : (
          <g stroke={colors.textActive} strokeWidth={6} fill="none">
            {/* electrodes on the left and right faces, wires out */}
            <path d={`M${x0 - 24} ${y0 + 30} v${BH - 60} M${x0 - 24} ${cy} h-150`} />
            <path d={`M${x0 + w + 24 + flex * 0.3} ${y0 + 30} v${BH - 60} M${x0 + w + 24 + flex * 0.3} ${cy} h150`} />
          </g>
        )}
        <path d={block} fill={`${accent}1f`} stroke={accent} strokeWidth={6} strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 16px ${accent})` }} />
        {/* the crystal's facets */}
        <path d={`M${x0 + w * 0.3} ${y0} L${x0 + w * 0.3 + flex * 0.8} ${y0 + BH} M${x0 + w * 0.7} ${y0} L${x0 + w * 0.7 + flex * 0.9} ${y0 + BH}`} stroke={`${accent}66`} strokeWidth={3} />
        <g style={{ filter: `drop-shadow(0 0 10px ${accent})` }}>
          {sparks.map((s, i) => (
            <text key={i} x={s.x} y={s.y} opacity={s.op} textAnchor="middle" dominantBaseline="central" fill={s.plus ? colors.textActive : accent} style={{ font: `800 46px ${mono}` }}>
              {s.plus ? "+" : "−"}
            </text>
          ))}
        </g>
      </svg>
      <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 20, font: `800 58px ${mono}`, letterSpacing: "0.1em", color: colors.textActive, padding: "10px 20px", background: `${colors.base}e6`, border: `3px solid ${accent}` }}>
        {mode === "squeeze" ? "SQUEEZE → CHARGE" : "CHARGE → BEND"}
      </div>
      <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 132, font: `500 26px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted }}>
        PIERRE & JACQUES CURIE · {year} · ILLUSTRATION
      </div>
    </AbsoluteFill>
  );
};

export default PiezoDiagram;
