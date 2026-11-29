import { createFacts } from "@lab/kit";
import { FACTS, IMAGES } from "@lab/facts/004-taipei-101";

/** Verified facts for this lesson. F.ref("id") is the only way a number reaches the screen. */
export const F = createFacts(FACTS);

/** Lab-scoped, credited images (episode.yaml media with scope: lab). */
export type ImageId = keyof typeof IMAGES;
