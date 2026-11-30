/**
 * Shared shot maths for EP5's photo scenes. Every photo is drawn `place`d by MediaBackdrop
 * (its focus point at the safe centre line, frame height y, scaled about that point), so a
 * photo point (u, v) can be found in the frame and graphics can sit on the subject.
 * Photo points below were read off each file (u across, v down, 0..1).
 */
import type { ResolvedImage } from "@blackbox/schema";
import { px, safeCenterX } from "@engine";

/** The circuit loop the can morphs into (b10) and the sine unrolls from (b11): one shape across the cut. */
export const LOOP = { cx: safeCenterX, cy: px(0.45), r: 300 };

export type Shot = { place: [number, number]; focus: [number, number] };

/** Where photo point (u, v) lands for a placed shot at zoom z (EP4's mapping). */
export const toFrame = (m: Pick<ResolvedImage, "width" | "height">, s: Shot, z: number, u: number, v: number) => {
  const h = px(s.place[1]);
  const w = (h * m.width) / m.height;
  const [fx, fy] = s.focus;
  return { x: safeCenterX + (u - fx) * w * z, y: px(s.place[0]) + (v - fy) * h * z, scale: (h / m.height) * z };
};

/** Mister rf's crystal (portrait): the fork's tines, its body and the can. */
export const CRYSTAL = {
  tineL: [0.6, 0.3] as const,
  tineR: [0.8, 0.36] as const,
  tips: [0.78, 0.12] as const,
  body: [0.5, 0.55] as const,
  can: [0.25, 0.86] as const,
};

/** Chameri watch (portrait): dial centre and the case radius (fraction of width). */
export const WATCH = { centre: [0.5, 0.497] as const, caseR: 0.27, dialR: 0.24 };

/** Garitzko movement (landscape): crystal can, chip/circuit, the stepper motor's coil. */
export const MOVEMENT = { can: [0.578, 0.555] as const, chip: [0.6, 0.43] as const, coil: [0.43, 0.39] as const };

/** Marrison's clock (Electronics, 1931): the dial and the works behind glass. */
export const MARRISON = { dial: [0.31, 0.51] as const, works: [0.64, 0.66] as const, dome: [0.44, 0.17] as const };

/** The frame-0 claim line (the hook card and the loop-back frames). Numbers come from facts. */
export const claimLine = (freq: string) => `A quartz watch crystal usually vibrates ${freq} times a second.`;
