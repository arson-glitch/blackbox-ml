import { createFacts } from "@lab/kit";
import { FACTS } from "@lab/facts/002-unstable-fighter-jets";
import type { SimParams } from "./sim";

/** Verified facts for this lesson. F.ref("id") is the only way a number reaches the screen. */
export const F = createFacts(FACTS);

/** The simulation is parameterised by the same verified facts the video narrates. */
export const PARAMS: Pick<SimParams, "doubleTimeSec" | "controlRateHz"> = {
  doubleTimeSec: F.value("x29_time_to_double") / 1000,
  controlRateHz: F.value("x29_fcs_rate"),
};
