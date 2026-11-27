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
};
