import type { MapLayer } from "./episode";

/** A fetched photo or clip, ready for the video package (src is under video/public). */
export type ResolvedImage = {
  type: "photo" | "footage";
  src: string;
  width: number;
  height: number;
  title: string;
  author: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
  provider: string;
  /** One-line on-screen credit. */
  credit: string;
};

/** A map pre-projected to frame pixels (1080×1920) so rendering is just SVG paths. */
export type ResolvedMap = {
  type: "map";
  width: number;
  height: number;
  layers: Partial<Record<MapLayer, string>>;
  points: { id: string; name: string; x: number; y: number }[];
  /** `pts`: the route sampled in frame pixels, for heads/packets that follow its bends. */
  routes: { id: string; d: string; from: [number, number]; to: [number, number]; pts: [number, number][] }[];
  /** Pixel centre of all points: the Ken Burns pivot. */
  center: [number, number];
  credit: string;
};

export type ResolvedMedia = ResolvedImage | ResolvedMap;

/** What `bb assets` records for each media id (assets/assets.lock.json). */
export type LockEntry = {
  specHash: string;
  file: string;
  fetchedAt: string;
} & (Omit<ResolvedImage, "src"> | { type: "map"; credit: string });
