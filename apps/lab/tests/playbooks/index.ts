import type { Playbook } from "./types";
import { x29 } from "./002-unstable-fighter-jets";
import { ghostArmy } from "./003-ghost-army";
import { taipei101 } from "./004-taipei-101";
import { quartzWatch } from "./005-quartz-watch";

/** Every lesson must have a playbook; the audit fails for a lesson without one. */
export const PLAYBOOKS: Record<string, Playbook> = {
  "002-unstable-fighter-jets": x29,
  "003-ghost-army": ghostArmy,
  "004-taipei-101": taipei101,
  "005-quartz-watch": quartzWatch,
};
