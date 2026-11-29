# Product

<!-- impeccable:product-schema 1 -->

<!-- Written by `impeccable init` from the owner's brief (2026-11-29). Lines marked (inferred) come from the repo, not the brief. -->

## Platform

web

## Users

Viewers of the BlackBox short videos (Instagram Reels, YouTube Shorts, TikTok) who tap through from an episode, mostly on a phone (inferred: traffic arrives from mobile short-video apps). They have just watched a ~45-second episode and want to try the system it explained.

## Product Purpose

BlackBox Lab is where a viewer plays the system from each episode, then takes a short quiz. Success: the viewer plays the lesson for the episode they just watched, finishes the quiz, and comes back for the next episode.

## Positioning

The lesson and the video are built from the same verified, cited fact file, so every number the viewer sees in the Lab is a sourced fact or their own measured result. A generic explainer site cannot truthfully claim that.

## Operating Context

- One episode, one lesson: play (a hands-on simulation), then quiz, then a result screen.
- Episode cards are added automatically by `bb export`; some episodes ship before their lesson ("lesson coming soon").
- Progress and a daily streak are kept in the visitor's browser (localStorage). No accounts.
- Static Astro + Preact islands site, deployed by a GitHub Action to backtestbureau.github.io.

## Capabilities and Constraints

- Fact audit must keep passing: every visible digit sits inside `[data-fact]`, `[data-measured]`, `[data-meta]` or `[data-source]` (`bb lint --lab`, `tests/audit.ts`).
- Phone (390×844, touch) and desktop (1280×800) without horizontal scroll; lesson JS under 200 KB.
- The deploy workflow and the manifest format written by `bb export` are not to be changed.

## Brand Commitments

- Name: BlackBox (handle @blackbox.ml). Line: "Hidden systems. How things really work."
- Faceless, dark and cinematic; obsidian cube logo (`public/avatar.jpg`).
- Cyan and crimson carry meaning from the videos: cyan = cool / under control, crimson = hot / failure. Keep both.
- HUD and wireframe language belongs to the lesson instruments and the episode covers, not repeated as page chrome.
- Not cream/serif, not acid-green-on-black, not a broadsheet, not a SaaS marketing site, not a LearnML-style education site.

## Evidence on Hand

- Episode covers: `public/episodes/<slug>/cover.jpg` (9:16 stills from the videos).
- Lessons: `episodes/<slug>/lab/` (EP 002 "Fly the X-29" is live; EP 001 and EP 003 have no lesson yet).
- Fact files and sources per episode (generated into `src/generated/facts/`).
- No testimonials, user counts or press exist; none may be invented.

## Product Principles

1. The system is the hero: get the viewer's hands on it before explaining it.
2. Every number is earned: a verified fact or the viewer's own measurement, never decoration.
3. Same world as the video, quieter: the page frames the episode, it does not compete with it.
4. Honest about scope: simplified models say what they leave out, and where the sources are.

## Accessibility & Inclusion

Keyboard-playable lessons (Space/Enter and arrow controls), visible focus, reduced motion respected, touch targets of at least 44px (inferred from the existing code and audit).
