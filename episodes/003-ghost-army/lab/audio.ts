/**
 * Stand-in sounds, synthesised in the browser with Web Audio. Never autoplayed:
 * the AudioContext is created inside the first tap that asks for a sound, and every
 * cue has a visual twin, so the lesson works muted or where Web Audio is missing.
 */
let ctx: AudioContext | null = null;

const audio = (): AudioContext | null => {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    ctx = AC ? new AC() : null;
  } catch {
    ctx = null;
  }
  return ctx;
};

const noise = (c: AudioContext, seconds: number) => {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  // Brown-ish noise: a rumble, not a hiss.
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
};

const envelope = (c: AudioContext, t0: number, dur: number, peak: number) => {
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + 0.4);
  g.gain.setValueAtTime(peak, t0 + dur - 0.6);
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  g.connect(c.destination);
  return g;
};

/** Engine cue length in seconds (the visual rings run for the same time). */
export const ENGINE_SECONDS = 3.5;
/** Radio cue length in seconds. */
export const RADIO_SECONDS = 3;

/** Heavy engines idling and tracks clanking. Returns false if no sound could be made. */
export const playEngines = (): boolean => {
  const c = audio();
  if (!c) return false;
  try {
    void c.resume();
    const t0 = c.currentTime + 0.02;
    const out = envelope(c, t0, ENGINE_SECONDS, 0.22);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 180;
    lp.connect(out);
    for (const f of [38, 41.5, 57]) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.connect(lp);
      o.start(t0);
      o.stop(t0 + ENGINE_SECONDS);
    }
    const n = noise(c, ENGINE_SECONDS);
    n.connect(lp);
    n.start(t0);
    // Track clank: short bright noise bursts.
    for (let t = 0.3; t < ENGINE_SECONDS - 0.3; t += 0.28 + Math.random() * 0.12) {
      const b = noise(c, 0.05);
      const hp = c.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 900;
      const g = c.createGain();
      g.gain.value = 0.25;
      b.connect(hp).connect(g).connect(out);
      b.start(t0 + t);
    }
    return true;
  } catch {
    return false;
  }
};

/** Radio static, squelch clicks and a short tone pattern. Returns false if no sound could be made. */
export const playRadio = (): boolean => {
  const c = audio();
  if (!c) return false;
  try {
    void c.resume();
    const t0 = c.currentTime + 0.02;
    const out = envelope(c, t0, RADIO_SECONDS, 0.12);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    bp.connect(out);
    const n = noise(c, RADIO_SECONDS);
    n.connect(bp);
    n.start(t0);
    // A few voice-band tone bursts, like clipped speech under static.
    for (const [at, len, f] of [
      [0.35, 0.18, 620],
      [0.6, 0.12, 540],
      [0.8, 0.3, 700],
      [1.5, 0.2, 580],
      [1.8, 0.25, 660],
      [2.3, 0.15, 600],
    ] as const) {
      const o = c.createOscillator();
      o.type = "square";
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = 0.06;
      o.connect(g).connect(out);
      o.start(t0 + at);
      o.stop(t0 + at + len);
    }
    return true;
  } catch {
    return false;
  }
};
