import * as THREE from "three";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, colors, hot, mono, mulberry32, Particles, pick, px, Stage3D, type SceneProps } from "@engine";
import { useJet, useProjector, type V3 } from "./jet";

const CAM = { pos: [0, 0.6, 19] as V3, look: [0, 0.6, 0] as V3, fov: 30 };
const JET_Y = 1.4;
const DIVERGE_Y = 0.25; // a 40° nose-up stays clear of the headline, the body clear of the stat zone
const T2 = 120; // ms, time to double (fact x29_time_to_double)
const HUMAN = 213; // ms, low end of mean simple reaction time (fact human_reaction)
const HZ = 40; // control commands per second (fact x29_fcs_rate)

const label = (color: string, size = 22): React.CSSProperties => ({ font: `500 ${size}px ${mono}`, letterSpacing: "0.16em", color });

const Jet: React.FC<{ pitch: number; accent: string; opacity?: number; y?: number; scale?: number }> = ({ pitch, accent, opacity = 1, y = JET_Y, scale = 0.8 }) => {
  const geo = useJet("x29");
  return (
    <group position={[0, y, 0]} rotation={[0, 0.32, pitch]} scale={scale}>
      <lineSegments geometry={geo}>
        <lineBasicMaterial color={hot(accent, 1.6)} toneMapped={false} transparent opacity={opacity} />
      </lineSegments>
    </group>
  );
};

/** Pitch doubling 5° → 10° → 20° → 40°, in labelled slow motion. */
const Diverge: React.FC<SceneProps> = ({ accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const project = useProjector(CAM.pos, CAM.look, CAM.fov);
  const steps = [5, 10, 20, 40];
  const stepLen = Math.max(8, Math.floor((durationInFrames - 10) / 4.3));
  const k = Math.min(steps.length - 1, Math.max(0, Math.floor((frame - 6) / stepLen)));
  const s = spring({ frame: frame - 6 - k * stepLen, fps, config: { damping: 12, stiffness: 240, mass: 0.5 } });
  const deg = k === 0 ? steps[0] * s : steps[k - 1] + (steps[k] - steps[k - 1]) * s;
  const slowmo = Math.round(stepLen / fps / (T2 / 1000));

  const c = project(new THREE.Vector3(0, DIVERGE_Y, 0));
  const r = 170;
  const a = (deg * Math.PI) / 180;
  const nx = c.x + Math.cos(a) * (r + 120);
  const ny = c.y - Math.sin(a) * (r + 120);
  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={CAM.pos} lookAt={CAM.look} fov={CAM.fov} />
        <Jet pitch={a} accent={accent} y={DIVERGE_Y} scale={0.5} />
        <Particles frame={frame} color={accent} count={500} bounds={[40, -4, 10, 10, 40]} size={0.08} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <line x1={40} y1={c.y} x2={1000} y2={c.y} stroke={colors.textMuted} strokeOpacity={0.5} strokeDasharray="8 10" strokeWidth={2} />
        <line x1={c.x} y1={c.y} x2={nx} y2={ny} stroke={accent} strokeWidth={3} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
        <path d={`M${c.x + r} ${c.y} A${r} ${r} 0 0 0 ${c.x + Math.cos(a) * r} ${c.y - Math.sin(a) * r}`} fill="none" stroke={accent} strokeWidth={5} style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />
        <text x={c.x + r + 26} y={c.y - 24} fill={colors.textActive} style={{ font: `800 64px ${mono}` }}>
          {Math.round(deg)}°
        </text>
      </svg>
      <div style={{ position: "absolute", left: 64, top: px(0.3), ...label(accent) }}>◉ PITCH DIVERGENCE · UNCONTROLLED</div>
      <div style={{ position: "absolute", left: 64, top: px(0.3) + 34, ...label(colors.textMuted, 20) }}>
        t = {k * T2} ms · SLOW-MO ×{slowmo} · ILLUSTRATIVE
      </div>
    </AbsoluteFill>
  );
};

