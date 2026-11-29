/** The hub's lead slot: the newest episode (cards are sorted newest first) that has a lesson. */
export const featuredCard = <T extends { lesson: unknown }>(cards: readonly T[]): T | undefined => cards.find((c) => c.lesson);
