/**
 * "The People Who Taught a Crystal to Count": the Lab post (package.md §4, verbatim).
 * Literal text may not contain digits (bb lint --lab): every number is F.ref / F.derived
 * (years stay written as words, as the package wrote them). Model names "GP350" and "Beta 1"
 * are names, not numbers. Photos are episode.yaml media with scope: lab, shown unmodified.
 */
import { q, type Article } from "@lab/kit";
import { F, type ImageId } from "./facts";

const img = (image: ImageId, alt: string) => ({ kind: "figure" as const, image, alt });

export const article: Article = {
  title: "The People Who Taught a Crystal to Count",
  blocks: [
    img("crystal", "A tiny quartz tuning fork, out of its can: two pale, flat tines rising from a metal base against a blue background, with a red scale bar in the corner."),
    {
      kind: "p",
      text: q`Inside a quartz watch is a sliver of crystal shaped like a tiny tuning fork. According to NIST, it usually vibrates ${F.ref("quartz_freq", { unit: "" })} times a second. It has no idea what a second is. Getting from that blur to one calm tick took decades and a handful of people.`,
    },

    { kind: "heading", text: "The crystal's trick" },
    {
      kind: "p",
      text: q`In the year eighteen eighty, the brothers Pierre and Jacques Curie showed that some crystals produce an electrical charge when you squeeze them. A year later they showed the reverse: apply a charge, and the crystal "would physically strain and change its shape." That two-way link lets a circuit keep a crystal vibrating at a steady rate.`,
    },

    { kind: "heading", text: "The first quartz clock" },
    {
      kind: "p",
      text: q`At Bell Telephone Laboratories in New York, Warren Marrison was working on frequency standards for radio, alongside his supervisor and colleague Joseph W. Horton. Quartz was steady, but it was fast. The National Inventors Hall of Fame puts the problem plainly: "there was no way of counting and displaying the number of vibrations as the frequency was too high."`,
    },
    {
      kind: "p",
      text: q`Marrison's answer was to divide the frequency electronically until it was slow enough to drive a motor. In October of the year nineteen twenty-seven, he and Horton described a clock controlled by a ${F.ref("marrison_crystal")} quartz crystal. NIST's Michael Lombardi calls it "the first published account of a quartz clock." Marrison later described his divider as a "reducing gear," and his refined clock kept time to within ${F.ref("marrison_accuracy", { unit: "seconds a day" })}. Horton moved to General Radio in the year nineteen twenty-eight, the company that sold the first commercial quartz clocks.`,
    },
    { kind: "p", text: q`These were lab instruments, paired with quartz standards that "often filled large equipment racks."` },
    img("marrison_clock", "An old black-and-white photograph of Marrison's quartz clock: a dark wooden cabinet with a round clock face on its side, a glass dome on top, and valves and apparatus behind a glass panel."),

    { kind: "heading", text: "Shrinking it to a wrist" },
    {
      kind: "p",
      text: q`Between the years nineteen fifty-five and nineteen sixty-nine, seven programs set out to build a quartz watch. In Neuchâtel, Switzerland, engineer Armin Frei of the Centre Electronique Horloger built a miniature oscillator and chose ${F.ref("frei_freq")}. It's a power of two, so ${F.ref("frei_stages", { unit: "" })} simple halving stages land exactly on one pulse per second. Their Beta 1 prototype, assembled in July of the year nineteen sixty-seven, "qualifies as the first quartz watch," Lombardi writes.`,
    },
    {
      kind: "p",
      text: q`Japan reached the shops first. At Suwa Seikosha, a Seiko Group company, a team led by Tsuneya Nakamura spent ten years on the problem. Their Seiko Quartz-Astron went on sale in Tokyo on Christmas Day of the year nineteen sixty-nine, the first quartz wristwatch sold to the public. It also ran at ${F.ref("astron_freq")}, used a quartz tuning fork, and was accurate to within five seconds a month. It cost $${F.ref("astron_price", { unit: "" })}.`,
    },
    img("astron", "The Seiko Astron from the German Clock Museum's collection: a gold wristwatch with a plain dial and slim hands."),

    { kind: "heading", text: q`Where ${F.ref("quartz_freq", { unit: "" })} comes from` },
    {
      kind: "p",
      text: q`According to Lombardi, by the year nineteen seventy-two Girard-Perregaux's GP350 movement ran at ${F.ref("quartz_freq")} with a ${F.ref("divider_stages", { unit: "" })}-stage divider, and "the ${F.ref("quartz_freq", { group: false })} frequency became the standard for the quartz watch industry."`,
    },
    {
      kind: "p",
      text: q`${F.ref("quartz_freq", { unit: "" })} is two multiplied by itself fifteen times. Halve it fifteen times, through ${F.derived("quartz_freq", 1 / 2, { unit: "" })}, ${F.derived("quartz_freq", 1 / 4, { unit: "" })}, ${F.derived("quartz_freq", 1 / 8, { unit: "" })} and down, and you reach exactly one. Each pulse moves the second hand one step.`,
    },
    {
      kind: "p",
      text: q`Why start so high? NIST explains that dividing a high frequency down makes a clock more accurate. If a watch crystal is a tenth of a hertz off, the watch drifts by "roughly, ${F.ref("drift_watch", { unit: "seconds per day" })}." A pendulum clock off by the same amount would be wrong by a second every ten seconds.`,
    },
    img("movement", "The back of a cheap quartz watch, opened: a round movement holding a coin battery, a copper-wound coil, a green circuit with a chip, and a small silver crystal can."),
    { kind: "try", text: "Try the halving machine above" },
    {
      kind: "p",
      text: q`Open a cheap quartz watch today and you'll find the same cast: a crystal, a chip that counts, and a coil that steps the hands. The crystal still doesn't know what a second is. It just needed people who knew how to count it.`,
    },
  ],
};
