# RƎMIT — Think Forward. Type Backward.

**REMIT** (`TIMER` spelled backwards) is a calm, focus-driven 60-second daily arcade game built on **Reddit Devvit Web**.

Blocks fall down the playfield. **Green (`→`)** means type it forward. **Red (`←`)** means type it backward. Answers auto-submit the instant you match—no Enter key, no lives, no flashing distractions.

---

## How to Play

1. Open the post and tap **Play Daily** (or switch to **Classic** / **Math** Free Play in the header).
2. Watch falling blocks:
   - **Green (`→`):** Type the word or math result **forward** (e.g., `MUSIC →` → `MUSIC`, `7 + 5 →` → `12`).
   - **Red (`←`):** Type the word or math result **backward** (e.g., `← TIMER` → `REMIT`, `← 8 × 3` → `42`).
3. Matches clear automatically and earn **1 point**.
4. Missed blocks vanish at the bottom with **zero penalty**.
5. Score as many points as you can before the **60-second timer** ends.

---

## Daily REMIT (7-Day Rotation)

Every UTC day (`REMIT #001`, `#002`, ...) generates a shared deterministic challenge and themed word pool using the same falling-block engine:

| Day | Challenge | Rule |
|---|---|---|
| **Mon** | **Brain Flip** (`Aa`) | Forward & reverse themed words |
| **Tue** | **Number Crunch** (`42`) | Forward & reverse 2-digit arithmetic |
| **Wed** | **Identity Crisis** (`⇄`) | Untargeted blocks flip direction mid-fall |
| **Thu** | **Missing Pieces** (`A_E`) | Masked words (`M_SIC`) — type the full word forward/reverse |
| **Fri** | **Double Trouble** (`A+2`) | Words & math mixed together |
| **Sat** | **False Friends** (`↔`) | Reversible word pairs (`LIVE`/`EVIL`, `STOP`/`POTS`) |
| **Sun** | **Overload** (`∞`) | Mix of the week's rules |

- **Daily Leaderboard:** Resets every UTC day so everyone competes on a fresh board.
- **Participation Streaks:** Track your `M T W T F S S` streak on Today’s Daily Challenge.
- **Share to Comments:** Post your run summary with earned playstyle titles (`👑 Top of the Sub`, `🧊 Zero Hesitation`, `🙃 Backwards Native`, `🐶 Underdog`, and more).

---

## Free Play Modes

- **Classic:** Progressive 3→7 letter English words (`random-words`) that scale smoothly with your score.
- **Math:** 4-tier arithmetic (`+`, `-`, `×`, exact `÷`) starting with friendly even numbers and scaling up as you warm up.

---

## Tech Stack

- **Platform:** Reddit Devvit Web (Inline Splash + Expanded Game View)
- **Frontend:** React 19, TypeScript, Tailwind CSS 4, Vite
- **Backend:** Hono serverless API (`@devvit/web/server`)
- **Persistence:** Devvit Redis (Sorted Sets for leaderboards, single-use run tokens for server-side score validation, participation streaks)
- **Audio:** Procedural Web Audio API SFX

---

## Development

```bash
npm install
npm run dev          # Start live Devvit playtest on your test subreddit
npm run test:types   # TypeScript check
npm run build        # Production Vite build
npx devvit upload    # Upload private/unlisted build to Reddit
```
