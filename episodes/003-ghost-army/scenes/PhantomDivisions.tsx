import type { ResolvedMap } from "@blackbox/schema";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, GeoMap, mono, pick, px, zones, type SceneProps } from "@engine";

/**
 * Division markers over the real lower Rhine (Natural Earth). Positions are
 * SCHEMATIC — they show who moved where, not exact assembly areas.
 *   phase "swap"  (b04): real 30th / 79th go dark and slide north; dashed rubber ghosts appear where they were.
 *   phase "cross" (b05): real markers cross the Rhine east; German arrows lock onto the ghosts.
 */
type LonLat = [number, number];
const GHOST: LonLat[] = [
  [6.22, 51.25],
  [6.5, 51.13],
];
const STAGED: LonLat[] = [
  [6.38, 51.58],
  [6.52, 51.44],
];
const ACROSS: LonLat[] = [
  [6.9, 51.6],
  [6.98, 51.46],
];
const RHINE_LABEL: LonLat = [6.92, 51.2];
const GERMANS: LonLat[] = [
  [7.08, 51.3],
  [7.05, 51.06],
];
/** Zoom pivot (around the crossing area) and how far in, on top of the projected map. */
const PIVOT: LonLat = [6.6, 51.3];
const ZOOM = 1.5;
const MARK = 0.7;

/** Local linear projection fitted to two projected map points (fine at this scale). */
const projector = (map: ResolvedMap) => {
  const a = map.points.find((p) => p.id === "viersen");
  const b = map.points.find((p) => p.id === "duisburg");
  if (!a || !b) return null;
  const A: LonLat = [6.395, 51.256];
  const B: LonLat = [6.75, 51.43];
  const kx = (b.x - a.x) / (B[0] - A[0]);
  const ky = (b.y - a.y) / (B[1] - A[1]);
  return ([lon, lat]: LonLat): [number, number] => [a.x + (lon - A[0]) * kx, a.y + (lat - A[1]) * ky];
};

const Chevron: React.FC<{ x: number; y: number; label: string; color: string; ghost?: boolean; opacity?: number; scale?: number }> = ({ x, y, label, color, ghost, opacity = 1, scale = 1 }) => {
  const w = 150 * scale * MARK;
  const h = 96 * scale * MARK;
  return (
    <g opacity={opacity}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={6} fill={ghost ? "none" : `${color}26`} stroke={color} strokeWidth={ghost ? 3 : 4} strokeDasharray={ghost ? "12 9" : undefined} style={{ filter: ghost ? undefined : `drop-shadow(0 0 10px ${color})` }} />
      {/* infantry cross: the NATO-style unit symbol */}
      <path d={`M${x - w / 2} ${y - h / 2} L${x + w / 2} ${y + h / 2} M${x + w / 2} ${y - h / 2} L${x - w / 2} ${y + h / 2}`} stroke={color} strokeWidth={2} opacity={ghost ? 0.5 : 0.7} strokeDasharray={ghost ? "8 8" : undefined} />
      <text x={x} y={y - h / 2 - 16} textAnchor="middle" fill={ghost ? color : "#fff"} style={{ font: `700 ${30 * scale}px ${mono}`, letterSpacing: "0.06em" }}>
        {label}
      </text>
    </g>
  );
};

