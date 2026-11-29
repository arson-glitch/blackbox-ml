import { describe, expect, it } from "vitest";
import { featuredCard } from "./featured";

const card = (slug: string, lesson: boolean) => ({ slug, lesson: lesson ? { title: slug, href: `/lab/${slug}/` } : null });

describe("hub featured slot", () => {
  it("picks the newest episode that has a lesson (cards are newest first)", () => {
    expect(featuredCard([card("005-x", false), card("004-y", true), card("003-z", true)])?.slug).toBe("004-y");
  });
  it("is empty when no episode has a lesson", () => {
    expect(featuredCard([card("001-a", false)])).toBeUndefined();
  });
});