/** One clock: the aircraft doubles at 120 ms, again at 240 ms; the pilot reacts at 213 ms. */
const Race: React.FC<SceneProps> = ({ accent, durationInFrames, speechFrame }) => {
  const frame = useCurrentFrame();
  const span = 260;
  const start = Math.max(4, speechFrame - 2);
  const ms = interpolate(frame, [start, start + Math.max(30, durationInFrames * 0.8)], [0, span], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const x0 = 96;
  const x1 = 900;
  const X = (t: number) => x0 + ((x1 - x0) * t) / span;
  const rows = [
    { y: px(0.36), name: "X-29 · UNCONTROLLED", color: accent, events: [{ t: T2, text: "×2" }, { t: 2 * T2, text: "×4" }] },
    { y: px(0.46), name: "PILOT · REACTION", color: colors.textActive, events: [{ t: HUMAN, text: "REACTS" }] },
  ];
  const pitch = (5 * Math.pow(2, ms / T2) * Math.PI) / 180;
  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={CAM.pos} lookAt={CAM.look} fov={CAM.fov} />
        <Jet pitch={Math.min(pitch, 0.9)} accent={accent} opacity={0.35} y={3.2} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {[0, 120, 213, 240].map((t) => (
          <g key={t}>
            <line x1={X(t)} y1={px(0.33)} x2={X(t)} y2={px(0.5)} stroke={colors.textMuted} strokeOpacity={0.3} strokeDasharray="4 6" />
            <text x={X(t)} y={t === HUMAN ? px(0.33) - 12 : px(0.52)} textAnchor="middle" fill={t === HUMAN ? colors.textActive : colors.textMuted} style={{ font: `500 20px ${mono}` }}>
              {t} ms
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const end = i === 1 ? Math.min(ms, HUMAN) : ms;
          return (
            <g key={r.name}>
              <text x={x0} y={r.y - 30} fill={r.color} style={{ font: `500 22px ${mono}`, letterSpacing: "0.16em" }}>
                {r.name}
              </text>
              <rect x={x0} y={r.y - 8} width={x1 - x0} height={16} rx={8} fill={colors.textMuted} opacity={0.18} />
              <rect x={x0} y={r.y - 8} width={Math.max(0, X(end) - x0)} height={16} rx={8} fill={r.color} style={{ filter: `drop-shadow(0 0 10px ${r.color})` }} />
              {r.events.map((e) =>
                ms >= e.t ? (
                  <g key={e.text}>
                    <circle cx={X(e.t)} cy={r.y} r={13} fill="#fff" style={{ filter: `drop-shadow(0 0 12px ${r.color})` }} />
                    <text x={X(e.t)} y={r.y + 48} textAnchor="middle" fill={r.color} style={{ font: `800 30px ${mono}` }}>
                      {e.text}
                    </text>
                  </g>
                ) : null,
              )}
            </g>
          );
        })}
      </svg>
      <div style={{ position: "absolute", left: x0, top: px(0.3), ...label(accent) }}>◉ ONE CLOCK · REAL TIME, SLOWED</div>
      {ms >= HUMAN ? <div style={{ position: "absolute", right: 140 + 24, top: px(0.3), ...label(colors.textActive) }}>TOO LATE</div> : null}
    </AbsoluteFill>
  );
};

