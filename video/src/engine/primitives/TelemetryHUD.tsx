import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { mono } from "../theme/fonts";
import { colors, platformUi, px, WIDTH, zones } from "../theme/tokens";
import { CameraRig, Particles, Stage3D, Terrain } from "../three";
import { pick, type SceneProps } from "../types";

const CX = (WIDTH - platformUi.rightRailPx) / 2 + 20;
const CY = px((zones.focal[0] + zones.stat[0]) / 2);

/** Radar, crosshair and readouts. Usable alone (beat `hud: true`) or inside TelemetryHUD. */
export const HudOverlay: React.FC<{ accent: string; mode?: "radar" | "ledger"; seats?: number }> = ({ accent, mode = "radar", seats = 200 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const on = spring({ frame, fps, config: { damping: 20, stiffness: 120 } });
  const r = 250;
  const label: React.CSSProperties = { position: "absolute", font: `500 20px ${mono}`, letterSpacing: "0.14em", color: accent, opacity: 0.85 };
  const secs = frame / fps;
  return (
    <AbsoluteFill style={{ opacity: on }}>
      <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="sweep" cx="0" cy="0" r="1">
            <stop offset="0" stopColor={accent} stopOpacity="0.55" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        {mode === "radar" ? (
          <g transform={`translate(${CX} ${CY})`}>
            {[1, 0.66, 0.33].map((k) => (
              <circle key={k} r={r * k * on} fill="none" stroke={accent} strokeOpacity={0.35} strokeWidth={2} />
            ))}
            {Array.from({ length: 72 }, (_, i) => {
              const a = (i / 72) * Math.PI * 2;
              const l = i % 6 === 0 ? 18 : 8;
              return <line key={i} x1={Math.cos(a) * r} y1={Math.sin(a) * r} x2={Math.cos(a) * (r + l)} y2={Math.sin(a) * (r + l)} stroke={accent} strokeOpacity={0.5} strokeWidth={2} />;
            })}
            <g transform={`rotate(${frame * 5})`}>
              <path d={`M0 0 L${r} 0 A${r} ${r} 0 0 1 ${Math.cos(0.6) * r} ${Math.sin(0.6) * r} Z`} fill="url(#sweep)" />
              <line x1={0} y1={0} x2={r} y2={0} stroke={accent} strokeWidth={3} />
            </g>
            <line x1={-r - 60} y1={0} x2={-24} y2={0} stroke={accent} strokeOpacity={0.6} strokeWidth={2} />
            <line x1={24} y1={0} x2={r + 60} y2={0} stroke={accent} strokeOpacity={0.6} strokeWidth={2} />
            <line x1={0} y1={-r - 60} x2={0} y2={-24} stroke={accent} strokeOpacity={0.6} strokeWidth={2} />
            <line x1={0} y1={24} x2={0} y2={r + 60} stroke={accent} strokeOpacity={0.6} strokeWidth={2} />
            <circle r={6} fill="#fff" />
          </g>
        ) : (
          <g transform={`translate(${CX - 270} ${CY - 170})`}>
            {Array.from({ length: seats }, (_, i) => {
              const col = i % 20;
              const row = Math.floor(i / 20);
              const filled = frame > 6 + i * 0.22;
              return <rect key={i} x={col * 27} y={row * 34} width={20} height={26} rx={3} fill={filled ? accent : "none"} fillOpacity={filled ? 0.85 : 0} stroke={accent} strokeOpacity={0.4} strokeWidth={1.5} />;
            })}
          </g>
        )}
      </svg>
      <div style={{ ...label, left: 64, top: px(zones.focal[0]) + 10 }}>
        {mode === "radar" ? "CHI 41.88°N 87.63°W" : `${seats} SEATS · FIRST COME`}
      </div>
      <div style={{ ...label, left: 64, top: px(zones.focal[0]) + 40, color: colors.textMuted }}>
        T+{secs.toFixed(3).padStart(6, "0")}
      </div>
      <div style={{ ...label, right: platformUi.rightRailPx + 24, top: px(zones.focal[0]) + 10, textAlign: "right" }}>
        {mode === "radar" ? "→ NJ 40.58°N 74.23°W" : "5-YEAR LEASE"}
      </div>
      <div style={{ ...label, right: platformUi.rightRailPx + 24, top: px(zones.focal[0]) + 40, color: colors.textMuted, opacity: interpolate(frame % 30, [0, 15, 30], [1, 0.2, 1]) }}>
        ● LINK
      </div>
    </AbsoluteFill>
  );
};

/** HUD over a slow top-down terrain flyover. Props: mode: radar | ledger, seats. */
export const TelemetryHUD: React.FC<SceneProps> = ({ props, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const t = frame / Math.max(1, durationInFrames);
  const mode = pick(props.mode, ["radar", "ledger"] as const, "radar");
  const seats = typeof props.seats === "number" ? props.seats : 200;
  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={[Math.sin(t * 0.8) * 6, 60, 30 - t * 10]} lookAt={[0, 0, 0 - t * 10]} fov={45} />
        <Terrain accent={accent} glow={0.7} />
        <Particles frame={frame} color={accent} count={900} />
      </Stage3D>
      <AbsoluteFill style={{ background: "rgba(7,8,12,0.45)" }} />
      <HudOverlay accent={accent} mode={mode} seats={seats} />
    </AbsoluteFill>
  );
};
