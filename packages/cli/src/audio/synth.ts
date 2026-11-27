import { existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { cacheDir } from "../paths";
import { ffmpeg } from "./ffmpeg";

/**
 * All sound is synthesised here with ffmpeg from fixed seeds: original,
 * royalty-free, and bit-identical on every machine. Bump VERSION to regenerate.
 */
const VERSION = 1;
const SR = 48000;
const dir = join(cacheDir, "audio", "synth");

const render = (name: string, filtergraph: string, inputs: string[]) => {
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `${name}-v${VERSION}.wav`);
  if (existsSync(out)) return out;
  const tmp = `${out}.part.wav`;
  ffmpeg([...inputs, "-filter_complex", filtergraph, "-map", "[out]", "-ar", String(SR), "-ac", "2", "-c:a", "pcm_s24le", tmp]);
  renameSync(tmp, out);
  return out;
};

const src = (expr: string, d: number) => ["-f", "lavfi", "-i", `aevalsrc='${expr}':s=${SR}:d=${d}`];
const noise = (color: string, seed: number, d: number, amp = 0.5) => ["-f", "lavfi", "-i", `anoisesrc=color=${color}:seed=${seed}:d=${d}:a=${amp}:r=${SR}`];

const GENERATORS: Record<string, (seconds?: number) => string> = {
  /** Deep pitch-dropping sub kick with a short transient. */
  subhit: () =>
    render(
      "subhit",
      "[0]lowpass=f=180[body];[1]highpass=f=1800,afade=t=out:st=0:d=0.035[click];[body][click]amix=inputs=2:duration=first,volume=2,afade=t=out:st=1.1:d=0.3[out]",
      [...src("0.95*sin(2*PI*(30*t+70*(1-exp(-7*t))/7))*exp(-2.8*t)", 1.4), ...noise("white", 11, 0.04, 0.35)],
    ),
  /** Airy swell: band-passed pink noise with a rise-and-fall envelope. */
  whoosh: () =>
    render(
      "whoosh",
      "[0]highpass=f=300,lowpass=f=5500,bandpass=f=1400:width_type=o:w=2.2,volume='pow(sin(PI*t/1.1),3)':eval=frame,volume=4[m];[m]aecho=0.6:0.5:40:0.25[out]",
      noise("pink", 7, 1.1, 0.9),
    ),
  /** Digital stutter for the twist: gated square bursts, bit-crushed. */
  glitch: () =>
    render(
      "glitch",
      "[0]acrusher=bits=5:samples=6:mix=0.8,highpass=f=250,afade=t=out:st=0.32:d=0.13[out]",
      src("0.45*(2*gt(sin(2*PI*1150*t),0)-1)*gt(mod(floor(t*46),3),0)*exp(-3*t)+0.25*(2*gt(sin(2*PI*310*t),0)-1)*gt(mod(floor(t*23),2),0)*exp(-5*t)", 0.45),
    ),
  /** Soft high tick. */
  tick: () => render("tick", "[0]highpass=f=2500,afade=t=out:st=0:d=0.05[out]", src("0.6*sin(2*PI*3200*t)*exp(-60*t)", 0.08)),
  /** Dark ambient drone: detuned low fifths with slow motion, plus filtered brown noise. */
  "drone-dark-01": (seconds = 60) => {
    const d = Math.ceil(seconds);
    return render(
      `drone-dark-01-${d}s`,
      `[0]lowpass=f=900[tones];[1]lowpass=f=260,volume=0.6[air];[tones][air]amix=inputs=2:duration=first,afade=t=in:st=0:d=2.5,afade=t=out:st=${Math.max(0, d - 2)}:d=2[out]`,
      [
        ...src(
          "0.30*sin(2*PI*55*t)+0.22*sin(2*PI*55.35*t+1)+0.15*sin(2*PI*82.41*t)*(0.7+0.3*sin(2*PI*0.05*t))+0.07*sin(2*PI*110.3*t)*(0.5+0.5*sin(2*PI*0.09*t))" +
            "|0.30*sin(2*PI*55*t+0.4)+0.22*sin(2*PI*54.7*t+2)+0.15*sin(2*PI*82.6*t)*(0.7+0.3*sin(2*PI*0.06*t+1))+0.07*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*0.08*t+2))",
          d,
        ),
        ...noise("brown", 3, d, 0.5),
      ],
    );
  },
};

export const SYNTH_NAMES = Object.keys(GENERATORS);

export const synth = (name: string, seconds?: number) => {
  const g = GENERATORS[name];
  if (!g) throw new Error(`unknown sound "${name}" (available: ${SYNTH_NAMES.join(", ")})`);
  return g(seconds);
};
