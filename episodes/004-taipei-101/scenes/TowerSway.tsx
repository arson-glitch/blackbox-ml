import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, gutterPx, mono, px, zones, type SceneProps } from "@engine";

/**
 * b01: Jason Zhang's CC0 low-angle exterior with an exaggerated, slow sway about the base
 * (the real tower moves far less), a "DESIGNED TO SWAY" tag (fully on from frame 0, so the
 * frozen first frame already says what the video is about), and a gold point near the top
 * swinging out of step with the tower: the ball the episode is about.
 */
const TowerSway: React.FC<SceneProps<{ media: string }>> = ({ props, media, accent, facts, durationInFrames }) => {
  const mass = facts.tmd_mass?.value; // verified: 660 metric tons
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = media[props.media] as ResolvedImage | null | undefined;
  const t = frame / fps;
  const period = 2.6; // seconds per sway, exaggerated and slow
  const w = (2 * Math.PI) / period;
  const grow = interpolate(frame, [0, fps * 1.2], [0.35, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const lean = 1.6 * grow * Math.sin(w * t); // degrees
  const ball = 1.6 * grow * Math.sin(w * t - Math.PI / 2); // lags by a quarter cycle
  const push = interpolate(frame, [0, durationInFrames], [1.08, 1.16]);
  const dot = spring({ frame: frame - 8, fps, config: { damping: 18, stiffness: 140 } });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base, overflow: "hidden" }}>
      {m ? (
        <AbsoluteFill style={{ transform: `rotate(${lean}deg) scale(${push})`, transformOrigin: "50% 100%" }}>
          <Img
            src={staticFile(m.src)}
            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "40% 30%", filter: "grayscale(0.55) contrast(1.25) brightness(0.72)" }}
          />
          <AbsoluteFill style={{ background: accent, mixBlendMode: "color", opacity: 0.25 }} />
          {/* the ball, high in the tower, swinging out of step */}
          <div
            style={{
              position: "absolute",
              left: 452 + ball * 26,
              top: px(0.33),
              width: 30,
              height: 30,
              borderRadius: "50%",
              background: "#E8C25A",
              boxShadow: "0 0 26px #E8C25A, 0 0 60px #E8C25A88",
              opacity: dot,
            }}
          />
        </AbsoluteFill>
      ) : null}
      {/* scrims keep headline + atmosphere zones legible */}
      <AbsoluteFill style={{ background: `linear-gradient(to bottom, ${colors.base} 0%, ${colors.base}aa 14%, transparent 32%, transparent 60%, ${colors.base}dd 78%, ${colors.base} 100%)` }} />
      {/* the verified mass, big, from frame 0 */}
      {mass ? (
        <div
          style={{
            position: "absolute",
            left: gutterPx,
            top: px(zones.stat[0]) - 190,
            font: `800 200px ${mono}`,
            lineHeight: 1,
            letterSpacing: "-0.02em",
            color: "#FFFFFF",
            textShadow: `0 4px 30px ${colors.base}, 0 0 40px ${accent}66`,
            transform: `rotate(${-lean * 0.5}deg)`,
          }}
        >
          {mass}
          <span style={{ fontSize: "0.55em", marginLeft: 14 }}>T</span>
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: gutterPx,
          top: px(zones.stat[0]) + 40,
          padding: "14px 22px",
          background: `${colors.base}E6`,
          border: `3px solid ${accent}`,
          font: `800 54px ${mono}`,
          letterSpacing: "0.16em",
          color: accent,
          textShadow: `0 0 20px ${accent}88`,
          transform: `rotate(${-lean * 0.5}deg)`,
        }}
      >
        DESIGNED TO SWAY
      </div>
      {m ? (
        <div style={{ position: "absolute", left: gutterPx, top: px(zones.stat[0]) + 150, font: `500 18px ${mono}`, letterSpacing: "0.08em", color: colors.textMuted, opacity: 0.85 * dot }}>
          {m.credit.toUpperCase()} · SWAY EXAGGERATED
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export default TowerSway;
