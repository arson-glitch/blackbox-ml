export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Web Share sheet on phones; clipboard copy everywhere else. */
export const shareResult = async (text: string, url: string): Promise<ShareOutcome> => {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text, url });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
      // fall through to copy (e.g. in-app browsers that expose share but refuse it)
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
};
