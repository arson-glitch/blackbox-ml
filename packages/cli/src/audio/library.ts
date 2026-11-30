/**
 * Named, reusable sounds generated with ElevenLabs. Prompts describe the sound
 * itself (never "in the style of" a named artist or show).
 */
export const MUSIC: Record<string, { prompt: string; lengthMs: number; model: string }> = {
  "dark-pulse-01": {
    prompt:
      "Dark cinematic instrumental underscore for a tech documentary. Minimalist and tense: a steady, quiet ticking clock-like pulse, " +
      "warm deep sub-bass drones, cold analog synth pads, sparse low piano notes. Slow, patient, investigative mood. " +
      "No vocals, no lyrics, no prominent drums or beats; leave the mid frequencies open for a narrator's voice. " +
      "First half restrained and atmospheric; second half builds subtly with rising synth swells and a slightly faster pulse, " +
      "ending on a sustained low note.",
    lengthMs: 62_000,
    model: "music_v1",
  },
};

export const SFX: Record<string, { text: string; duration: number; influence: number }> = {
  subhit: {
    text: "Deep cinematic sub-bass impact hit, a single boom with a long low rumble tail, trailer style, clean, no reverb wash",
    duration: 2.0,
    influence: 0.6,
  },
  whoosh: {
    text: "Fast cinematic transition whoosh, airy swish passing quickly from left to right, clean and modern",
    duration: 1.2,
    influence: 0.6,
  },
  glitch: {
    text: "Short digital glitch stutter, data corruption burst with bit-crushed crackle, electronic, tense",
    duration: 0.8,
    influence: 0.6,
  },
  whip: {
    text: "Very fast whip-pan swish, a short tight burst of air moving left to right, punchy, no tail, clean and modern",
    duration: 0.5,
    influence: 0.7,
  },
  click: {
    text: "Single crisp hard-cut click, short dry digital interface click, no reverb, no tail",
    duration: 0.5,
    influence: 0.7,
  },
  pop: {
    text: "Soft short pop for text appearing on screen, subtle dry bubble pop, clean, no reverb",
    duration: 0.5,
    influence: 0.7,
  },
  ticker: {
    text: "Fast mechanical counter ticking, rapid rolling digit clicks of a spinning odometer, steady and dry, no music",
    duration: 3.0,
    influence: 0.6,
  },
  tick: {
    text: "Single clean quartz watch second-hand tick, a crisp tiny mechanical click, dry",
    duration: 0.5,
    influence: 0.7,
  },
  stamp: {
    text: "Heavy rubber stamp slammed onto paper on a wooden desk, one dry thud",
    duration: 0.6,
    influence: 0.6,
  },
  zap: {
    text: "Short electric spark zap, a small static discharge crackle, dry",
    duration: 0.6,
    influence: 0.6,
  },
  blip: {
    text: "Single soft electronic blip, clean sine ping, short, no reverb",
    duration: 0.5,
    influence: 0.7,
  },
};
