# REMIT — Build Plan (3-Day Sprint + Day 4 Playtest)

> **Target:** Ship a polished, launch-ready Devvit Web daily arcade game for **Reddit Game of the Day Hackathon 2026** (Deadline: Dec 8, 2026 @ 6:00 PM PST / Dec 9 @ 7:30 AM IST).

## Schedule Overview

- **Day 1 (Today):** Planning docs, Devvit Web project setup, core falling-block engine, Classic Mode (words), 60s timer, score, game-over & instant replay.
- **Day 2:** Custom mobile QWERTY keyboard, Numeric Keypad, Math Mode, deterministic Daily Seeded challenges, Settings & Instructions overlays.
- **Day 3:** Reddit user identity, Devvit Redis persistence, post-specific & daily leaderboards (Top 10 + player rank), server-side score validation, one-tap comment score sharing, Web Audio API SFX, block destruction animations.
- **Day 4:** Live playtesting on desktop + Android/iOS Reddit apps, difficulty/speed curve tuning, extra features (if desired: mirrored/scrambled keyboard modifiers or mixed mode), README, demo post & <1 min video.

---

## Day 1 — Setup & Core Playable Loop

- [ ] Write `PLAN.md`, `DESIGN.md`, `ARCHITECTURE.md`
- [ ] Scaffold Devvit Web project (`npm create devvit@latest`)
- [ ] Build single-screen responsive shell (Header, HUD, Arena, Input area)
- [ ] Implement `requestAnimationFrame` game loop with delta-time movement
- [ ] Implement `Block` spawning, falling, and bottom-edge expiration (no penalty)
- [ ] Implement Classic Mode word pool (curated 4–7 letter words, no awkward/offensive words)
- [ ] Implement forward (`→` Green) & reverse (`←` Red) answer auto-submission
- [ ] Implement 60-second countdown timer, score counter, and Game Over / Replay flow

## Day 2 — Mobile Input, Math Mode & Daily Seed

- [ ] Build custom on-screen **QWERTY keyboard** (zero native mobile keyboard / autocorrect interference)
- [ ] Build custom **Numeric Keypad** (`1-9`, `C`, `0`, `⌫`) for Math Mode
- [ ] Support physical keyboard seamlessly on Desktop alongside optional on-screen keyboard
- [ ] Implement **Math Mode** generator (`+`, `-`, `×`, exact `÷`, strictly 2-digit positive integer answers)
- [ ] Implement **Daily Seeded PRNG** (UTC date seed so all players get the same daily block sequence) + Free Play / Practice toggle
- [ ] Add compact **Settings** (Mode, Sound, Keyboard toggle) & **How to Play** overlays

## Day 3 — Reddit Competition & Arcade Polish

- [ ] Integrate Reddit user context (`u/username`) via Devvit server endpoints
- [ ] Set up **Devvit Redis** sorted sets for Daily & All-Time post leaderboards (Classic & Math separated)
- [ ] Implement lightweight **server-side score validation** (run token, seed verification, timing & rate sanity checks)
- [ ] Build **Inline Post** preview (Title, Play CTA, Personal Best, Top 3 preview) & **Expanded View** leaderboard
- [ ] Add **Share Result to Comments** (formatted summary like `REMIT #01 | Classic: 42 | 🟩24 🟥18`)
- [ ] Add procedural **Web Audio API** sound effects (key tap, block shatter, reverse chime, countdown tick, game over)
- [ ] Add crisp **block destruction animations** & subtle difficulty ramp over the 60s round

## Day 4 — Playtest, Tune & Extra Polish

- [ ] Playtest on Reddit Desktop, Android, and iOS apps
- [ ] Tune block spawn cadence, fall speed, and word/math difficulty curve based on real runs
- [ ] Optional bonus modifiers (e.g., Mixed Word+Math mode or Mirrored Keyboard challenge) if core is rock-solid
- [ ] Finalize root `README.md` (how to play, architecture, Devvit setup)
- [ ] Upload privately to Devvit (do **not** submit to public App Review), create live demo post in test subreddit (<200 members), and prepare Devpost submission
