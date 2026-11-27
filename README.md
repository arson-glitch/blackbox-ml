# blackbox-ml — short-video motion engine for @blackbox.ml

Remotion + @remotion/three engine for 1080×1920 "Hidden Systems" shorts.

## Workflow

```bash
pnpm bb lint <slug>        # schema, sourced numbers, scenes
pnpm bb approve <slug>     # human approval of script + voice + caption (hash-locked)
pnpm bb voice <slug>       # ElevenLabs narration + word timings (approved only, cached in cache/audio)
pnpm bb assets <slug>      # real photos/footage + maps declared under media: (cached, licences logged)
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

## Real media

Declare media once under `media:` in episode.yaml and reference it from a scene with `props.media`:

- `type: map` — real geography from Natural Earth (public domain), pre-projected to frame pixels;
  render with the `GeoMap` primitive (route draw, `highlight: railroads`, `state: dimmed`, `zoom`).
- `type: photo` / `type: footage` — `query` + `source` (wikimedia → pexels → unsplash fallbacks).
  Only PD / CC0 / CC BY / CC BY-SA (no NC/ND) are accepted. Use `pick: N` to take the next result or
  `file: "File:…"` to pin an exact Commons file. Render with `MediaBackdrop` (dark grade, Ken Burns, HUD).

Fetched files land in `episodes/<slug>/assets/` with `assets.lock.json` (never re-downloaded unless the
spec changes or `--refresh`) and `LICENSES.md` (attribution for every asset). Pexels/Unsplash need
`PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY` in `.env`; Wikimedia and Natural Earth need no key.
