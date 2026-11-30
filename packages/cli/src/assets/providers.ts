import type { PhotoMedia } from "@blackbox/schema";
import { env } from "../env";
import { getJson } from "./http";

export type Candidate = {
  provider: "wikimedia" | "pexels" | "unsplash";
  title: string;
  author: string;
  license: string;
  licenseUrl?: string;
  sourceUrl: string;
  fileUrl: string;
  width: number;
  height: number;
  ext: string;
  /** Called before downloading (Unsplash requires a download ping). */
  onDownload?: () => Promise<void>;
};

type Kind = "photo" | "footage";
type Spec = Omit<PhotoMedia, "type">;

/** Licences safe for a monetised channel with attribution: PD, CC0, CC BY, CC BY-SA. No NC / ND. */
const allowedLicense = (l: string) => /^(cc0|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i.test(l.trim()) && !/\b(nc|nd)\b/i.test(l);

/** Text of a Commons metadata field: hidden spans (e.g. a duplicated "Unknown author") dropped, tags removed. */
const stripHtml = (s = "") =>
  s
    .replace(/<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

type WikiPage = {
  title: string;
  index?: number;
  imageinfo?: {
    url: string;
    thumburl?: string;
    thumbwidth?: number;
    thumbheight?: number;
    width: number;
    height: number;
    mime: string;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string }>;
  }[];
};

const wikimedia = async (spec: Spec, kind: Kind): Promise<Candidate[]> => {
  const thumbWidth = kind === "photo" ? 2400 : undefined;
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    ...(thumbWidth ? { iiurlwidth: String(thumbWidth) } : {}),
    ...(spec.file
      ? { titles: spec.file }
      : { generator: "search", gsrnamespace: "6", gsrlimit: "30", gsrsearch: kind === "photo" ? `${spec.query} filetype:bitmap` : `${spec.query} filetype:video` }),
  });
  const data = await getJson<{ query?: { pages?: Record<string, WikiPage> } }>(`https://commons.wikimedia.org/w/api.php?${params}`);
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out: Candidate[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const okMime = kind === "photo" ? /^image\/(jpeg|png)$/.test(ii.mime) : /^video\/(webm|mp4)$/.test(ii.mime);
    const meta = ii.extmetadata ?? {};
    const license = stripHtml(meta.LicenseShortName?.value);
    if (!okMime || ii.width < spec.minWidth || !allowedLicense(license)) continue;
    // Real-world imagery only: skip maps, diagrams, logos and scans when searching.
    if (!spec.file && /\b(map|diagram|chart|logo|plan|schematic|graph|scan|drawing|engraving)\b/i.test(p.title)) continue;
    const useThumb = kind === "photo" && ii.thumburl && ii.width > (thumbWidth ?? 0);
    out.push({
      provider: "wikimedia",
      title: p.title.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""),
      author: stripHtml(meta.Artist?.value) || "Unknown",
      license,
      licenseUrl: stripHtml(meta.LicenseUrl?.value) || undefined,
      sourceUrl: ii.descriptionurl,
      fileUrl: useThumb ? ii.thumburl! : ii.url,
      width: useThumb ? ii.thumbwidth! : ii.width,
      height: useThumb ? ii.thumbheight! : ii.height,
      ext: kind === "photo" ? (ii.mime === "image/png" ? "png" : "jpg") : ii.mime === "video/mp4" ? "mp4" : "webm",
    });
  }
  return out;
};

const pexels = async (spec: Spec, kind: Kind): Promise<Candidate[]> => {
  const key = env("PEXELS_API_KEY");
  if (!key) return [];
  const q = encodeURIComponent(spec.query);
  if (kind === "photo") {
    type R = { photos: { url: string; photographer: string; width: number; height: number; alt: string; src: { original: string; large2x: string } }[] };
    const r = await getJson<R>(`https://api.pexels.com/v1/search?query=${q}&per_page=15`, { Authorization: key });
    return r.photos
      .filter((p) => p.width >= spec.minWidth)
      .map((p) => ({ provider: "pexels", title: p.alt || spec.query, author: p.photographer, license: "Pexels License", licenseUrl: "https://www.pexels.com/license/", sourceUrl: p.url, fileUrl: p.src.original, width: p.width, height: p.height, ext: "jpg" }));
  }
  type V = { videos: { url: string; user: { name: string }; video_files: { link: string; width: number; height: number; file_type: string }[] }[] };
  const r = await getJson<V>(`https://api.pexels.com/videos/search?query=${q}&per_page=15`, { Authorization: key });
  return r.videos.flatMap((v) => {
    const f = v.video_files.filter((x) => x.file_type === "video/mp4" && x.width >= spec.minWidth).sort((a, b) => a.width - b.width)[0];
    return f ? [{ provider: "pexels" as const, title: spec.query, author: v.user.name, license: "Pexels License", licenseUrl: "https://www.pexels.com/license/", sourceUrl: v.url, fileUrl: f.link, width: f.width, height: f.height, ext: "mp4" }] : [];
  });
};

const unsplash = async (spec: Spec, kind: Kind): Promise<Candidate[]> => {
  const key = env("UNSPLASH_ACCESS_KEY");
  if (!key || kind !== "photo") return [];
  type R = { results: { width: number; height: number; alt_description: string | null; user: { name: string }; links: { html: string; download_location: string }; urls: { raw: string } }[] };
  const r = await getJson<R>(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(spec.query)}&per_page=15`, { Authorization: `Client-ID ${key}` });
  return r.results
    .filter((p) => p.width >= spec.minWidth)
    .map((p) => ({
      provider: "unsplash",
      title: p.alt_description ?? spec.query,
      author: p.user.name,
      license: "Unsplash License",
      licenseUrl: "https://unsplash.com/license",
      sourceUrl: p.links.html,
      fileUrl: `${p.urls.raw}&w=2400&fm=jpg&q=85`,
      width: 2400,
      height: Math.round((2400 * p.height) / p.width),
      ext: "jpg",
      // Unsplash API guidelines: trigger the download endpoint when a photo is used.
      onDownload: async () => void (await getJson(`${p.links.download_location}`, { Authorization: `Client-ID ${key}` })),
    }));
};

const PROVIDERS = { wikimedia, pexels, unsplash };

/** Ranked candidates from the preferred source, then each fallback that has a key. */
export const findCandidates = async (spec: Spec, kind: Kind) => {
  for (const name of [spec.source, ...spec.fallback.filter((f) => f !== spec.source)]) {
    const found = await PROVIDERS[name](spec, kind);
    if (found.length > spec.pick) return { provider: name, candidates: found };
  }
  return { provider: null, candidates: [] as Candidate[] };
};
