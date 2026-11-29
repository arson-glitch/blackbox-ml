import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, gutterPx, MediaBackdrop, mono, pick, platformUi, px, safeCenterX, sans, WIDTH, zones, type SceneProps } from "@engine";

/**
 * The main damper photo ("Taipei 101 Tuned Mass Damper 2010", Armand du Plessis, CC BY 3.0),
 * looking down on the sphere, its cables, and the pistons beneath it. One scene, four phases:
 *
 *   reveal  (b02) hard cut, slow push-in on the sphere
 *   specs   (b03) labels pop on each emphasis: 660 t · ≈5.5 m · 41 steel layers · 92 cables
 *   dampers (b05) tight on the pistons, which pulse; then the bumper ring outline flashes
 *   end     (b07) the sphere swings gently, then the BlackBox mark + the credits card
 *
 * Image points below are fractions of the photo (u across, v down), read off the file.
 */
const PHASES = ["reveal", "specs", "dampers", "end"] as const;
type Phase = (typeof PHASES)[number];

type Shot = { place: [number, number]; focus: [number, number]; zoom: [number, number] };
const SHOTS: Record<Phase, Shot> = {
  reveal: { place: [0.45, 0.52], focus: [0.49, 0.45], zoom: [1.0, 1.18] },
  specs: { place: [0.44, 0.5], focus: [0.49, 0.45], zoom: [1.12, 1.16] },
  dampers: { place: [0.43, 0.95], focus: [0.5, 0.8], zoom: [1.0, 1.06] },
  end: { place: [0.44, 0.5], focus: [0.49, 0.45], zoom: [1.1, 1.0] },
};

const PISTONS: [number, number][] = [
  [0.3, 0.7],
  [0.38, 0.815],
  [0.49, 0.88],
  [0.625, 0.78],
  [0.665, 0.85],
];

const GOLD = "#E8C25A";

/** Where photo point (u, v) lands in the frame, for a MediaBackdrop `place`d shot at zoom z. */
const toFrame = (m: ResolvedImage, s: Shot, z: number, u: number, v: number) => {
  const h = px(s.place[1]);
  const w = (h * m.width) / m.height;
  const [fx, fy] = s.focus;
  return { x: safeCenterX + (u - fx) * w * z, y: px(s.place[0]) + (v - fy) * h * z, w: w * z, h: h * z };
};

