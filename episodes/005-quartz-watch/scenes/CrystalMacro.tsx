import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ResolvedImage } from "@blackbox/schema";
import { colors, ComparisonBars, EndCard, factText, gutterPx, HeroStatCounter, MediaBackdrop, mono, numText, PerspectiveLabel, pick, platformUi, px, sans, WIDTH, zones, type SceneProps } from "@engine";
import { claimLine, CRYSTAL, toFrame, type Shot } from "./shots";

/**
 * Mister rf's macro of a 32,768 Hz tuning-fork crystal (CC BY-SA 4.0). Frames with text or
 * graphics over it are an adaptation, shared CC BY-SA 4.0 (caption.md, LICENSES, end card).
 *
 *   hook    (b01) FRAME 0: huge 32,768 + the claim line on a dark plate, fully on at frame 0; "TINE" labels
 *   pushin  (b02) spring push-in on the tines; 2.5D QUARTZ / TUNING FORK labels; the number shrinks to a corner
 *   count   (b06) the corner number flies to centre into the counter (beat `stat`); 32,768 ticks vs one tick
 *   usually (b07) counter locked; "USUALLY · NIST" underline draws in; bars hold
 *   never   (b38) back to the macro; "IT NEVER KNEW" label
 *   end     (b39) counter rolls 1 → 32,768, then the BlackBox mark + credits; the last frames return to frame 0
 */
const PHASES = ["hook", "pushin", "count", "usually", "never", "end"] as const;
type Phase = (typeof PHASES)[number];

const SHOT: Shot = { place: [0.5, 1.0], focus: [0.55, 0.45] };
const PUSH: Shot = { place: [0.5, 1.0], focus: [0.66, 0.3] };

/** Credits for the photos the video uses (and only those). */
const CREDITS = ["Mister rf · CC BY-SA 4.0 · adapted", "Chribbe76 · public domain", "Garitzko · public domain", "Francis Flinch · CC0", "Electronics, 1931 · public domain"];

const NUM_TOP = px(zones.stat[0]) - 210;
const NUM_SIZE = 196;
/** The corner the number parks in after the push-in (b02 → b06). */
const CORNER = { x: gutterPx, y: px(zones.stat[1]) - 120, s: 0.34 };

/** The frame-0 composition: the verified number, big, and the claim line on a dark plate. */
export const HookPlate: React.FC<{ freq: string; accent: string; numScale?: number; numX?: number; numY?: number; plate?: number }> = ({ freq, accent, numScale = 1, numX = gutterPx, numY = NUM_TOP, plate = 1 }) => (
  <>
    <div
      style={{
        position: "absolute",
        left: numX,
        top: numY,
        transform: `scale(${numScale})`,
        transformOrigin: "0 0",
        font: `800 ${NUM_SIZE}px ${mono}`,
        lineHeight: 1,
        letterSpacing: "-0.04em",
        color: colors.textActive,
        textShadow: `0 4px 30px ${colors.base}, 0 0 44px ${accent}77`,
        whiteSpace: "nowrap",
      }}
    >
      {freq}
    </div>
    <div
      style={{
        position: "absolute",
        left: gutterPx - 16,
        top: NUM_TOP + NUM_SIZE + 14,
        width: WIDTH - gutterPx - platformUi.rightRailPx + 16,
        padding: "16px 20px",
        background: `${colors.base}e8`,
        borderLeft: `6px solid ${accent}`,
        font: `700 46px/1.22 ${sans}`,
        color: colors.textActive,
        opacity: plate,
        boxSizing: "border-box",
      }}
    >
      {claimLine(freq)}
    </div>
  </>
);