const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const PhantomDivisions: React.FC<SceneProps> = (ctx) => {
  const { props, media, accent, palette, facts, durationInFrames } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, ["swap", "cross"] as const, "swap");
  const map = media[props.media as string] as ResolvedMap | null | undefined;
  const proj = map && map.type === "map" ? projector(map) : null;
  const labels = [facts.ga_viersen_div_a, facts.ga_viersen_div_b].map((f) => `${f?.value ?? ""}TH`);

  const ease = (t0: number, t1: number) => interpolate(frame, [durationInFrames * t0, durationInFrames * t1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });

  const overlay = proj ? (() => {
    const P = (ll: LonLat) => proj(ll);
    const els: React.ReactNode[] = [];
    // Rivers again, brighter than the base map, so the Rhine reads.
    if (map?.layers.rivers) els.push(<path key="riv" d={map.layers.rivers} fill="none" stroke={accent} strokeOpacity={0.6} strokeWidth={2.4 / ZOOM} style={{ filter: `drop-shadow(0 0 4px ${accent})` }} />);
    const rl = P(RHINE_LABEL);
    els.push(
      <text key="rhine" x={rl[0]} y={rl[1]} textAnchor="middle" fill={colors.textMuted} style={{ font: `500 24px ${mono}`, letterSpacing: "0.4em" }}>
        RHINE
      </text>,
    );
    if (phase === "swap") {
      // b04: real markers on the ghost spots → go dark → slide north; ghosts fade in behind.
      const appear = spring({ frame: frame - 4, fps, config: { damping: 16, stiffness: 140 } });
      const dark = ease(0.42, 0.62);
      const slide = ease(0.5, 0.86);
      const ghost = ease(0.62, 0.9);
      GHOST.forEach((g, i) => {
        const gp = P(g);
        els.push(<Chevron key={`g${i}`} x={gp[0]} y={gp[1]} label={labels[i]} color={accent} ghost opacity={ghost} />);
        const pos = lerp(gp, P(STAGED[i]), slide);
        els.push(<Chevron key={`r${i}`} x={pos[0]} y={pos[1]} label={labels[i]} color={dark > 0.5 ? colors.textMuted : accent} ghost={dark > 0.5} opacity={appear * (1 - 0.55 * dark)} />);
      });
    } else {
      // b05: ghosts stay put (and get targeted); the real divisions cross the Rhine.
      const cross = ease(0.3, 0.75);
      const arrows = ease(0.1, 0.45);
      GHOST.forEach((g, i) => {
        const gp = P(g);
        els.push(<Chevron key={`g${i}`} x={gp[0]} y={gp[1]} label={labels[i]} color={accent} ghost />);
        const from = P(GERMANS[i]);
        const tip = lerp(from, [gp[0] + 70, gp[1]], arrows);
        els.push(
          <g key={`a${i}`} opacity={arrows > 0 ? 1 : 0}>
            <line x1={from[0]} y1={from[1]} x2={tip[0]} y2={tip[1]} stroke={palette.hot} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${palette.hot})` }} />
            <path d={`M${tip[0]} ${tip[1]} l22 -14 l0 28 Z`} fill={palette.hot} />
          </g>,
        );
        const pos = lerp(P(STAGED[i]), P(ACROSS[i]), cross);
        els.push(<Chevron key={`r${i}`} x={pos[0]} y={pos[1]} label={labels[i]} color="#ffffff" opacity={0.55 + 0.45 * cross} />);
      });
    }
    return els;
  })() : null;

  const z = ZOOM * interpolate(frame, [0, durationInFrames], phase === "swap" ? [1.0, 1.05] : [1.05, 1.1]);
  const [ox, oy] = proj ? proj(PIVOT) : [540, 860];
  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ transform: `translate(${540 - ox}px, ${860 - oy}px) scale(${z})`, transformOrigin: `${ox}px ${oy}px` }}>
        <GeoMap {...ctx} props={{ media: props.media as string, zoom: [1, 1], labels: false, credit: false }} />
        {map ? (
          <svg width={map.width} height={map.height} style={{ position: "absolute", inset: 0 }}>
            {overlay}
          </svg>
        ) : null}
      </AbsoluteFill>
      {map ? <div style={{ position: "absolute", left: 64, top: px(zones.focal[0]) - 6, font: `500 16px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted, opacity: 0.7 }}>{map.credit.toUpperCase()}</div> : null}
      {/* dark-of-night grade over the swap */}
      {phase === "swap" ? <AbsoluteFill style={{ background: colors.base, opacity: 0.35 * ease(0.42, 0.62), pointerEvents: "none" }} /> : null}
    </AbsoluteFill>
  );
};

export default PhantomDivisions;
