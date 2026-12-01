import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Fact } from "@blackbox/schema";
import { Grain } from "./fx/Grain";
import { LightBloom, Vignette } from "./fx/Vignette";
import { HeroStatCounter } from "./layers/HeroStatCounter";
import { KineticHeadline, type HeadlineWord } from "./layers/KineticHeadline";
import { SafeZones } from "./layout/SafeZones";
import { HudOverlay } from "./primitives/TelemetryHUD";
import { Drift } from "./motion/Drift";
import { WHIP_FRAMES, WhipLayer, whipDir, type WhipDir } from "./motion/WhipPan";
import { PRIMITIVE_REGISTRY } from "./registry";
import { accentAt, defaultPalette } from "./theme/accent";
import { colors } from "./theme/tokens";
import { EPISODES } from "../generated/episodes";
import type { Palette, SceneComponent, SceneContext } from "./types";

/** Frames a beat's visuals fade in over, overlapping the previous beat. */
const OVERLAP = 6;

const Missing: SceneComponent = ({ beat }) => (
  <AbsoluteFill style={{ background: colors.base, alignItems: "center", justifyContent: "center", color: colors.textMuted, font: "600 32px monospace" }}>
    scene not built: {beat.scene.name}
  </AbsoluteFill>
);

/**
 * Fast-paced beats (with `enter`) also get: constant drift, and whip-pans in and out.
 * `whipIn`: this beat arrives by a whip (frames 0..WHIP_FRAMES). `whipOut`: the next beat
 * whips in at local frame `at`, so this one leaves the same way over the same frames.
 */