const CrystalMacro: React.FC<SceneProps<{ media: string; phase?: string }>> = (ctx) => {
  const { props, media, accent, facts, words, durationInFrames, speechFrame, emphasisFrame } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase: Phase = pick(props.phase, PHASES, "hook");
  const m = media[props.media] as ResolvedImage | null | undefined;
  const freqFact = facts.quartz_freq;
  const freqValue = freqFact?.value ?? 0;
  const freq = factText(freqFact);
  const stages = facts.divider_stages?.value ?? 0;
  const one = numText(freqValue / 2 ** stages); // 32,768 ÷ 2^15 = 1, computed from the facts

  // Camera per phase (the beat's Drift adds slow pan/roll on top).
  const push = spring({ frame: frame - 2, fps, config: { damping: 22, stiffness: 90 } });
  const shot = phase === "pushin" ? PUSH : SHOT;
  const zoom =
    phase === "pushin"
      ? 1 + 0.6 * push
      : phase === "count" || phase === "usually"
        ? interpolate(frame, [0, durationInFrames], [1.12, 1.16])
        : phase === "never"
          ? interpolate(frame, [0, durationInFrames], [1.06, 1.0])
          : interpolate(frame, [0, durationInFrames], [1.0, 1.05], { easing: Easing.inOut(Easing.sin) });
  const P = (uv: readonly [number, number]) => (m ? toFrame(m, shot, zoom, uv[0], uv[1]) : { x: 0, y: 0, scale: 1 });

  // End: counter after the first word, card after the last word; the final frames return to frame 0 (loop).
  // The card waits until the last word has fully finished (its end, not its start) plus a beat.
  const lastWord = words.length ? words[words.length - 1]!.endFrame + 8 : durationInFrames * 0.5;
  const card = interpolate(frame, [lastWord, lastWord + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const loopBack = phase === "end" && frame >= durationInFrames - 6;

  const shrink = phase === "pushin" ? interpolate(frame, [Math.max(4, speechFrame + 6), Math.max(14, speechFrame + 16)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) }) : 0;
  const fly = phase === "count" ? interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) }) : 0;
  const underline = phase === "usually" ? interpolate(frame, [2, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <MediaBackdrop {...ctx} props={{ media: props.media, place: shot.place, focus: shot.focus, zoom: [zoom, zoom], grade: 0.32 }} />

      {/* 2.5D labels lying on the fork, inside the beat's drift so they track the photo */}
      {m && phase === "hook" ? (
        <>
          <PerspectiveLabel x={P(CRYSTAL.tineL).x} y={P(CRYSTAL.tineL).y} text="TINE" accent={accent} instant rx={14} ry={-26} />
          <PerspectiveLabel x={P(CRYSTAL.tineR).x - 40} y={P(CRYSTAL.tineR).y + 70} text="TINE" accent={accent} instant rx={14} ry={-26} />
        </>
      ) : null}
      {m && phase === "pushin" ? (
        <>
          <PerspectiveLabel x={P(CRYSTAL.tineL).x - 60} y={Math.max(px(0.33), P(CRYSTAL.tineL).y)} text="QUARTZ" accent={accent} at={3} rx={16} ry={-22} />
          <PerspectiveLabel x={Math.min(560, P(CRYSTAL.body).x)} y={Math.min(px(0.5), P(CRYSTAL.body).y)} text="TUNING FORK" accent={accent} at={Math.max(6, emphasisFrame - 4)} rx={12} ry={-28} />
        </>
      ) : null}
      {m && phase === "never" ? (
        <>
          <PerspectiveLabel x={P(CRYSTAL.tineL).x - 40} y={P(CRYSTAL.tineL).y} text="QUARTZ" accent={accent} instant rx={14} ry={-26} />
          <PerspectiveLabel x={gutterPx + 60} y={px(0.5)} text="IT NEVER KNEW" accent={accent} at={Math.max(4, emphasisFrame - 2)} rx={10} ry={-20} size={44} />
        </>
      ) : null}

      {/* the number: frame 0 → corner (b02) → flies into the counter (b06) */}
      {phase === "hook" ? <HookPlate freq={freq} accent={accent} /> : null}
      {phase === "pushin" ? (
        <HookPlate
          freq={freq}
          accent={accent}
          numScale={1 - (1 - CORNER.s) * shrink}
          numX={gutterPx + (CORNER.x - gutterPx) * shrink}
          numY={NUM_TOP + (CORNER.y - NUM_TOP) * shrink}
          plate={1 - interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" })}
        />
      ) : null}
      {phase === "count" && fly < 1 ? (
        <div
          style={{
            position: "absolute",
            left: CORNER.x + (gutterPx - CORNER.x) * fly,
            top: CORNER.y + (px(zones.stat[0]) - CORNER.y) * fly,
            transform: `scale(${CORNER.s + (0.9 - CORNER.s) * fly})`,
            transformOrigin: "0 0",
            opacity: 1 - fly * 0.7,
            font: `800 ${NUM_SIZE}px ${mono}`,
            lineHeight: 1,
            letterSpacing: "-0.04em",
            color: colors.textActive,
            whiteSpace: "nowrap",
          }}
        >
          {freq}
        </div>
      ) : null}

      {/* comparison within a second of the number: 32,768 hair-thin ticks vs one tick */}
      {phase === "count" || phase === "usually" ? (
        <ComparisonBars
          x={gutterPx}
          y={px(0.36)}
          width={WIDTH - gutterPx - platformUi.rightRailPx - 20}
          labels={[`${freq} PER SECOND`, `${one} TICK A SECOND`]}
          accent={accent}
          mode="ticks"
          at={phase === "count" ? 6 : -30}
        />
      ) : null}

      {/* b07: the counter stays locked; "usually · NIST" underline */}
      {phase === "usually" ? (
        <>
          <HeroStatCounter value={freqValue} label="per second" source="NIST · usually" start={-60} countFrames={1} accent={accent} />
          <div style={{ position: "absolute", left: gutterPx, top: px(0.5), font: `800 56px ${mono}`, letterSpacing: "0.12em", color: colors.textActive, textShadow: `0 0 20px ${colors.base}` }}>
            USUALLY · NIST
            <div style={{ height: 8, marginTop: 8, width: `${underline * 100}%`, background: accent, boxShadow: `0 0 18px ${accent}` }} />
          </div>
        </>
      ) : null}

      {/* b39: 1 → 32,768, then the card; the last frames are frame 0 again */}
      {phase === "end" ? (
        <>
          <AbsoluteFill style={{ opacity: 1 - card }}>
            <HeroStatCounter value={freqValue} from={freqValue / 2 ** stages} label="per second" source="NIST · usually" start={Math.max(2, speechFrame)} countFrames={34} accent={accent} />
          </AbsoluteFill>
          <EndCard accent={accent} opacity={card} creditsOpacity={interpolate(frame, [lastWord + 6, lastWord + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} credits={CREDITS} note="Diagrams: BlackBox illustration" />
        </>
      ) : null}
      {loopBack ? (
        <AbsoluteFill>
          <MediaBackdrop {...ctx} props={{ media: props.media, place: SHOT.place, focus: SHOT.focus, zoom: [1, 1], grade: 0.32 }} />
          <HookPlate freq={freq} accent={accent} />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

export default CrystalMacro;
