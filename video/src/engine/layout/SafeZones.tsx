import { AbsoluteFill } from "remotion";
import { HEIGHT, platformUi, px, WIDTH, zones } from "../theme/tokens";

const band = (label: string, [a, b]: readonly [number, number], color: string) => (
  <div
    key={label}
    style={{
      position: "absolute",
      left: 0,
      width: WIDTH,
      top: px(a),
      height: px(b - a),
      border: `2px dashed ${color}`,
      background: `${color}14`,
      color,
      font: "600 22px monospace",
      padding: 8,
      boxSizing: "border-box",
    }}
  >
    {label} {Math.round(a * 100)}–{Math.round(b * 100)}%
  </div>
);

/** Debug overlay: content zones + mock platform UI that covers the frame. */
export const SafeZones: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {band("HEADLINE", zones.headline, "#00FF88")}
    {band("FOCAL", zones.focal, "#FFD400")}
    {band("STAT", zones.stat, "#FF66FF")}
    {/* Platform UI masks */}
    <div style={{ position: "absolute", top: 0, left: 0, width: WIDTH, height: px(platformUi.topTabs), background: "rgba(255,0,0,0.28)" }} />
    <div
      style={{
        position: "absolute",
        left: 0,
        width: WIDTH,
        top: HEIGHT - px(platformUi.bottomCaption),
        height: px(platformUi.bottomCaption),
        background: "rgba(255,0,0,0.28)",
        color: "#fff",
        font: "500 26px sans-serif",
        padding: "24px 32px",
        boxSizing: "border-box",
      }}
    >
      @blackbox.ml · caption text covers this area… ♪ original audio
    </div>
    <div
      style={{
        position: "absolute",
        right: 0,
        width: platformUi.rightRailPx,
        top: px(platformUi.rightRailBand[0]),
        height: px(platformUi.rightRailBand[1] - platformUi.rightRailBand[0]),
        background: "rgba(255,0,0,0.28)",
      }}
    />
  </AbsoluteFill>
);