const BeatShell: React.FC<{
  children: React.ReactNode;
  fade: boolean;
  id: string;
  drift?: number;
  whipIn?: WhipDir | null;
  whipOut?: { dir: WhipDir; at: number } | null;
}> = ({ children, fade, id, drift, whipIn, whipOut }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = fade ? interpolate(frame, [0, OVERLAP], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const s = spring({ frame, fps, config: { damping: 20, stiffness: 120 } });
  let body: React.ReactNode = <AbsoluteFill style={{ opacity, transform: `scale(${1.04 - 0.04 * s})` }}>{drift !== undefined ? <Drift seed={drift}>{children}</Drift> : children}</AbsoluteFill>;
  if (whipOut && frame >= whipOut.at) body = <WhipLayer id={`${id}-out`} dir={whipOut.dir} f={frame - whipOut.at} phase="out">{body}</WhipLayer>;
  else if (whipIn && frame <= WHIP_FRAMES) body = <WhipLayer id={`${id}-in`} dir={whipIn} f={frame} phase="in">{body}</WhipLayer>;
  return <>{body}</>;
};

export type EpisodeCompositionProps = { slug: string; showSafeZones: boolean };

export const EpisodeComposition: React.FC<EpisodeCompositionProps> = ({ slug, showSafeZones }) => {
  const gen = EPISODES.find((e) => e.data.episode.slug === slug);
  if (!gen) throw new Error(`Unknown episode ${slug}; run \`pnpm bb sync\``);
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { episode: ep, timeline, audio } = gen.data;
  const toF = (s: number) => Math.round(s * fps);

  const palette: Palette = { ...defaultPalette, ...Object.fromEntries(Object.entries(ep.palette).filter(([, v]) => v)) };
  const twist = timeline.beats.find((tb) => ep.beats.find((b) => b.id === tb.id)?.twist);
  const { accent, heat } = accentAt(frame, twist ? toF(twist.start) : Number.POSITIVE_INFINITY, palette);
  const facts: Record<string, Fact> = Object.fromEntries(ep.facts.map((f) => [f.id, f]));

  // Emphasised phrases appear as one unit (at their first word) so the reticle locks onto the whole phrase.
  const groupStart = new Map<string, number>();
  for (const w of timeline.words) if (w.emphasis && !groupStart.has(w.emphasis)) groupStart.set(w.emphasis, w.start);
  // captionInstant beats: the first chunk is on screen, settled, from the beat's first frame.
  const instantAt = new Map(
    ep.beats.flatMap((b, k) => (b.captionInstant ? [[b.id, toF(timeline.beats[k].start)] as const] : [])),
  );
  const words: HeadlineWord[] = timeline.words.map((w) => {
    const instant = w.chunk === 0 && instantAt.has(w.beat);
    return {
      text: w.text,
      start: instant ? instantAt.get(w.beat)! : toF(w.emphasis ? groupStart.get(w.emphasis)! : w.start),
      emphasis: w.emphasis,
      chunk: `${w.beat}:${w.chunk}`,
      instant,
    };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      {ep.beats.map((beat, i) => {
        const tb = timeline.beats[i];
        const startF = toF(tb.start);
        // A whip into the next beat keeps this one on screen while it leaves.
        const nextWhip = i < ep.beats.length - 1 ? whipDir(ep.beats[i + 1]!.enter) : null;
        const endF = i === ep.beats.length - 1 ? durationInFrames : toF(tb.end) + (nextWhip ? WHIP_FRAMES : 0);
        const hardIn = i === 0 || (beat.enter ? beat.enter !== "fade" : beat.cut);
        const from = Math.max(0, startF - (hardIn ? 0 : OVERLAP));
        const beatWords = timeline.words.filter((w) => w.beat === beat.id);
        const firstEmph = beatWords.find((w) => w.emphasis) ?? beatWords[0];
        const ctx: SceneContext = {
          beat,
          beatIndex: i,
          durationInFrames: endF - from,
          speechFrame: toF(beatWords[0].start) - from,
          emphasisFrame: toF(firstEmph.start) - from,
          words: beatWords.map((w) => ({ text: w.text, frame: toF(w.start) - from, endFrame: toF(w.end) - from, emphasis: w.emphasis })),
          facts,
          media: gen.data.media ?? {},
          palette,
          accent,
          heat,
        };
        const Scene: SceneComponent =
          (beat.scene.kind === "primitive" ? PRIMITIVE_REGISTRY[beat.scene.name] : gen.customScenes[beat.scene.name]) ?? Missing;
        const stat = beat.stat;
        const statFact = stat ? facts[stat.fact] : undefined;
        return (
          <Sequence key={beat.id} from={from} durationInFrames={endF - from} name={beat.id}>
            <BeatShell
              fade={i > 0 && !hardIn}
              id={beat.id}
              drift={beat.enter ? i + 1 : undefined}
              whipIn={whipDir(beat.enter)}
              whipOut={nextWhip ? { dir: nextWhip, at: toF(tb.end) - from } : null}
            >
              <Scene {...ctx} props={beat.scene.props} />
              {beat.hud && beat.scene.name !== "TelemetryHUD" ? <HudOverlay accent={accent} /> : null}
            </BeatShell>
            {stat && statFact?.value !== undefined ? (
              <Sequence from={startF - from} layout="none">
                <HeroStatCounter
                  value={statFact.value}
                  from={stat.fromFact ? facts[stat.fromFact]?.value : undefined}
                  prefix={stat.prefix}
                  suffix={stat.suffix}
                  decimals={stat.decimals}
                  label={stat.label}
                  source={stat.sourceLine}
                  start={Math.max(0, ctx.emphasisFrame - (startF - from) - 2)}
                  countFrames={Math.min(30, Math.max(14, endF - startF - 20))}
                  accent={accent}
                  scale={stat.scale}
                />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}
      <LightBloom color={accent} y={0.46} opacity={0.2 + heat * 0.1} />
      <Vignette />
      <KineticHeadline words={words} accent={accent} />
      <Grain opacity={0.08} />
      {audio
        ? (gen.data.voiceSegments ?? [{ from: 0, to: null, at: 0 }]).map((sg, k) => (
            <Sequence key={k} from={toF(sg.at)} layout="none" name={`voice-${k}`}>
              <Audio src={staticFile(audio)} trimBefore={toF(sg.from) || undefined} trimAfter={sg.to === null ? undefined : toF(sg.to)} />
            </Sequence>
          ))
        : null}
      {showSafeZones ? <SafeZones /> : null}
    </AbsoluteFill>
  );
};
