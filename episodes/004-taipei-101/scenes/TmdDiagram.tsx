import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, gutterPx, mono, platformUi, px, safeCenterX, WIDTH, zones, type SceneProps } from "@engine";
import { defaultParams, denHartog, TmdSim } from "../lab/tmd";

/**
 * b04: our own animated diagram (labelled ILLUSTRATION), driven by the same two-mass model
 * as the Lab simulator. Wind pushes the tower at its own rhythm; the ball hangs back,
 * swings out of step, and pulls against the sway. Motion is exaggerated to be visible.
 */

const FPS = 30;
const PERIOD_ON_SCREEN = 2.2; // seconds per tower sway in the diagram
const SPEED = (2 * Math.PI) / PERIOD_ON_SCREEN;

/**
 * Precomputed once: tower top x and ball swing y per frame (deterministic, so renders match).
 * A gust has leaned the tower; it is let go and the damper calms it. The ball is drawn
 * heavier than Taipei 101's (an illustrative 10% of the tower) so it happens within the beat.
 */
const MU = 0.1;
const track = (() => {
  const p = { ...defaultParams(), mu: MU, ...denHartog(MU), amp: 0 };
  const sim = new TmdSim(p);
  sim.s = { x: 1, v: 0, y: 0, w: 0 };
  const out: { x: number; y: number }[] = [];
  const dt = 0.01;
  const perFrame = SPEED / FPS;
  for (let f = 0; f < 12 * FPS; f++) {
    out.push({ x: sim.s.x, y: sim.s.y });
    let acc = perFrame;
    while (acc > 1e-9) {
      const h = Math.min(dt, acc);
      sim.step(h);
      acc -= h;
    }
  }
  const my = Math.max(...out.map((o) => Math.abs(o.y)));
  return out.map((o) => ({ x: o.x, y: o.y / my }));
})();

const TmdDiagram: React.FC<SceneProps> = ({ accent, palette, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = track[Math.min(track.length - 1, frame)]!;
  const on = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });

  const base = px(0.7);
  const top = px(zones.focal[0]) + 30;
  const H = base - top;
  const cx = safeCenterX - 40;
  const lean = 110 * k.x; // px at the top
  const shape = (f: number) => lean * (1 - Math.cos((Math.PI / 2) * f));
  const segs = 8;
  const w0 = 86;
  const pts: string[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    pts.push(`${cx + shape(f) - w0},${base - f * H}`);
  }
  const right: string[] = [];
  for (let i = segs; i >= 0; i--) {
    const f = i / segs;
    right.push(`${cx + shape(f) + w0},${base - f * H}`);
  }

  // The ball, near the top, hanging from a pivot inside the tower.
  const pivotF = 0.94;
  const ballF = 0.8;
  const pivot = { x: cx + shape(pivotF), y: base - pivotF * H };
  const swing = 70 * k.y;
  const ball = { x: cx + shape(ballF) + swing, y: base - ballF * H };
  const pulling = Math.sign(swing) !== Math.sign(lean) && Math.abs(swing) > 12;

  const gust = (i: number) => {
    const phase = ((frame + i * 9) % 36) / 36;
    return { x: gutterPx - 20 + phase * 180, o: Math.sin(phase * Math.PI) };
  };

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      {/* blueprint grid */}
      <AbsoluteFill style={{ opacity: 0.18, backgroundImage: `linear-gradient(${palette.cool}22 1px, transparent 1px), linear-gradient(90deg, ${palette.cool}22 1px, transparent 1px)`, backgroundSize: "60px 60px" }} />
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, opacity: on }}>
        {/* plumb line: where upright is */}
        <line x1={cx} y1={base} x2={cx} y2={top + 10} stroke={colors.textMuted} strokeWidth={2} strokeDasharray="10 12" />
        {/* ground */}
        <line x1={gutterPx} y1={base} x2={WIDTH - platformUi.rightRailPx} y2={base} stroke={colors.textMuted} strokeWidth={3} />
        {/* wind */}
        {[0, 1, 2, 3].map((i) => {
          const g = gust(i);
          const y = top + 120 + i * 130;
          return (
            <g key={i} opacity={g.o * 0.9}>
              <line x1={g.x} y1={y} x2={g.x + 120} y2={y} stroke={accent} strokeWidth={6} strokeLinecap="round" />
              <path d={`M${g.x + 120} ${y - 16} L${g.x + 146} ${y} L${g.x + 120} ${y + 16}`} fill="none" stroke={accent} strokeWidth={6} strokeLinecap="round" />
            </g>
          );
        })}
        {/* tower outline */}
        <polygon points={[...pts, ...right].join(" ")} fill={`${palette.cool}10`} stroke={colors.textActive} strokeWidth={4} />
        {Array.from({ length: segs - 1 }, (_, i) => {
          const f = (i + 1) / segs;
          return <line key={i} x1={cx + shape(f) - w0} y1={base - f * H} x2={cx + shape(f) + w0} y2={base - f * H} stroke={colors.textActive} strokeWidth={2} opacity={0.5} />;
        })}
        {/* cables + ball */}
        <line x1={pivot.x - 26} y1={pivot.y} x2={ball.x - 26} y2={ball.y - 30} stroke={colors.textMuted} strokeWidth={4} />
        <line x1={pivot.x + 26} y1={pivot.y} x2={ball.x + 26} y2={ball.y - 30} stroke={colors.textMuted} strokeWidth={4} />
        <circle cx={ball.x} cy={ball.y} r={44} fill="#E8C25A" style={{ filter: "drop-shadow(0 0 18px #E8C25A99)" }} />
        {/* the ball's pull on the tower, when it is out of step */}
        {pulling ? (
          <g opacity={Math.min(1, Math.abs(swing) / 40)}>
            <line x1={ball.x} y1={ball.y + 70} x2={ball.x + Math.sign(swing) * 120} y2={ball.y + 70} stroke={colors.hot} strokeWidth={7} strokeLinecap="round" />
            <path d={`M${ball.x + Math.sign(swing) * 120} ${ball.y + 52} L${ball.x + Math.sign(swing) * 146} ${ball.y + 70} L${ball.x + Math.sign(swing) * 120} ${ball.y + 88}`} fill="none" stroke={colors.hot} strokeWidth={7} strokeLinecap="round" />
          </g>
        ) : null}
      </svg>
      <div style={{ position: "absolute", left: gutterPx, top: px(zones.focal[0]) - 10, font: `600 24px ${mono}`, letterSpacing: "0.2em", color: colors.textMuted, opacity: on }}>
        ◉ ILLUSTRATION · NOT TO SCALE
      </div>
      <div style={{ position: "absolute", left: gutterPx, top: base + 30, font: `600 30px ${mono}`, letterSpacing: "0.08em", color: pulling ? colors.hot : colors.textMuted, opacity: interpolate(frame, [durationInFrames * 0.35, durationInFrames * 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
        {pulling ? "BALL PULLS AGAINST THE SWAY" : "BALL LAGS THE TOWER"}
      </div>
    </AbsoluteFill>
  );
};

export default TmdDiagram;