/** Triplex digital channels voting 2-of-3 at 40 Hz, analog backups on standby. */
const Vote: React.FC<SceneProps> = ({ accent, palette }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const cycle = Math.floor(t * HZ);
  const base = 0.4 * Math.sin(cycle * 0.31) + 0.15 * Math.sin(cycle * 0.87);
  const rand = mulberry32(500 + cycle);
  const ch = [0, 1, 2].map(() => base + (rand() - 0.5) * 0.02);
  const fmt = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}°`;
  const on = spring({ frame, fps, config: { damping: 18 } });
  const boxW = 250;
  const xs = [80, 415, 750].map((x) => x - 20);
  const yBox = px(0.31);
  const yVote = px(0.43);
  const tapeY = px(0.505);
  const tapeX0 = 96;
  const tapeW = 820;
  const pxPerS = tapeW / 0.5; // show half a second of the 40 Hz clock
  return (
    <AbsoluteFill>
      <Stage3D>
        <CameraRig position={CAM.pos} lookAt={CAM.look} fov={CAM.fov} />
        <Jet pitch={0.01 * Math.sin(frame * 0.9)} accent={accent} opacity={0.25} y={2.6} />
      </Stage3D>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: on }}>
        {xs.map((x, i) => (
          <g key={i}>
            <rect x={x} y={yBox} width={boxW} height={110} rx={10} fill={`${colors.base}cc`} stroke={accent} strokeWidth={2.5} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
            <text x={x + 18} y={yBox + 34} fill={colors.textMuted} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>
              DIGITAL {"ABC"[i]}
            </text>
            <text x={x + 18} y={yBox + 86} fill={colors.textActive} style={{ font: `800 40px ${mono}` }}>
              {fmt(ch[i])}
            </text>
            <line x1={x + boxW / 2} y1={yBox + 110} x2={540} y2={yVote} stroke={accent} strokeOpacity={0.6} strokeWidth={2} />
          </g>
        ))}
        <rect x={360} y={yVote} width={360} height={84} rx={10} fill={accent} opacity={0.18} />
        <rect x={360} y={yVote} width={360} height={84} rx={10} fill="none" stroke={accent} strokeWidth={3} />
        <text x={540} y={yVote + 54} textAnchor="middle" fill={colors.textActive} style={{ font: `800 34px ${mono}`, letterSpacing: "0.08em" }}>
          VOTE 2/3 ✓ {fmt((ch[0] + ch[1] + ch[2]) / 3)}
        </text>
        {/* 40 Hz clock tape: one tick per command */}
        <line x1={tapeX0} y1={tapeY} x2={tapeX0 + tapeW} y2={tapeY} stroke={colors.textMuted} strokeOpacity={0.4} />
        {Array.from({ length: 24 }, (_, i) => {
          const tickT = (cycle - 20 + i) / HZ;
          const x = tapeX0 + tapeW - (t - tickT) * pxPerS;
          if (x < tapeX0 || x > tapeX0 + tapeW) return null;
          const fresh = cycle - 20 + i === cycle;
          return <line key={i} x1={x} y1={tapeY - (fresh ? 26 : 16)} x2={x} y2={tapeY + (fresh ? 26 : 16)} stroke={fresh ? "#fff" : accent} strokeWidth={fresh ? 4 : 2.5} />;
        })}
        <text x={tapeX0} y={tapeY - 34} fill={accent} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>
          {HZ} Hz · CMD #{String(cycle).padStart(5, "0")}
        </text>
        <text x={tapeX0} y={tapeY + 56} fill={palette.amber} opacity={0.75} style={{ font: `500 20px ${mono}`, letterSpacing: "0.14em" }}>
          ANALOG BACKUP ×3 · STANDBY
        </text>
      </svg>
      <div style={{ position: "absolute", left: 64, top: px(0.28), ...label(accent) }}>◉ TRIPLEX FLIGHT CONTROL · SIMULATED</div>
    </AbsoluteFill>
  );
};

/**
 * Episode 002 twist: the X-29's instability.
 *   phase "diverge" | "race" | "vote"
 */
const PitchDivergence: React.FC<SceneProps> = (p) => {
  const phase = pick(p.props.phase, ["diverge", "race", "vote"] as const, "diverge");
  return phase === "diverge" ? <Diverge {...p} /> : phase === "race" ? <Race {...p} /> : <Vote {...p} />;
};

export default PitchDivergence;