const Callout: React.FC<{ x: number; y: number; lx: number; ly: number; text: string; on: number; color: string }> = ({ x, y, lx, ly, text, on, color }) => (
  <>
    <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, opacity: on }}>
      <line x1={x} y1={y} x2={lx} y2={ly} stroke={color} strokeWidth={3} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      <circle cx={x} cy={y} r={9} fill="none" stroke={color} strokeWidth={3} />
    </svg>
    <div
      style={{
        position: "absolute",
        left: lx,
        top: ly - 40,
        transform: `scale(${0.8 + 0.2 * on})`,
        transformOrigin: "0 50%",
        opacity: on,
        padding: "10px 18px",
        background: `${colors.base}e6`,
        border: `3px solid ${color}`,
        font: `800 52px ${mono}`,
        letterSpacing: "0.02em",
        color: colors.textActive,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </div>
  </>
);

/** A small obsidian cube in outline: the channel mark, drawn (no image file needed). */
const Mark: React.FC<{ color: string; size: number }> = ({ color, size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 8 L88 28 L88 72 L50 92 L12 72 L12 28 Z" fill="#0B0D12" stroke={color} strokeWidth={4} />
    <path d="M12 28 L50 48 L88 28 M50 48 L50 92" fill="none" stroke={color} strokeWidth={3} opacity={0.7} />
  </svg>
);

const DamperPhoto: React.FC<SceneProps<{ media: string; phase?: string }>> = (ctx) => {
  const { props, media, accent, facts, words, durationInFrames, speechFrame } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, PHASES, "reveal");
  const m = media[props.media] as ResolvedImage | null | undefined;
  const shot = SHOTS[phase];

  // The end phase: a gentle pendulum swing of the whole photo about the cables' top.
  const swing = phase === "end" ? 1.4 * Math.sin((frame / fps) * ((2 * Math.PI) / 3.2)) : 0;
  const zoom = interpolate(frame, [0, durationInFrames], shot.zoom, { easing: Easing.inOut(Easing.sin) });

  // Emphasis-group start frames (local), in order.
  const groups: number[] = [];
  const seen = new Set<string>();
  for (const w of words) if (w.emphasis && !seen.has(w.emphasis)) (seen.add(w.emphasis), groups.push(w.frame));
  const popAt = (i: number) => spring({ frame: frame - (groups[i] ?? speechFrame + i * 30) + 2, fps, config: { damping: 14, stiffness: 180 } });

  // End card timing: the mark lands after the last word, the credits follow it.
  const lastWord = words.length ? words[words.length - 1]!.frame + 12 : durationInFrames * 0.4;
  const card = interpolate(frame, [lastWord, lastWord + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const v = (key: string) => facts[key]?.value ?? 0;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ transform: `rotate(${swing}deg)`, transformOrigin: `${safeCenterX}px -400px` }}>
        <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [zoom, zoom], grade: 0.32 }} />
      </AbsoluteFill>

      {m && phase === "specs"
        ? (() => {
            const z = zoom;
            const P = (u: number, vv: number) => toFrame(m, shot, z, u, vv);
            const sphere = P(0.49, 0.45);
            const edgeL = P(0.27, 0.5);
            const edgeR = P(0.7, 0.5);
            const layers = P(0.62, 0.3);
            const cable = P(0.16, 0.2);
            const right = WIDTH - platformUi.rightRailPx - 20;
            const dim = popAt(1);
            return (
              <>
                <Callout x={sphere.x} y={sphere.y} lx={gutterPx} ly={px(0.62)} text={`${v("tmd_mass")} t`} on={popAt(0)} color={accent} />
                {/* diameter: a dimension line across the sphere */}
                <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, opacity: dim }}>
                  <line x1={edgeL.x} y1={edgeL.y} x2={edgeL.x + (edgeR.x - edgeL.x) * dim} y2={edgeR.y} stroke={GOLD} strokeWidth={4} />
                  <line x1={edgeL.x} y1={edgeL.y - 24} x2={edgeL.x} y2={edgeL.y + 24} stroke={GOLD} strokeWidth={4} />
                  <line x1={edgeR.x} y1={edgeR.y - 24} x2={edgeR.x} y2={edgeR.y + 24} stroke={GOLD} strokeWidth={4} />
                </svg>
                <div style={{ position: "absolute", left: (edgeL.x + edgeR.x) / 2 - 130, top: edgeL.y - 92, width: 260, textAlign: "center", opacity: dim, font: `800 52px ${mono}`, color: colors.textActive, textShadow: `0 0 18px ${colors.base}` }}>
                  ≈{v("tmd_diameter")} m
                </div>
                <Callout x={layers.x} y={layers.y} lx={Math.min(right - 520, layers.x + 40)} ly={px(0.68)} text={`${v("tmd_layers")} steel layers`} on={popAt(2)} color={accent} />
                <Callout x={cable.x} y={cable.y} lx={gutterPx} ly={px(0.35)} text={`${v("tmd_cables")} cables`} on={popAt(3)} color={accent} />
              </>
            );
          })()
        : null}

      {m && phase === "dampers"
        ? (() => {
            const P = (u: number, vv: number) => toFrame(m, shot, zoom, u, vv);
            const pulse = (k: number) => 0.5 + 0.5 * Math.sin(frame / 4 - k);
            const pistonsOn = popAt(0);
            const ring = popAt(1);
            const c = P(0.48, 0.7);
            const rx = (P(0.72, 0.7).x - P(0.24, 0.7).x) / 2;
            const flash = ring > 0.05 ? 0.55 + 0.45 * Math.abs(Math.sin(frame / 3)) : 0;
            return (
              <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0 }}>
                {PISTONS.map(([u, vv], k) => {
                  const p = P(u, vv);
                  return <circle key={k} cx={p.x} cy={p.y} r={26 + 10 * pulse(k)} fill="none" stroke={accent} strokeWidth={4} opacity={pistonsOn * (0.5 + 0.5 * pulse(k))} style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />;
                })}
                <ellipse cx={c.x} cy={c.y} rx={rx * (0.9 + 0.1 * ring)} ry={rx * 0.42} fill="none" stroke={colors.hot} strokeWidth={6} opacity={ring * flash} strokeDasharray="22 12" style={{ filter: `drop-shadow(0 0 14px ${colors.hot})` }} />
              </svg>
            );
          })()
        : null}

      {phase === "end" ? (
        <AbsoluteFill style={{ opacity: card }}>
          <AbsoluteFill style={{ background: `${colors.base}e0` }} />
          <div style={{ position: "absolute", left: gutterPx, top: px(zones.focal[0]) + 40, display: "flex", alignItems: "center", gap: 28 }}>
            <Mark color={accent} size={120} />
            <div>
              <div style={{ font: `800 84px ${sans}`, letterSpacing: "0.02em", color: colors.textActive, lineHeight: 1 }}>BLACKBOX</div>
              <div style={{ font: `500 30px ${mono}`, letterSpacing: "0.1em", color: accent, marginTop: 10 }}>HIDDEN SYSTEMS</div>
            </div>
          </div>
          {/* Credits: only the photos used in this video. Stat zone, left gutter, clear of the right rail and the caption band. */}
          <div
            style={{
              position: "absolute",
              left: gutterPx,
              top: px(zones.stat[0]),
              width: WIDTH - gutterPx - platformUi.rightRailPx - 20,
              font: `500 34px/1.45 ${mono}`,
              color: colors.textActive,
              opacity: interpolate(frame, [lastWord + 8, lastWord + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            }}
          >
            <div style={{ color: colors.textMuted, letterSpacing: "0.08em", marginBottom: 8 }}>PHOTOS VIA WIKIMEDIA COMMONS</div>
            <div>Armand du Plessis · CC BY 3.0 · edited</div>
            <div>Wpcpey · CC BY 4.0 · edited</div>
            <div>Jason Zhang · CC0</div>
            <div style={{ color: colors.textMuted, marginTop: 8 }}>Diagram: BlackBox illustration</div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

export default DamperPhoto;
