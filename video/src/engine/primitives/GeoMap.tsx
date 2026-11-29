import type { MapLayer, ResolvedMap } from "@blackbox/schema";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono } from "../theme/fonts";
import { colors, px, zones } from "../theme/tokens";
import { pick, type SceneProps } from "../types";

type Props = {
  media: string;
  route?: string;
  highlight?: MapLayer;
  state?: "live" | "dimmed";
  zoom?: [number, number];
  labels?: boolean;
  /** Stream signal packets along the route once drawn. */
  pulse?: boolean;
  /** Fraction of the beat spent drawing the route (default 0.55). */
  drawFrac?: number;
  /** Draw the data credit (default true). Off when a wrapping scene zooms the map and draws its own. */
  credit?: boolean;
};

/** Point at fraction t of a polyline's length. */
const along = (pts: [number, number][], t: number): [number, number] => {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let d = Math.max(0, Math.min(1, t)) * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
    }
    d -= seg[i];
  }
  return pts[pts.length - 1];
};

const LayerPath: React.FC<{ d?: string; style: React.SVGProps<SVGPathElement> }> = ({ d, style }) => (d ? <path d={d} {...style} /> : null);

/** Endpoint marker: pulsing ring, dot, reticle brackets and a mono label. */
const Marker: React.FC<{ x: number; y: number; name: string; accent: string; delay: number; align: "start" | "end" }> = ({ x, y, name, accent, delay, align }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const on = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 160 } });
  const pulse = ((frame - delay) % 45) / 45;
  const b = 22 + (1 - on) * 30;
  const arm = 10;
  const corners = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  return (
    <g opacity={on}>
      <circle cx={x} cy={y} r={8 + pulse * 34} fill="none" stroke={accent} strokeWidth={2} opacity={1 - pulse} />
      <circle cx={x} cy={y} r={7} fill="#fff" style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
      {corners.map(([sx, sy], i) => (
        <path key={i} d={`M${x + sx * b} ${y + sy * (b - arm)} L${x + sx * b} ${y + sy * b} L${x + sx * (b - arm)} ${y + sy * b}`} fill="none" stroke={accent} strokeWidth={3} />
      ))}
      <text x={x + (align === "start" ? -b : b)} y={y + b + 34} textAnchor={align} fill={colors.textActive} style={{ font: `500 22px ${mono}`, letterSpacing: "0.12em" }}>
        {name.toUpperCase()}
      </text>
    </g>
  );
};

/**
 * Real geography (pre-projected Natural Earth paths) in the engine's dark
 * grade, with a glowing route drawn between endpoints. Props:
 *   media (map id) · route (route id to draw) · highlight (layer to light up, e.g. railroads)
 *   state: live | dimmed · zoom: [from, to] Ken Burns scale · labels
 */
