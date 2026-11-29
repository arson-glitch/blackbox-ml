import { describe, expect, it } from "vitest";
import { tmdDiagramSvg } from "./diagram";

describe("post diagram (the simulator's own drawing, as SVG)", () => {
  const svg = tmdDiagramSvg("Two towers in the same wind");

  it("is a labelled, self-contained SVG with no text in it", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Two towers in the same wind"');
    expect(svg).not.toMatch(/<text|<image|<script/);
  });

  it("uses only the site's colour tokens", () => {
    const colours = new Set([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]!.toLowerCase()).filter((c) => c !== "none"));
    const tokens = ["#07080c", "#12151c", "#eceff4", "#8d95a3", "#3fe0ff", "#9cebff", "#ff2e4d", "rgba(236,239,244,0.10)", "rgba(236,239,244,0.22)", "rgba(141,149,163,0.10)", "rgba(63,224,255,0.08)"];
    for (const c of colours) expect(tokens).toContain(c);
  });

  it("is deterministic (same build, same drawing)", () => {
    expect(tmdDiagramSvg("Two towers in the same wind")).toBe(svg);
  });
});
