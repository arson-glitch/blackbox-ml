/**
 * A tiny canvas-2D look-alike that records drawing as SVG, so a lesson's own canvas
 * drawing code can also produce a static illustration at build time (no JS shipped).
 * Supports the subset lesson drawings use: paths (moveTo/lineTo/rect/arc/closePath),
 * fill/stroke, fillRect/strokeRect, line width, dashes and colours. Text is not supported
 * on purpose: numbers belong in the DOM, where the fact audit can see them.
 */
const r = (n: number) => Math.round(n * 10) / 10;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export class SvgCanvas {
  fillStyle = "#000";
  strokeStyle = "#000";
  lineWidth = 1;
  private dash: number[] = [];
  private d = "";
  private out: string[] = [];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  setLineDash(segments: number[]) {
    this.dash = [...segments];
  }
  setTransform() {}
  clearRect() {
    this.out = [];
  }
  beginPath() {
    this.d = "";
  }
  moveTo(x: number, y: number) {
    this.d += `M${r(x)} ${r(y)}`;
  }
  lineTo(x: number, y: number) {
    this.d += `L${r(x)} ${r(y)}`;
  }
  closePath() {
    this.d += "Z";
  }
  rect(x: number, y: number, w: number, h: number) {
    this.d += `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`;
  }
  /** Full circles only (what lesson drawings use). */
  arc(x: number, y: number, rad: number) {
    this.d += `M${r(x + rad)} ${r(y)}A${r(rad)} ${r(rad)} 0 1 0 ${r(x - rad)} ${r(y)}A${r(rad)} ${r(rad)} 0 1 0 ${r(x + rad)} ${r(y)}Z`;
  }
  fill() {
    if (this.d) this.out.push(`<path d="${this.d}" fill="${esc(this.fillStyle)}"/>`);
  }
  stroke() {
    if (this.d) this.out.push(`<path d="${this.d}" fill="none" stroke="${esc(this.strokeStyle)}" stroke-width="${r(this.lineWidth)}"${this.dash.length ? ` stroke-dasharray="${this.dash.join(" ")}"` : ""}/>`);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.out.push(`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${esc(this.fillStyle)}"/>`);
  }
  strokeRect(x: number, y: number, w: number, h: number) {
    this.out.push(`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="none" stroke="${esc(this.strokeStyle)}" stroke-width="${r(this.lineWidth)}"/>`);
  }

  /** The drawing as an inline SVG element (scales to its container's width). */
  toSvg(attrs: { label: string; class?: string }) {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" role="img" aria-label="${esc(attrs.label)}"` +
      `${attrs.class ? ` class="${esc(attrs.class)}"` : ""} preserveAspectRatio="xMidYMid meet">${this.out.join("")}</svg>`
    );
  }

  /** Hand to drawing code written for CanvasRenderingContext2D. */
  asContext() {
    return this as unknown as CanvasRenderingContext2D;
  }
}
