# REMIT — Design Philosophy

**REMIT — Think forward. Type backward.**

## 1. Core Pillars

### Designed for Deep Concentration (Anti-Distraction)
Modern feeds and mobile games fragment attention with flashing badges, screen shake, and mid-game popups. REMIT is built to **train and hold concentration**:
- **Quiet Visual Field:** Muted dark background and subtle grid lines. Nothing animates or flashes unless it is a falling block or a clean, brief dissolve when you solve one.
- **Cognitive Engagement Over Reflex Mashing:** Switching between forward (`→` Green) and reverse (`←` Red) forces active working memory—players must pause for a split second, mentally flip the word or number, and type with intent.
- **Calm, Steady Pacing:** Blocks fall at a readable, predictable cadence. No chaotic screen-flooding, no pulsing red panic timer, and no floating `+1` / `COMBO x5!` text stealing your eyes from the next block.
- **Clean Feedback:** Solving a block gives a crisp, understated dissolve and a soft tactile click—confirming success without breaking flow.

### The 5-Second Rule
A player opening a Reddit post should understand how to play within 5 seconds without reading a manual:
- **Green + `→`**: Type it **forward**.
- **Red + `←`**: Type it **backward**.
- Type the right characters; the block **auto-submits and clears** the moment the buffer matches.

### Zero-Friction Arcade Flow
- **No lives, no health bars, no penalties** for missed blocks. If a block hits the bottom, it simply vanishes. The only boundary is the 60-second clock.
- **No "Enter" key required.** Auto-submit on exact match keeps the flow state uninterrupted.
- **Instant Replay.** Game Over → one tap to run it back immediately.

### Single-Screen Discipline
The entire game lives inside one viewport with zero scrolling:
- **Top Bar:** Title, Leaderboard (`Trophy`), Settings (`Gear`), Help (`?`).
- **HUD:** `Time: 00:60` and `Score: 0`.
- **Arena:** Clean dark canvas with a subtle grid so falling blocks pop.
- **Input Dock:** Live typed buffer + custom keyboard/keypad anchored at the bottom.

## 2. Visual & Accessibility Design

- **Color + Shape Redundancy:** Never rely on color alone. Green blocks always carry a right arrow (`→`), and Red blocks always carry a left arrow (`←`).
- **High-Contrast Typography:** Monospace or crisp geometric sans-serif on blocks so letters like `I`, `l`, `O`, `0` and digits are unambiguous at a glance.
- **Minimal Distraction:** Subtle background grid; particle/shatter burst only on successful destroy so the eye stays locked on incoming blocks.

## 3. Mobile-First Input Philosophy

Native mobile keyboards break fast typing games (autocorrect, predictive bars, viewport resizing, lag).
- **Classic Mode:** Custom built-in QWERTY layout with generous touch targets and a backspace key.
- **Math Mode:** Large 3×4 numeric keypad (`1–9`, `C`, `0`, `⌫`) for thumb-friendly speed.
- **Desktop:** Physical keyboard works out of the box; on-screen keyboard can be toggled off for a larger arena.

## 4. "Reddit-y" & Daily Loop

- **Daily Seed:** Every UTC day generates a shared deterministic sequence of blocks per mode so players compete on equal footing—just like Wordle or daily speedruns.
- **Unlimited Retries:** Players can replay today's seed as many times as they want to optimize muscle memory and climb the post leaderboard.
- **Comment Banter:** One-tap shareable score card summarizing score and forward/reverse split encourages players to compare runs in the Reddit comments.