export const GeoMap: React.FC<SceneProps<Props>> = ({ props, media, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const map = media[props.media] as ResolvedMap | null | undefined;
  if (!map || map.type !== "map") {
    return (
      <AbsoluteFill style={{ background: colors.base, alignItems: "center", justifyContent: "center", color: colors.textMuted, font: "600 30px monospace" }}>
        map "{props.media}" not fetched — run bb assets
      </AbsoluteFill>
    );
  }
  const dimmed = pick(props.state, ["live", "dimmed"] as const, "live") === "dimmed";
  const [z0, z1] = props.zoom ?? [1.08, 1];
  const z = interpolate(frame, [0, durationInFrames], [z0, z1], { easing: Easing.inOut(Easing.cubic) });
  const [cx, cy] = map.center;
  const reveal = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const route = map.routes.find((r) => r.id === props.route);
  const draw = dimmed ? 1 : interpolate(frame, [8, Math.max(20, durationInFrames * (props.drawFrac ?? 0.55))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const routeColor = dimmed ? colors.textMuted : accent;
  const hl = props.highlight;
  const L = map.layers;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <svg width={map.width} height={map.height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="geo-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="geo-soft">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>
        <g transform={`translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`} opacity={reveal}>
          <LayerPath d={L.land} style={{ fill: "#0C0F16" }} />
          <LayerPath d={L.lakes} style={{ fill: "#040508", stroke: accent, strokeOpacity: 0.28, strokeWidth: 1.4 }} />
          <LayerPath d={L.coast} style={{ fill: "none", stroke: accent, strokeOpacity: 0.4, strokeWidth: 1.4 }} />
          <LayerPath d={L.rivers} style={{ fill: "none", stroke: accent, strokeOpacity: 0.16, strokeWidth: 1 }} />
          <LayerPath d={L.roads} style={{ fill: "none", stroke: "#1A2130", strokeWidth: 0.9 }} />
          <LayerPath d={L.states} style={{ fill: "none", stroke: "#2E3646", strokeWidth: 1.3, strokeDasharray: "7 6" }} />
          {/* city lights */}
          <LayerPath d={L.urban} style={{ fill: accent, opacity: 0.55, filter: "url(#geo-soft)" }} />
          <LayerPath d={L.urban} style={{ fill: "#ffffff", opacity: 0.18 }} />
          {hl === "railroads" ? (
            <>
              <LayerPath d={L.railroads} style={{ fill: "none", stroke: accent, strokeWidth: 5, opacity: 0.45, filter: "url(#geo-glow)" }} />
              <LayerPath d={L.railroads} style={{ fill: "none", stroke: accent, strokeWidth: 1.8, opacity: 0.95, strokeDasharray: "16 9", strokeDashoffset: -frame * 2 }} />
            </>
          ) : (
            <LayerPath d={L.railroads} style={{ fill: "none", stroke: "#2A3242", strokeWidth: 0.9 }} />
          )}
          {route ? (
            <>
              <path d={route.d} pathLength={1} fill="none" stroke={routeColor} strokeWidth={16} strokeLinecap="round" opacity={dimmed ? 0.15 : 0.7} filter="url(#geo-glow)" strokeDasharray="1 1" strokeDashoffset={1 - draw} />
              <path d={route.d} pathLength={1} fill="none" stroke={dimmed ? colors.textMuted : "#ffffff"} strokeWidth={4} strokeLinecap="round" opacity={dimmed ? 0.5 : 1} strokeDasharray="1 1" strokeDashoffset={1 - draw} style={{ filter: dimmed ? undefined : `drop-shadow(0 0 6px ${accent})` }} />
              {!dimmed && draw > 0 && draw < 1 ? (
                <circle cx={along(route.pts, draw)[0]} cy={along(route.pts, draw)[1]} r={9} fill="#fff" style={{ filter: `drop-shadow(0 0 14px ${accent})` }} />
              ) : null}
              {props.pulse && draw >= 1
                ? Array.from({ length: 4 }, (_, k) => {
                    const t = ((frame * 0.022 + k / 4) % 1 + 1) % 1;
                    const [hx, hy] = along(route.pts, t);
                    return <circle key={k} cx={hx} cy={hy} r={7} fill="#fff" opacity={Math.sin(t * Math.PI)} style={{ filter: `drop-shadow(0 0 12px ${accent}) drop-shadow(0 0 4px ${accent})` }} />;
                  })
                : null}
            </>
          ) : null}
        </g>
        {props.labels !== false
          ? map.points.map((p, i) => {
              const sx = cx + (p.x - cx) * z;
              const sy = cy + (p.y - cy) * z;
              return <Marker key={p.id} x={sx} y={sy} name={p.name} accent={dimmed ? colors.textMuted : accent} delay={4 + i * 6} align={sx < cx ? "start" : "end"} />;
            })
          : null}
      </svg>
      {props.credit === false ? null : <div style={{ position: "absolute", left: 64, top: px(zones.focal[0]) - 6, font: `500 16px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted, opacity: 0.7 }}>
        {map.credit.toUpperCase()}
      </div>}
    </AbsoluteFill>
  );
};
