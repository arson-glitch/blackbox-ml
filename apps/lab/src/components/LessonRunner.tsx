/**
 * The lesson island: play → quiz → end screen. Generic over lessons; the lesson's
 * own code is loaded on demand so each lesson page ships only its own chunk.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Measured, Text, plain, type LessonModule, type PlayResult } from "@lab/kit";
import { loadLesson } from "../lib/lessons.client";
import { recordCompletion, currentStreak, load } from "../lib/progress";
import { shareResult, type ShareOutcome } from "../lib/share";

type Phase = "play" | "quiz" | "end";

export default function LessonRunner({ slug }: { slug: string }) {
  const [lesson, setLesson] = useState<LessonModule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("play");
  const [result, setResult] = useState<PlayResult | null>(null);
  const [score, setScore] = useState(0);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadLesson(slug).then(setLesson, (e: unknown) => setError(String(e)));
  }, [slug]);

  const go = (p: Phase) => {
    setPhase(p);
    top.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  if (error) return <p class="card hot">Couldn't load this lesson. Try reloading the page.</p>;
  if (!lesson) return <div class="card loading" aria-busy="true">Loading the simulator…</div>;

  return (
    <div ref={top} class="runner">
      <ol class="steps" aria-label="Lesson progress">
        {(["play", "quiz", "end"] as const).map((p, i) => (
          <li key={p} class={phase === p ? "is-current" : (["play", "quiz", "end"] as const).indexOf(phase) > i ? "is-done" : ""} aria-current={phase === p ? "step" : undefined}>
            {p === "play" ? "Fly" : p === "quiz" ? "Quiz" : "Result"}
          </li>
        ))}
      </ol>
      {phase === "play" && (
        <lesson.Play
          onDone={(r) => {
            setResult(r);
            go("quiz");
          }}
        />
      )}
      {phase === "quiz" && (
        <Quiz
          lesson={lesson}
          onDone={(s) => {
            setScore(s);
            recordCompletion(slug, { score: s, total: lesson.quiz.length, best: result?.headline.value });
            go("end");
          }}
        />
      )}
      {phase === "end" && result && <EndScreen lesson={lesson} result={result} score={score} />}
    </div>
  );
}

function Quiz({ lesson, onDone }: { lesson: LessonModule; onDone: (score: number) => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const q = lesson.quiz[i];
  useEffect(() => heading.current?.focus(), [i]);
  if (!q) return null;
  const answered = picked !== null;
  const last = i === lesson.quiz.length - 1;

  return (
    <section class="quiz card" aria-labelledby="quiz-q">
      <p class="kicker">
        Question <Measured value={i + 1} /> of <Measured value={lesson.quiz.length} />
      </p>
      <h2 id="quiz-q" ref={heading} tabIndex={-1} class="quiz__prompt">
        <Text t={q.prompt} />
      </h2>
      <div class="quiz__choices" role="group" aria-labelledby="quiz-q">
        {q.choices.map((c, k) => {
          const state = !answered ? "" : k === q.answer ? "is-right" : k === picked ? "is-wrong" : "is-dim";
          return (
            <button
              key={k}
              type="button"
              class={`choice ${state}`}
              disabled={answered}
              aria-pressed={picked === k}
              onClick={() => {
                setPicked(k);
                if (k === q.answer) setScore((s) => s + 1);
              }}
            >
              <Text t={c} />
              {answered && k === q.answer && <span class="sr-only"> (correct answer)</span>}
            </button>
          );
        })}
      </div>
      {answered && (
        <div class="quiz__explain" role="status">
          <p class={picked === q.answer ? "cool" : "hot"}>{picked === q.answer ? "Correct." : "Not quite."}</p>
          <p>
            <Text t={q.explain} />
          </p>
          <button
            type="button"
            class="btn btn--primary"
            onClick={() => {
              if (last) onDone(score);
              else {
                setI(i + 1);
                setPicked(null);
              }
            }}
          >
            {last ? "See your result →" : "Next question →"}
          </button>
        </div>
      )}
    </section>
  );
}

function EndScreen({ lesson, result, score }: { lesson: LessonModule; result: PlayResult; score: number }) {
  const [shareState, setShareState] = useState<ShareOutcome | null>(null);
  const [streak, setStreak] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    setStreak(currentStreak(load()));
    heading.current?.focus();
  }, []);
  const total = lesson.quiz.length;
  const h = result.headline;
  const shareText = `${result.shareLine} Quiz: ${score}/${total}. Can you beat it?`;

  return (
    <section class="end card reticle" aria-labelledby="end-h">
      <h2 id="end-h" ref={heading} tabIndex={-1} class="kicker">
        Lesson complete
      </h2>
      <div class="end__grid">
        <div>
          <p class="label">{h.label}</p>
          <p class="big hot">
            <Measured value={h.value} decimals={h.decimals ?? 0} unit={h.unit} />
          </p>
        </div>
        <div>
          <p class="label">Quiz</p>
          <p class="big cool">
            <Measured value={score} />
            <span class="muted small">
              {" / "}
              <Measured value={total} />
            </span>
          </p>
        </div>
      </div>
      <ul class="end__stats">
        {result.stats.map((s) => (
          <li key={s.label}>
            <span>{s.label}</span>
            <Measured value={s.value} decimals={s.decimals ?? 0} unit={s.unit} />
          </li>
        ))}
      </ul>
      <p class="streak">
        <span aria-hidden="true">▲</span> Streak: <Measured value={streak} /> {streak === 1 ? "day" : "days"}
        <span class="muted"> · come back tomorrow to keep it going</span>
      </p>
      <div class="row">
        <button
          type="button"
          class="btn btn--primary"
          onClick={async () => setShareState(await shareResult(shareText, location.href.split("#")[0] ?? location.href))}
        >
          Share your result
        </button>
        <a class="btn btn--ghost" href="/">
          More episodes
        </a>
      </div>
      <p class="share-state" role="status">
        {shareState === "copied" ? "Link copied. Paste it anywhere." : shareState === "failed" ? (
          <>
            Copy this: <span data-measured="">{plain([shareText])}</span>
          </>
        ) : (
          ""
        )}
      </p>
    </section>
  );
}
