# REMIT — Technical Architecture

## 1. Platform & Stack

| Layer | Technology |
|---|---|
| Platform | Reddit Devvit Web (Inline + Expanded Post Views) |
| Language | TypeScript (strict) |
| Frontend | React + TypeScript + Tailwind CSS (Vite) |
| Game Loop | `requestAnimationFrame` with delta-time (`dt`) |
| Rendering | React UI + DOM refs with CSS `transform: translate3d(...)` for falling blocks |
| Audio | Procedural Web Audio API (zero external audio files) |
| Persistence | Devvit Redis (Hashes + Sorted Sets) |

## 2. Directory Structure (Target)

```text
/
├── src/
│   ├── client/               # Devvit Web frontend (HTML/CSS/TS)
│   │   ├── engine/
│   │   │   ├── GameEngine.ts       # Main loop, timer, state machine
│   │   │   ├── BlockGenerator.ts   # Seeded PRNG + Word/Math generators
│   │   │   ├── AnswerValidator.ts  # Buffer matching & auto-submit
│   │   │   └── SoundManager.ts     # Web Audio API synth effects
│   │   ├── input/
│   │   │   ├── InputController.ts  # Unified input dispatcher
│   │   │   ├── VirtualKeyboard.ts  # Custom QWERTY for Classic
│   │   │   └── NumericKeypad.ts    # Custom 3x4 keypad for Math
│   │   ├── ui/
│   │   │   ├── ArenaView.ts        # Block DOM pool & shatter animations
│   │   │   ├── LeaderboardModal.ts # Top 10 + player rank
│   │   │   └── Overlays.ts         # Settings, Help, Game Over
│   │   ├── main.ts
│   │   └── style.css
│   ├── server/               # Devvit server endpoints (Express/Hono)
│   │   ├── index.ts          # API routes (/api/init, /api/start, /api/score, /api/leaderboard)
│   │   ├── redis.ts          # Sorted set & run-token helpers
│   │   └── validator.ts      # Server-side score & seed validation
│   └── shared/               # Shared types & deterministic generator logic
│       ├── types.ts          # Block, GameMode, RunPayload, LeaderboardEntry
│       └── prng.ts           # Mulberry32 seeded PRNG + daily seed helper
├── devvit.json
├── package.json
├── PLAN.md
├── DESIGN.md
├── ARCHITECTURE.md
└── README.md
```

## 3. Core Data Model

```ts
export type GameMode = "classic" | "math";
export type Direction = "forward" | "reverse";

export interface Block {
  id: string;
  content: string;     // e.g. "CHAOS" or "8 × 3"
  answer: string;      // e.g. "SOAHC" or "42"
  direction: Direction;
  position: { x: number; y: number };
  speed: number;       // px per second
}
```

## 4. Deterministic Daily Seed & Shared Logic

- **Daily Seed:** Derived from UTC date string (e.g., `YYYY-MM-DD:classic` or `YYYY-MM-DD:math`) hashed into a 32-bit integer for `mulberry32`.
- Putting `prng.ts` and block-generation rules in `src/shared/` guarantees the client and server generate the **exact same sequence** for any given seed.

## 5. Devvit Redis & Server-Side Validation

### Redis Keys (Post-Scoped)
- `lb:{postId}:{mode}:daily:{YYYY-MM-DD}` — Sorted Set (`member = username`, `score = bestScore`)
- `lb:{postId}:{mode}:alltime` — Sorted Set (`member = username`, `score = bestScore`)
- `run:{runId}` — Temporary Hash/JSON (`username`, `mode`, `seed`, `startedAt`) with 120s TTL

### Score Validation Flow
1. **Start Run (`POST /api/run/start`):** Server generates a `runId`, records `startedAt = Date.now()` and the `seed` in Redis (TTL 120s), and returns `{ runId, seed }`.
2. **Play:** Client tracks cleared block indices/answers during the 60s round.
3. **Submit Score (`POST /api/run/submit`):** Client sends `{ runId, clearedCount, events }`.
4. **Verify:** Server checks:
   - `runId` exists and belongs to the authenticated Reddit user (`context.userId` / `username`).
   - Elapsed time is within valid bounds (e.g. `<= 70s` allowing network latency).
   - `clearedCount` matches valid, non-duplicate block indices from the deterministic `seed` and stays within human-possible input rates.
   - Delete `runId` after submission (prevents replay attacks).
   - Update Redis sorted sets only if `newScore > currentBest`.
