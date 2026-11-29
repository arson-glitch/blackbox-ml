import { describe, expect, it } from "vitest";
import { SvgCanvas } from "./svg-canvas";

describe("SvgCanvas", () => {
  it("records canvas paths and fills as SVG, with no text elements", () => {
    const c = new SvgCanvas(200, 100);
    const ctx = c.asContext();
    ctx.fillStyle = "#07080c";
    ctx.fillRect(0, 0, 200, 100);
    ctx.strokeStyle = "#3fe0ff";
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(50.04, 20);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(100, 50, 10, 0, Math.PI * 2);
    ctx.fill();
    const svg = c.toSvg({ label: "A test drawing" });
    expect(svg).toContain('viewBox="0 0 200 100"');
    expect(svg).toContain('<rect x="0" y="0" width="200" height="100" fill="#07080c"/>');
    expect(svg).toContain('d="M10 10L50 20" fill="none" stroke="#3fe0ff" stroke-width="2" stroke-dasharray="3 5"');
    expect(svg).toContain("A10 10 0 1 0 90 50");
    expect(svg).not.toMatch(/<text/);
  });
});
