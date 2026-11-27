# blackbox-ml — short-video motion engine for @blackbox.ml

Remotion + @remotion/three engine for 1080×1920 "Hidden Systems" shorts.

## Workflow

```bash
pnpm bb lint <slug>        # schema, sourced numbers, scenes
pnpm bb approve <slug>     # human approval of script + voice + caption (hash-locked)
pnpm bb voice <slug>       # ElevenLabs narration + word timings (approved only, cached in cache/audio)
pnpm studio                # syncs episodes, opens Remotion Studio
```

## Layout

- `packages/schema` — episode.yaml schema, script markup, timeline builder (shared by CLI and video)
- `packages/cli` — the `bb` CLI
- `video/src/engine` — generic engine: theme, fx (bloom, grain), 3D building blocks, layers
  (headline, stat counter), primitives + typed registry, `EpisodeComposition`
- `episodes/<slug>/` — `episode.yaml`, `caption.md`, `approval.json`, and bespoke
  `scenes/<Name>.tsx` (default-export a `SceneComponent`, import the engine from `@engine`)

## Script markup

In a beat's `text`: `*phrase*` = emphasis (reticle lock-on), `|` = headline chunk break.
Both are stripped before TTS. Every number spoken must be backed by a cited fact.
