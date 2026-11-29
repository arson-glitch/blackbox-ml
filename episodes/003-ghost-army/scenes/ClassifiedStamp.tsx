import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, mono, mulberry32, px, safeCenterX, zones, type SceneProps } from "@engine";

/** b06: a blank file cover; CLASSIFIED slams on as the word is spoken, with impact shake, then holds. */
const ClassifiedStamp: React.FC<SceneProps> = ({ accent, emphasisFrame, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hit = Math.max(6, emphasisFrame - 3);
  const drop = spring({ frame: frame - (hit - 5), fps, config: { damping: 11, stiffness: 320, mass: 0.6 } });
  const shake = frame >= hit ? Math.exp(-(frame - hit) / 4) * 14 : 0;
  const rand = mulberry32(frame);
  const dx = (rand() - 0.5) * shake;
  const dy = (rand() - 0.5) * shake;
  const appear = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const drift = interpolate(frame, [0, durationInFrames], [1.0, 1.04]);

  const w = 700;
  const h = 520;
  const top = px(zones.focal[0]) + 60;
  const left = safeCenterX - w / 2;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${drift})`, transformOrigin: "50% 45%" }}>
        {/* folder tab + cover */}
        <div style={{ position: "absolute", left: left + 40, top: top - 44, width: 240, height: 50, background: "#1A1712", borderRadius: "10px 10px 0 0", opacity: appear }} />
        <div
          style={{
            position: "absolute",
            left,
            top,
            width: w,
            height: h,
            borderRadius: 8,
            opacity: appear,
            transform: `translateY(${(1 - appear) * 40}px)`,
            background: "linear-gradient(160deg, #24201A, #15130F)",
            boxShadow: "0 30px 80px #000c",
            overflow: "hidden",
          }}
        >
          {/* paper grain */}
          <div style={{ position: "absolute", inset: 0, opacity: 0.22, backgroundImage: "repeating-linear-gradient(17deg, #ffffff10 0 1px, transparent 1px 3px), repeating-linear-gradient(-71deg, #00000030 0 1px, transparent 1px 4px)" }} />
          <div style={{ position: "absolute", left: 50, top: 60, font: `500 24px ${mono}`, letterSpacing: "0.2em", color: "#8C8373" }}>SUBJECT: GHOST ARMY</div>
          {[120, 160, 200, 240].map((y, i) => (
            <div key={y} style={{ position: "absolute", left: 50, top: y, width: 600 - i * 90, height: 14, background: "#0A0907", opacity: 0.85 }} />
          ))}
          {/* the stamp */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 330,
              transform: `translate(-50%, -50%) rotate(-9deg) scale(${frame < hit - 5 ? 0 : 2.4 - 1.4 * drop})`,
              opacity: frame < hit - 5 ? 0 : Math.min(1, drop * 1.4),
              padding: "14px 34px",
              border: `7px solid ${accent}`,
              borderRadius: 8,
              font: `800 92px ${mono}`,
              letterSpacing: "0.08em",
              color: accent,
              textShadow: `0 0 24px ${accent}88`,
              boxShadow: `0 0 40px ${accent}44, inset 0 0 30px ${accent}33`,
              mixBlendMode: "screen",
            }}
          >
            CLASSIFIED
          </div>
        </div>
      </AbsoluteFill>
      {/* impact flash */}
      <AbsoluteFill style={{ background: accent, opacity: frame >= hit ? 0.18 * Math.exp(-(frame - hit) / 3) : 0 }} />
    </AbsoluteFill>
  );
};

export default ClassifiedStamp;
