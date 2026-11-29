/**
 * Names that contain digits but make no numeric claim, so the number rules skip them:
 * model designations ("X-29", "YF-16", "M-4") and proper names like "Taipei 101".
 * One list for narration lint, `bb lint --lab` and the Lab's DOM audit.
 */
export const NAMED_NUMBERS_SOURCE = String.raw`\b(?:[A-Z]{1,3}-\d+[A-Z]?|T(?:aipei|AIPEI) 101)\b`;

export const namedNumbers = () => new RegExp(NAMED_NUMBERS_SOURCE, "g");

/** The text with digit-bearing names removed (replaced by a space). */
export const stripNames = (s: string) => s.replace(namedNumbers(), " ");
