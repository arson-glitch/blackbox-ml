import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, factText, gutterPx, MediaBackdrop, mono, pick, platformUi, px, sans, WIDTH, zones, type SceneProps } from "@engine";
import { MARRISON, type Shot } from "./shots";

/**
 * Marrison's quartz crystal clock, from Electronics (McGraw-Hill), May 1931: public domain in
 * the US. Small and landscape, so it is placed over a blurred copy of itself.
 *   bell  (b14) whips in; slow push on the dial; BELL LABS tag on the emphasis
 *   names (b15) lower third "Warren Marrison & J.W. Horton"; pan from the dial to the works
 *   stamp (b16) rack-sized → wrist comparison (drawn silhouettes, no numbers), then the
 *               "1927 · FIRST QUARTZ CLOCK" stamp slams on at "1927"
 */
const PHASES = ["bell", "names", "stamp"] as const;

const PLACE: [number, number] = [0.46, 0.5];

const Tag: React.FC<{ text: string; on: number; accent: string; top: number; size?: number }> = ({ text, on, accent, top, size = 58 }) => (
  <div
    style={{
      position: "absolute",
      left: gutterPx,
      top,
      padding: "10px 22px",
      background: `${colors.base}e6`,
      border: `3px solid ${accent}`,
      font: `800 ${size}px ${mono}`,
      letterSpacing: "0.14em",
      color: accent,
      textShadow: `0 0 18px ${accent}88`,
      opacity: on,
      transform: `scale(${0.8 + 0.2 * on})`,
      transformOrigin: "0 50%",
      whiteSpace: "nowrap",
    }}
  >
    {text}
  </div>
);

const MarrisonClock: React.FC<SceneProps<{ media: string; phase?: string }>> = (ctx) => {
  const { props, accent, facts, emphasisFrame, speechFrame, durationInFrames } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase = pick(props.phase, PHASES, "bell");
  const p = interpolate(frame, [0, durationInFrames], [0, 1], { easing: Easing.inOut(Easing.sin) });

  const shot: Shot & { zoom: number } =
    phase === "bell"
      ? { place: PLACE, focus: [0.42, 0.45], zoom: 1.0 + 0.1 * p }
      : phase === "names"
        ? { place: PLACE, focus: [MARRISON.dial[0] + (MARRISON.works[0] - MARRISON.dial[0]) * p, MARRISON.dial[1] + (MARRISON.works[1] - MARRISON.dial[1]) * p], zoom: 1.35 }
        : { place: PLACE, focus: [0.46, 0.5], zoom: 1.04 + 0.04 * p };

  const pop = (at: number) => spring({ frame: frame - at, fps, config: { damping: 13, stiffness: 190 } });
  const year = factText(facts.marrison_year);
  const stampAt = Math.max(8, emphasisFrame - 1);
  const slam = spring({ frame: frame - stampAt, fps, config: { damping: 11, stiffness: 300, mass: 0.7 } });
  const shake = frame >= stampAt && frame < stampAt + 6 ? Math.sin((frame - stampAt) * 3.1) * (6 - (frame - stampAt)) * 2.4 : 0;
  const rack = phase === "stamp" ? interpolate(frame, [speechFrame, speechFrame + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const toWrist = phase === "stamp" ? interpolate(frame, [speechFrame + 10, speechFrame + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }) : 0;

  const cmpTop = px(zones.stat[0]) - 10;
  const right = WIDTH - platformUi.rightRailPx - 30;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base, transform: `translate(${shake}px, ${-shake * 0.6}px)` }}>
      <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [shot.zoom, shot.zoom], grade: 0.3, fill: true, label: phase === "bell" ? "BELL TELEPHONE LABORATORIES" : undefined }} />

      {phase === "bell" ? <Tag text="BELL LABS" on={pop(Math.max(3, emphasisFrame - 2))} accent={accent} top={px(zones.stat[0]) + 30} size={72} /> : null}

      {phase === "names" ? (
        <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 10, transform: `translateX(${(1 - pop(Math.max(1, speechFrame - 2))) * -700}px)` }}>
          <div style={{ width: 10, height: 150, background: accent, position: "absolute", left: -26, top: 6, boxShadow: `0 0 16px ${accent}` }} />
          <div style={{ font: `800 64px/1.1 ${sans}`, color: colors.textActive, textShadow: `0 2px 20px ${colors.base}` }}>Warren Marrison</div>
          <div style={{ font: `800 64px/1.1 ${sans}`, color: colors.textActive, textShadow: `0 2px 20px ${colors.base}`, opacity: pop(Math.max(6, emphasisFrame)) }}>& J.W. Horton</div>
          <div style={{ font: `500 26px ${mono}`, letterSpacing: "0.12em", color: accent, marginTop: 12 }}>BELL TELEPHONE LABORATORIES</div>
        </div>
      ) : null}

      {phase === "stamp" ? (
        <>
          {/* early quartz clocks: rack-sized equipment → today's wrist (silhouettes, not to scale) */}
          <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, opacity: rack * (1 - slam * 0.75) }}>
            <g stroke={colors.textActive} strokeWidth={4} fill={`${colors.base}cc`}>
              <rect x={gutterPx} y={cmpTop} width={180} height={300} />
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <rect key={k} x={gutterPx + 16} y={cmpTop + 16 + k * 46} width={148} height={34} stroke={`${accent}aa`} />
              ))}
            </g>
            <path d={`M${gutterPx + 220} ${cmpTop + 150} h${170 * toWrist}`} stroke={accent} strokeWidth={6} markerEnd="url(#ep5-arrowhead)" style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />
            <defs>
              <marker id="ep5-arrowhead" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={4} markerHeight={4} orient="auto">
                <path d="M0 0 L10 5 L0 10 z" fill={accent} />
              </marker>
            </defs>
            <g opacity={toWrist} stroke={accent} strokeWidth={5} fill="none" style={{ filter: `drop-shadow(0 0 10px ${accent})` }}>
              <rect x={gutterPx + 440} y={cmpTop + 70} width={60} height={160} rx={14} />
              <circle cx={gutterPx + 470} cy={cmpTop + 150} r={52} fill={`${colors.base}ee`} />
              <line x1={gutterPx + 470} y1={cmpTop + 150} x2={gutterPx + 470} y2={cmpTop + 112} />
            </g>
          </svg>
          <div style={{ position: "absolute", left: gutterPx, top: cmpTop + 316, font: `500 24px ${mono}`, letterSpacing: "0.1em", color: colors.textMuted, opacity: rack * (1 - slam) }}>
            RACK-SIZED EQUIPMENT → WRIST · NOT TO SCALE
          </div>
          {/* the stamp */}
          <div
            style={{
              position: "absolute",
              left: gutterPx,
              width: right - gutterPx,
              top: px(0.5),
              textAlign: "center",
              opacity: slam > 0.01 ? 1 : 0,
              transform: `rotate(-7deg) scale(${1.6 - 0.6 * slam})`,
              padding: "18px 10px",
              border: `8px solid ${colors.textActive}`,
              background: `${colors.base}d9`,
              color: colors.textActive,
              boxShadow: `0 0 40px ${accent}55`,
            }}
          >
            <div style={{ font: `800 150px/1 ${mono}`, letterSpacing: "0.02em" }}>{year}</div>
            <div style={{ font: `800 46px ${mono}`, letterSpacing: "0.16em", color: accent, marginTop: 10 }}>FIRST QUARTZ CLOCK</div>
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};

export default MarrisonClock;
