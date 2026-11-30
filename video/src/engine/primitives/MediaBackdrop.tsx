import type { ResolvedImage } from "@blackbox/schema";
import { Video } from "@remotion/media";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { mono } from "../theme/fonts";
import { colors, gutterPx, platformUi, px, safeCenterX, WIDTH, zones } from "../theme/tokens";
import type { SceneProps } from "../types";

type Props = {
  media: string;
  label?: string;
  focus?: [number, number];
  zoom?: [number, number];
  grade?: number;
  /**
   * Optional placement instead of full-bleed cover: [y, h] as frame fractions. The
   * photo is drawn h of the frame tall and moved so its `focus` point sits at frame
   * height y (on the safe centre line). For landscape photos whose subject would
   * otherwise fall under the scrims.
   */
  place?: [number, number];
  /** With `place`: fill the frame behind the photo with a dark, blurred copy of itself (small or landscape photos). */
  fill?: boolean;
};

/** Corner brackets around a rectangle (the engine's lock-on motif, frame-sized). */
const Brackets: React.FC<{ x: number; y: number; w: number; h: number; color: string; on: number }> = ({ x, y, w, h, color, on }) => {
  const arm = 46;
  const inset = (1 - on) * 40;
  const c = (cx: number, cy: number, dx: number, dy: number) => (
    <path d={`M${cx} ${cy + dy * arm} L${cx} ${cy} L${cx + dx * arm} ${cy}`} fill="none" stroke={color} strokeWidth={4} style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
  );
  return (
    <svg width={WIDTH} height={px(1)} style={{ position: "absolute", inset: 0, opacity: on }}>
      {c(x - inset, y - inset, 1, 1)}
      {c(x + w + inset, y - inset, -1, 1)}
      {c(x - inset, y + h + inset, 1, -1)}
      {c(x + w + inset, y + h + inset, -1, -1)}
    </svg>
  );
};

/**
 * A real photo or clip under the engine's dark cinematic grade: desaturated,
 * crushed, tinted to the current accent, slow Ken Burns push, HUD brackets and
 * an on-screen credit. Props: media · label · focus [x,y] 0..1 · zoom [from,to] · grade 0..1
 */
export const MediaBackdrop: React.FC<SceneProps<Props>> = ({ props, media, accent, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = media[props.media] as ResolvedImage | null | undefined;
  if (!m || m.type === undefined || (m.type !== "photo" && m.type !== "footage")) {
    return (
      <AbsoluteFill style={{ background: colors.base, alignItems: "center", justifyContent: "center", color: colors.textMuted, font: "600 30px monospace" }}>
        media "{props.media}" not fetched — run bb assets
      </AbsoluteFill>
    );
  }
  const [fx, fy] = props.focus ?? [0.5, 0.45];
  const [z0, z1] = props.zoom ?? [1.06, 1.2];
  const z = interpolate(frame, [0, durationInFrames], [z0, z1], { easing: Easing.inOut(Easing.sin) });
  const grade = props.grade ?? 1;
  const on = spring({ frame: frame - 4, fps, config: { damping: 16, stiffness: 140 } });

  const placed = props.place && m.width && m.height ? (() => {
    const h = px(props.place[1]);
    const w = (h * m.width) / m.height;
    return { position: "absolute", width: w, height: h, left: safeCenterX - fx * w, top: px(props.place[0]) - fy * h } as React.CSSProperties;
  })() : null;
  const mediaStyle: React.CSSProperties = {
    ...(placed ?? { width: "100%", height: "100%", objectFit: "cover", objectPosition: `${fx * 100}% ${fy * 100}%` }),
    transform: `scale(${z})`,
    transformOrigin: `${fx * 100}% ${fy * 100}%`,
    filter: `grayscale(${0.85 * grade}) contrast(${1 + 0.4 * grade}) brightness(${1 - 0.22 * grade})`,
  };

  const rect = { x: gutterPx, y: px(zones.focal[0]) + 20, w: WIDTH - gutterPx - platformUi.rightRailPx - gutterPx, h: px(zones.focal[1] - zones.focal[0]) - 60 };

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        {placed && props.fill && m.type === "photo" ? (
          <Img src={staticFile(m.src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${fx * 100}% ${fy * 100}%`, transform: "scale(1.2)", filter: "blur(38px) grayscale(0.7) brightness(0.42)" }} />
        ) : null}
        {m.type === "photo" ? <Img src={staticFile(m.src)} style={mediaStyle} /> : <Video src={staticFile(m.src)} muted style={mediaStyle} />}
      </AbsoluteFill>
      {/* accent tint, then shadows crushed toward the base colour */}
      <AbsoluteFill style={{ background: accent, mixBlendMode: "color", opacity: 0.55 * grade }} />
      <AbsoluteFill style={{ background: colors.base, mixBlendMode: "multiply", opacity: 0.12 * grade }} />
      {/* keep headline and stat zones legible */}
      <AbsoluteFill
        style={{
          // Dark at the headline, clear through the focal zone, then a firm scrim under the stat counter.
          background: `linear-gradient(to bottom, ${colors.base} 0%, ${colors.base}cc 12%, transparent 30%, transparent 44%, ${colors.base}e6 58%, ${colors.base} 76%, ${colors.base} 100%)`,
        }}
      />
      {/* faint scanlines */}
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0 1px, transparent 1px 4px)" }} />
      <Brackets {...rect} color={accent} on={on} />
      {props.label ? (
        <div style={{ position: "absolute", left: rect.x + 4, top: rect.y - 44, font: `500 22px ${mono}`, letterSpacing: "0.18em", color: accent, opacity: on }}>
          ◉ {props.label}
        </div>
      ) : null}
      <div style={{ position: "absolute", left: rect.x + 4, top: rect.y + 14, maxWidth: rect.w - 8, font: `500 16px ${mono}`, letterSpacing: "0.08em", color: colors.textMuted, opacity: 0.8 * on, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {m.credit.toUpperCase()}
      </div>
    </AbsoluteFill>
  );
};
