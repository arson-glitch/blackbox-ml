/** Build-time view of everything the hub needs, assembled from the manifest, the channel file and episode metadata. */
import channelJson from "../../content/channel.json";
import manifestJson from "../../content/episodes.json";
import { LabChannel, LabManifest } from "@blackbox/schema";
import { EPISODES } from "../generated/facts/index";
import { lessonsAtBuild } from "./lessons";

export { featuredCard } from "./featured";

export const channel = LabChannel.parse(channelJson);

const BUTTONDOWN_EMBED = "https://buttondown.com/api/emails/embed-subscribe/";
let warnedNewsletter = false;

/**
 * Where the signup form posts, or null while content/channel.json has no Buttondown username
 * (TODO: set the Buttondown username). Warns once per build when it's unset.
 */
export const newsletterAction = (): string | null => {
  const user = channel.newsletter.buttondownUsername.trim();
  if (user) return BUTTONDOWN_EMBED + encodeURIComponent(user);
  if (!warnedNewsletter) {
    warnedNewsletter = true;
    console.warn("[lab] newsletter: content/channel.json newsletter.buttondownUsername is empty; the signup box renders with a disabled button.");
  }
  return null;
};

export type Card = {
  slug: string;
  number: string;
  title: string;
  /** Verified facts backing the numbers in the title (checked by bb lab sync / lint). */
  titleFacts: readonly string[];
  publishedAt: string;
  cover: string | null;
  watch: string | null;
  lesson: { title: string; href: string } | null;
};

export const cards = (): Card[] => {
  const lessons = lessonsAtBuild();
  return LabManifest.parse(manifestJson)
    .episodes.map((e) => {
      const ep = EPISODES[e.slug as keyof typeof EPISODES];
      if (!ep) throw new Error(`Lab manifest lists ${e.slug}, but episodes/${e.slug} doesn't exist`);
      const links: { instagram?: string; youtube?: string; tiktok?: string } = ep.EPISODE.links;
      const lesson = lessons.get(e.slug);
      return {
        slug: e.slug,
        number: e.slug.slice(0, 3),
        title: ep.EPISODE.title,
        titleFacts: ep.EPISODE.titleFacts,
        publishedAt: e.publishedAt,
        cover: e.cover,
        watch: links.instagram ?? links.youtube ?? links.tiktok ?? null,
        lesson: lesson ? { title: lesson.title, href: `/lab/${e.slug}/` } : null,
      };
    })
    .sort((a, b) => b.slug.localeCompare(a.slug));
};

export const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
