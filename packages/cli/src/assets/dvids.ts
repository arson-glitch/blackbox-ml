import { USER_AGENT } from "./http";

/**
 * Manual import from DVIDS (dvidshub.net), the U.S. military's media hub.
 * Only accepts an image that DVIDS itself marks PUBLIC DOMAIN *and* whose caption
 * credits a U.S. military photographer ("U.S. Army photo by …"): i.e. a work of
 * the U.S. Government. Anything else (restricted, contractor, third-party) is refused.
 */
export type DvidsImage = {
  provider: "dvids";
  title: string;
  author: string;
  license: string;
  sourceUrl: string;
  fileUrl: string;
  width: number;
  height: number;
  ext: "jpg";
  caption: string;
};

const BRANCH = "U\\.S\\. (?:Army|Navy|Air Force|Marine Corps|Space Force|Coast Guard|Army National Guard|Air National Guard)";
const CREDIT = new RegExp(`\\((${BRANCH})(?: Reserve)? photo by ([^)]+?)\\)`);

const unescape = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

export const importDvids = async (id: number, minWidth: number): Promise<DvidsImage> => {
  const pageUrl = `https://www.dvidshub.net/image/${id}`;
  const res = await fetch(pageUrl, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`DVIDS ${id}: page → ${res.status}`);
  const html = await res.text();
  const meta = (p: string) => unescape(html.match(new RegExp(`property="og:${p}" content="([^"]*)"`))?.[1] ?? "");

  const title = meta("title");
  const caption = meta("description");
  const canonical = meta("url") || res.url;
  if (!title) throw new Error(`DVIDS ${id}: no image metadata (wrong id?)`);

  // Licence gate 1: DVIDS's own rights block must say PUBLIC DOMAIN.
  if (!/PUBLIC DOMAIN/.test(html)) throw new Error(`DVIDS ${id}: not marked PUBLIC DOMAIN on DVIDS — refusing (restricted or not a U.S. Government work)`);
  // Licence gate 2: the caption must credit a U.S. military photographer.
  const credit = caption.match(CREDIT);
  if (!credit) throw new Error(`DVIDS ${id}: caption has no "U.S. <branch> photo by …" credit — refusing (may not be a U.S. Government work)`);
  const branch = credit[1];
  const photographer = credit[2].trim();

  const res2 = html.match(/Resolution:\s*(?:<[^>]+>\s*)*(\d+)x(\d+)/);
  const [ow, oh] = res2 ? [Number(res2[1]), Number(res2[2])] : [0, 0];
  const big = html.match(new RegExp(`https://[a-z0-9.]+cloudfront\\.net/thumbs/photos/\\d+/${id}/2000w_q95\\.jpg`))?.[0];
  if (!big) throw new Error(`DVIDS ${id}: no 2000px rendition found`);
  const width = Math.min(2000, ow || 2000);
  const height = ow ? Math.round((width * oh) / ow) : 0;
  if (width < minWidth) throw new Error(`DVIDS ${id}: ${width}px wide, below minWidth ${minWidth}`);

  return {
    provider: "dvids",
    title: `${title} (DVIDS ${id})`,
    author: photographer,
    license: `${branch} photo, public domain`,
    sourceUrl: canonical,
    fileUrl: big,
    width,
    height,
    ext: "jpg",
    caption,
  };
};
