import { AbsoluteFill } from "remotion";

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.75 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      background: `radial-gradient(ellipse 75% 60% at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,${strength}) 100%)`,
    }}
  />
);

/** Soft coloured "volumetric" glow behind the 3D layer. */
export const LightBloom: React.FC<{ color: string; y?: number; size?: number; opacity?: number }> = ({
  color,
  y = 0.45,
  size = 70,
  opacity = 0.35,
}) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      opacity,
      mixBlendMode: "screen",
      background: `radial-gradient(ellipse ${size}% ${size * 0.6}% at 50% ${y * 100}%, ${color} 0%, rgba(0,0,0,0) 70%)`,
    }}
  />
);
