# blackbox-ml

The production system behind **[@blackbox.ml](https://www.instagram.com/blackbox.ml/)**: "Hidden systems. How things really work."

One repository turns a fact-checked script into two things:

1. **A short video.** It's a 1080×1920 motion-design short, rendered with Remotion + Three.js and narrated by ElevenLabs. Voice, music and SFX are mastered to −14 LUFS.
2. **An interactive lesson** on **[BlackBox Lab](https://backtestbureau.github.io/)**. Viewers who tap the bio link can play with the system they just watched, then take a short quiz.

Both are driven by **the same fact file**, so the video and the lesson can never disagree about a number.

## Architecture: one fact schema, two outputs

```mermaid
flowchart LR
  Y["episodes/&lt;slug&gt;/episode.yaml<br/>facts · sources · verified: true<br/>script beats · media · voice"]
  S["packages/schema<br/>(zod: one source of truth for types)"]
  Y --> S
  S --> CLI["packages/cli — bb<br/>lint · approve · voice · mix · export"]
  CLI -->|approved script only| V["video/ (Remotion)<br/>→ video.mp4, cover.png, caption"]
  CLI -->|bb lab sync:<br/>verified facts only| F["typed fact modules"]
  F --> L["episodes/&lt;slug&gt;/lab/<br/>lesson module (Preact)"]
  L --> SITE["apps/lab (Astro)<br/>→ static site"]
  V -->|bb export → bb lab add| SITE
  SITE -->|GitHub Action| PAGES["backtestbureau.github.io"]
```

**Every number is a fact with a source.** In `episode.yaml`, each claim has a value, the forms it may be spoken in, primary sources, and a `verified` flag that a human flips after checking those sources. Rules are enforced at every stage:

| Stage | Guard |
| --- | --- |
| Script | `bb lint` fails if narration says a number that isn't the spoken form of a cited fact. |
| Approval | `bb approve` hashes the narration, voice, caption and cited facts. TTS and rendering refuse to run on an unapproved or changed script. |
| Lesson code | Lessons can only show a number through `F.ref("fact_id")`. The fact modules contain **only verified facts**, as literal types, so a typo or an unverified fact is a **compile error**. |
| Lesson source | `bb lint --lab` parses lesson TSX with the TypeScript compiler. It fails on any digit in visible text, attributes, canvas text or quiz copy that doesn't come from a fact. |
| Built site | `apps/lab/tests/audit.ts` plays every lesson in a real browser at phone and desktop sizes. At each step it fails if any visible digit isn't tagged as a verified fact (`data-fact`), the player's own result (`data-measured`), a date (`data-meta`) or a citation (`data-source`). |

The simulation is parameterised by facts too. In the Episode 2 lesson, the jet's pitch error doubles every `F.value("x29_time_to_double")` ms, and its flight computer corrects `F.value("x29_fcs_rate")` times per second. A unit test proves that a textbook pilot with the verified human reaction time can't stabilise it at any gain. That is the episode's point, checked as maths.

## Repository layout

```
packages/schema     zod schema for episodes + Lab contracts (shared by CLI, video and site)
packages/cli        the `bb` CLI
video/              Remotion engine: theme, fx (bloom, grain), 3D building blocks, primitives
episodes/<slug>/    episode.yaml · caption.md · approval.json
                    scenes/   bespoke 3D scenes for the video
                    lab/      the interactive lesson (optional; discovered automatically)
apps/lab/           BlackBox Lab: Astro + Preact static site
  content/          episodes.json (written by bb export) · channel.json (hub links)
  src/kit/          lesson API: createFacts, <Fact>, <Measured>, q`…`, Reticle
  tests/audit.ts    browser audit: fact tags, phone/desktop layout, JS budget, progress
```

## Video workflow

```bash
pnpm bb lint <slug>        # schema, sourced numbers, scenes
pnpm bb approve <slug>     # human approval of script + voice + caption (hash-locked)
pnpm bb voice <slug>       # ElevenLabs narration + word timings (approved only, cached in cache/audio)
pnpm bb assets <slug>      # real photos/footage + maps declared under media: (cached, licences logged)
pnpm studio                # syncs episodes, opens Remotion Studio
pnpm bb mix <slug>         # voice + ducked music bed + SFX, mastered to −14 LUFS / −2 dBTP
pnpm bb export <slug>      # render + mux + cover + caption → CONTENT_EXPORT_DIR, then adds the episode to the Lab hub
```

### Script markup

In a beat's `text`, `*phrase*` marks emphasis (the reticle lock-on) and `|` marks a headline chunk break. Both are stripped before TTS. Every number spoken must be backed by a cited fact.

### Real media

Declare media once under `media:` in episode.yaml, and reference it from a scene with `props.media`:

- **`type: map`:** real geography from Natural Earth (public domain), pre-projected to frame pixels. Render it with the `GeoMap` primitive.
- **`type: photo` / `type: footage`:** set `query` and `source` (wikimedia, then pexels, then unsplash as fallbacks).
  - Only PD, CC0, CC BY and CC BY-SA files are accepted.
  - Pin a result with `pick: N` or `file: "File:…"`.
  - Render it with `MediaBackdrop`.

Fetched files land in `episodes/<slug>/assets/` alongside two files:
- `assets.lock.json`: files are cached and only re-fetched when the spec changes or you pass `--refresh`.
- `LICENSES.md`: attribution for every asset.

## BlackBox Lab

```bash
pnpm --filter @blackbox/lab dev     # local dev server (syncs verified facts first)
pnpm --filter @blackbox/lab build   # static site → apps/lab/dist
pnpm --filter @blackbox/lab check   # fact lint + typecheck + unit tests + build + browser audit
pnpm bb lint --lab                  # just the fact check
```

**Adding a lesson for episode N means adding one folder.** Create `episodes/<slug>/lab/index.ts` exporting `lesson: LessonModule`:
- a title and intro;
- a `Play` component;
- a quiz;
- a model note;
- the fact ids it cites.

The site finds it by glob and gives it a page at `/lab/<slug>/`. It code-splits the lesson so each page ships only its own JS (Episode 2: about 23 KB gzipped). Until a lesson exists, the hub card says "Lesson coming soon".

- **Progress:** a daily streak plus completed-lesson checkmarks, kept in `localStorage`. There are no accounts, cookies, analytics or backend.
- **Accessibility:**
  - every lesson is fully keyboard playable;
  - it respects `prefers-reduced-motion`;
  - it has live status regions;
  - text contrast is at least 4.5:1.

### Deploy

Every push to `main` that touches the site, a lesson, an episode or the schema runs `.github/workflows/lab.yml`:
1. install;
2. fact lint;
3. typecheck;
4. tests;
5. build;
6. browser audit;
7. push `apps/lab/dist` to `backtestbureau/backtestbureau.github.io`.

The push uses a deploy key (`LAB_DEPLOY_KEY`), which can write to that one repository only.

To rotate the key:
1. `ssh-keygen -t ed25519 -N "" -f lab_deploy`
2. Add `lab_deploy.pub` under *backtestbureau.github.io → Settings → Deploy keys*, with write access.
3. `gh secret set LAB_DEPLOY_KEY < lab_deploy`
4. Delete both local files.

## Stack

TypeScript everywhere, in a pnpm workspace:
- **Video:** Remotion 4, @react-three/fiber, three.
- **Lab:** Astro 7 + Preact islands.
- **Schema:** zod 4.
- **Tooling:** tsx for the CLI; ffmpeg for audio mastering and thumbnails; Vitest for unit tests; Playwright for the browser audit.
