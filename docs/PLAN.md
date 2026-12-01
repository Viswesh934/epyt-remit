# REMIT — Build Plan (Daily REMIT + Free Play)

> **Target:** Ship **REMIT** for **Reddit Game of the Day Hackathon 2026** (Deadline: Dec 8, 2026 @ 6:00 PM PST / Dec 9 @ 7:30 AM IST).

## Core Structure: Two Ways to Play

1. **Daily REMIT (Main Attraction):**
   - Deterministic UTC daily challenge (`REMIT #001`, `#002`, ...) shared by every player.
   - Daily rotating rule modifier + themed word pool, using the **exact same falling-block engine**.
   - Daily resetting leaderboard (Top 10 + player rank) + **7-day participation streak** (`M T W T F S S`) so everyone has a reason to return daily.
2. **Free Play (Practice):**
   - Unlimited **Classic** (3→7 letter progressive words) and **Math** (2-digit arithmetic).

## Weekly Rule Rotation (Deterministic by UTC Day)

| Day | Name | Rule |
|---|---|---|
| Mon | **Brain Flip** | Standard forward & reverse themed words |
| Tue | **Number Crunch** | Forward & reverse 2-digit arithmetic |
| Wed | **Identity Crisis** | Blocks flip direction (`→` ↔ `←`) once mid-fall |
| Thu | **Missing Pieces** | Words with a missing letter (`T_MER`); type full word forward/reverse |
| Fri | **Double Trouble** | Words + Math mixed (QWERTY + 0–9 number row) |
| Sat | **False Friends** | Reversible word pairs (`LIVE/EVIL`, `STOP/POTS`, `STAR/RATS`) |
| Sun | **Overload** | Mix of the week's rules |

---

## Completed (Days 1–2 Core)

- [x] Planning docs (`PLAN.md`, `DESIGN.md`, `ARCHITECTURE.md`) & GitHub repo (`Viswesh934/epyt-remit`)
- [x] Devvit Web React + Vite + Hono scaffold
- [x] Tactile arcade cabinet UI (`RƎMIT` mirrored-E logo, dot-matrix well, 3D beveled blocks, mechanical keycaps)
- [x] `requestAnimationFrame` loop, 60s timer + quiet progress bar, auto-submit, live target lock, dead-buffer indicator
- [x] `random-words` pool with 3→7 letter progressive scaling + 2-digit Math mode
- [x] Procedural Web Audio API SFX + Sound/Keypad/Help/Settings overlays

## Remaining Sprint

### Step 1 — Daily Challenge Engine (`src/shared/daily.ts`)
- [ ] Implement UTC day number (`REMIT #NNN`) and 7-day deterministic modifier config
- [ ] Add curated **Themed Word Pools** (Space, Tech, Mythology, Food, Palindromes, Reversible Pairs)
- [ ] Support `Identity Crisis` (mid-fall direction flip), `Missing Pieces` (masked letter display), and `Double Trouble` (mixed word + math with `0–9` row above QWERTY)
- [ ] Add **Daily REMIT** vs **Free Play (Classic / Math)** selector in header + Daily banner on Start

### Step 2 — Devvit Redis Persistence, Validation & Streaks (`src/server/`)
- [ ] `/api/init` — return Reddit `username`, today's Daily challenge metadata, personal best, and 7-day streak
- [ ] `/api/run/start` — issue `runId`, `seed`, `startedAt` in Redis (120s TTL)
- [ ] `/api/run/submit` — validate `runId` + timing, update Daily sorted set (`lb:{postId}:daily:{YYYY-MM-DD}`), update user's participation streak (`M T W T F S S`), return new Daily Rank & Streak
- [ ] `/api/leaderboard` — Top 10 + current player's rank & score
- [ ] `/api/share` — one-tap **Share Daily Result to Comments**

### Step 3 — Daily Result Card, Leaderboard Modal & Inline Splash
- [ ] Build **Daily Result** Game Over card (`REMIT #NNN`, Challenge Name, Score, Daily Rank, Streak + `M T W T F S S` tracker, Share to Comments, Play Again)
- [ ] Build **Leaderboard Modal** (`🏆` button in header: Today's Top 10 + Your Rank)
- [ ] Update [splash.tsx](file:///f:/Remit/epyt-remit/src/client/splash.tsx) inline post to show today's **REMIT #NNN** challenge name & theme

### Step 4 — Playtest & Submit (Day 4)
- [ ] Test live on Desktop + Reddit Android & iOS apps (`npm run dev`)
- [ ] Update root `README.md` with how-to-play & architecture
- [ ] Private `devvit upload`, live demo post in test sub (`< 200` members), and Devpost submission
