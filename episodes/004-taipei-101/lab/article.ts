/**
 * "The golden ball that keeps Taipei 101 calm": the Lab post (package.md §4, verbatim).
 * Literal text may not contain digits (bb lint --lab): every number is F.ref(...), years included
 * (kind: year, so 2004 stays "2004"). Photos are episode.yaml media with scope: lab, shown unmodified;
 * the diagram is the simulator's own drawing, rendered to SVG at build time.
 */
import { q, type Article } from "@lab/kit";
import { F, type ImageId } from "./facts";

const img = (image: ImageId, alt: string, label?: string) => ({ kind: "figure" as const, image, alt, ...(label ? { label } : {}) });

export const article: Article = {
  title: "The golden ball that keeps Taipei 101 calm",
  blocks: [
    img("exterior", "Looking up at Taipei 101 from street level: a green-glass tower of stacked, flaring sections rising into a grey sky."),
    {
      kind: "p",
      text: q`Most of what holds a skyscraper up is hidden. Steel, concrete and bolts all sit behind glass. Taipei 101 breaks that rule with one part: a golden steel ball hanging near the top, and it's on display.`,
    },

    { kind: "heading", text: "The architect" },
    {
      kind: "p",
      text: q`Taipei 101 was designed by C.Y. Lee & Partners and completed in ${F.ref("t101_completed")}. It stands ${F.ref("t101_height", { unit: "meters" })} tall, with ${F.ref("t101_floors")} above ground. Lee's firm describes the idea simply: “With eight floors as a peak and structural entity, Taipei 101 marches upward by stacking peak on peak.” The repeating sections look a little like bamboo, which, according to the Skyscraper Museum, the architect says gives the tower “an ever-growing, resistant and flexible appearance.”`,
    },

    { kind: "heading", text: "The engineers" },
    {
      kind: "p",
      text: q`A tower that tall, in a city that sees typhoons and earthquakes, needs serious structure. Thornton Tomasetti says it provided the structural design concept, and that its engineers “worked with the architect and wind engineer to refine the building's exterior form to reduce the strain from wind forces.”`,
    },
    {
      kind: "p",
      text: q`The Taiwanese firm Evergreen Consulting Engineering explains the thinking behind the damper on its project page. The plan was a mass of steel plates “suspended by cables as simple pendulum from the ${F.ref("tmd_floor", { unit: "" })}nd floor.” They chose it because a passive system like this “is more reliable, requires minimum maintenance and is usually more economical” than an active one.`,
    },

    { kind: "heading", text: "The ball" },
    {
      kind: "p",
      text: q`The Canadian company Motioneering lists “Damper design, build and implementation” as its role. According to Taipei 101, the result is a sphere about ${F.ref("tmd_diameter", { unit: "meters" })} across, made of ${F.ref("tmd_layers")} of ${F.ref("tmd_plate")} steel plate and weighing ${F.ref("tmd_mass")}. It hangs on ${F.ref("tmd_cables", { unit: "steel cables" })}, each ${F.ref("tmd_cable_length", { unit: "meters" })} long. Eight hydraulic dampers sit beneath it, and a bumper ring limits its swing to ${F.ref("tmd_swing_limit")} in rare typhoons or large earthquakes. Motioneering also supplied two smaller ${F.ref("tmd_spire", { unit: "" })}-tonne dampers up in the spire.`,
    },
    img("damper", "The golden damper sphere seen from above: stacked steel layers, thick cables holding it, and pistons and struts underneath, inside a ring of glass balconies."),

    { kind: "heading", text: "How it works" },
    {
      kind: "p",
      text: q`When wind pushes the tower one way, the heavy ball hangs back like a pendulum and swings out of step with the building, so it ends up pulling against the sway. The hydraulic dampers soak up that motion. The building's operator is clear about the goal: “to reduce swaying by strong winds to make working in such a tall tower comfortable.” In other words, it's mostly about how the building feels to the people inside.`,
    },
    {
      kind: "drawing",
      id: "tmd",
      alt: "Diagram: two identical towers in the same wind. The one without a damper leans far over. The one with a damper leans only a little, and the enlarged view shows its ball swung the other way, out of step with the tower. A trace underneath shows the bare tower's large swings and the damped tower's small ones.",
      labels: ["No damper", "With damper"],
      caption: "Illustration: BlackBox. A simplified tuned mass damper, not to scale.",
      credit: "Diagram: BlackBox illustration",
    },
    { kind: "try", text: "Try it yourself in the simulator above" },

    { kind: "heading", text: "The show" },
    {
      kind: "p",
      text: q`This is the part that makes Taipei 101 different. “Traditional concealed damping systems are out of sight,” the operator notes, “but the TAIPEI 101 TMD is both functional and an aesthetic attraction.” Power Transmission Engineering reports that the designers purposely left the shaft open, so visitors can see the ball from the floors around it.`,
    },
    {
      kind: "p",
      text: q`The ball has been tested, too. During Typhoon Soudelor in August ${F.ref("tmd_soudelor_year")}, Taipei 101 filmed it swinging, and Power Transmission Engineering reported that the storm moved it about a meter from rest. It even has a mascot, Damper Baby, designed by Sanrio.`,
    },
    img("damper_julle", "The golden damper seen at eye level from the viewing gallery, behind a glass railing, with grey pistons angled beneath it."),
    {
      kind: "p",
      text: q`A building that admits it moves, and shows you the thing that calms it down. It's a hidden system that decided not to hide.`,
    },
  ],
};
