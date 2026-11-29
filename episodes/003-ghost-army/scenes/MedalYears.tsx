import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { colors, MediaBackdrop, mono, px, safeCenterX, type SceneProps } from "@engine";

/** Per-photo Ken Burns: where to hold focus and which way to push (all slow). */
const MOVES: { focus: [number, number]; zoom: [number, number]; place: [number, number] }[] = [
  { focus: [0.55, 0.72], zoom: [1.0, 1.07], place: [0.4, 0.66] }, // the three veterans, front and centre of the group
  { focus: [0.6, 0.62], zoom: [1.08, 1.01], place: [0.4, 0.58] }, // the medal being presented: slow pull back
  { focus: [0.5, 0.5], zoom: [1.0, 1.08], place: [0.4, 0.62] }, // hands holding the medal: push in
];
const FADE = 8;

/**
 * b07: real ceremony photos (21 Mar 2024, DVIDS, U.S. Army, PD) with slow Ken Burns,
 * then the PD medal photo under a year card that flips 2022 (the law) → 2024
 * (the ceremony). Drawn in the cool colour: the story's crimson moment is over.
 * Props: photos (media ids, in order) · media (the medal photo, under the flip).
 */
const MedalYears: React.FC<SceneProps> = (ctx) => {
  const { facts, palette, durationInFrames, props } = ctx;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cool = palette.cool;
  const law = facts.ga_medal_law_year?.value ?? 0;
  const ceremony = facts.ga_medal_ceremony_year?.value ?? 0;
  const flipAt = durationInFrames * 0.55;
  const flip = interpolate(frame, [flipAt, flipAt + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const on = spring({ frame: frame - 6, fps, config: { damping: 16, stiffness: 140 } });
  const year = flip < 0.5 ? law : ceremony;
  const tag = flip < 0.5 ? "PUBLIC LAW" : "PRESENTED · U.S. CAPITOL";
  const y = px(0.6);

  // Ceremony photos share the time before the flip; the medal photo lands just under it.
  const photos = (Array.isArray(props.photos) ? props.photos : []).filter((id): id is string => typeof id === "string" && !!ctx.media[id]);
  const medalFrom = Math.round(flipAt - FADE);
  const per = photos.length ? (medalFrom + FADE * (photos.length - 1)) / photos.length : 0;
  const segs = [
    ...photos.map((id, i) => {
      const from = Math.round(i * (per - FADE));
      return { id, from, len: Math.round(per) + FADE, label: "U.S. CAPITOL · EMANCIPATION HALL", move: MOVES[i % MOVES.length] };
    }),
    ...(props.media ? [{ id: props.media as string, from: photos.length ? medalFrom : 0, len: durationInFrames - (photos.length ? medalFrom : 0), label: "GHOST ARMY CONGRESSIONAL GOLD MEDAL", move: undefined }] : []),
  ];
  const fadeIn = (f: number) => interpolate(f, [0, FADE], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: colors.base }}>
      {segs.map((sg, i) => (
        <Sequence key={sg.id} from={sg.from} durationInFrames={sg.len} layout="none">
          <AbsoluteFill style={{ opacity: i === 0 ? 1 : fadeIn(frame - sg.from) }}>
            <MediaBackdrop
              {...ctx}
              durationInFrames={sg.len}
              accent={cool}
              props={{ media: sg.id, label: sg.label, ...(sg.move ?? { zoom: [1.04, 1.14], focus: [0.5, 0.5] }) }}
            />
          </AbsoluteFill>
        </Sequence>
      ))}
      <div style={{ position: "absolute", left: safeCenterX - 260, top: y, width: 520, textAlign: "center", opacity: on }}>
        <div
          style={{
            font: `700 150px ${mono}`,
            color: "#fff",
            letterSpacing: "-0.02em",
            textShadow: `0 0 28px ${cool}`,
            transform: `perspective(800px) rotateX(${Math.sin(flip * Math.PI) * 80}deg)`,
          }}
        >
          {year}
        </div>
        <div style={{ marginTop: 6, font: `500 24px ${mono}`, letterSpacing: "0.2em", color: cool }}>{tag}</div>
      </div>
    </AbsoluteFill>
  );
};

export default MedalYears;
