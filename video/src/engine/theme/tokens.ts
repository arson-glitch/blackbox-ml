export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;

export const colors = {
  base: "#07080C",
  textActive: "#FFFFFF",
  textMuted: "#7A7A85",
  cool: "#3FE0FF",
  coolSoft: "#9CEBFF",
  hot: "#FF2E4D",
  amber: "#FFB020",
} as const;

/** Vertical bands as fractions of frame height (agreed safe-zone layout). */
export const zones = {
  headline: [0.12, 0.28],
  focal: [0.28, 0.62],
  stat: [0.56, 0.74],
  atmosphere: [0.74, 1.0],
} as const;

/** Regions covered by platform UI on Reels / TikTok / Shorts. */
export const platformUi = {
  topTabs: 0.08, // fraction of height
  bottomCaption: 0.26, // fraction of height
  rightRailPx: 140,
  rightRailBand: [0.45, 0.86],
} as const;

export const gutterPx = 64;

/** Horizontal centre of the area that avoids the right-hand button rail. */
export const safeCenterX = (gutterPx + (WIDTH - platformUi.rightRailPx)) / 2;

export const px = (fraction: number) => fraction * HEIGHT;
