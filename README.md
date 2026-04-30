# Guess The Year

Mobile-first, single-page web game. Listen to a 10-second snippet of a live
recording, guess what year it&rsquo;s from. Five rounds. Final score.

The current source is the **Grateful Dead** etree collection on
[archive.org](https://archive.org/details/GratefulDead) (~18,000 live shows).
The game engine itself is band-agnostic so the same UI can later be wired to
King Gizzard, Phish, or any other artist with a public live archive.

## Stack

- Next.js 16 (App Router, Turbopack)
- React 19
- TypeScript
- Tailwind CSS v4
- Zustand (game state, persisted to `localStorage`)

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Repo & hosting

Source: [github.com/Petro5nackonic/gty](https://github.com/Petro5nackonic/gty).

**Vercel (mobile-friendly URL)**

1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. **Add New Project** → import **Petro5nackonic/gty**.
3. Framework preset: Next.js (default). Root directory: `.` Build: `npm run build`, output: handled by Next.
4. Deploy. Vercel will assign a `*.vercel.app` URL; open it on your phone.

No environment variables are required for the MVP (archive.org is called from server routes at fetch time).

## Architecture

```text
gty-game/
├── app/                              # Next.js App Router pages + route handlers
│   ├── page.tsx                      # Home / "Play"
│   ├── how-to-play/page.tsx          # Onboarding
│   ├── play/page.tsx                 # In-game round (audio + year wheel)
│   ├── play/result/page.tsx          # Round result reveal
│   ├── play/summary/page.tsx         # Final score summary
│   └── api/game/new/route.ts         # Server route: pick fresh rounds
│
├── components/                       # All UI is band-agnostic
│   ├── ui/                           # Generic primitives
│   └── game/                         # Game-specific composition
│       ├── RoundHeader.tsx           # Score / Round X-of-N indicator
│       ├── SnippetPlayer.tsx         # 10s seekable clip + progress bar
│       ├── SpeedBonusFloater.tsx     # The "+150" decaying score ticker
│       ├── YearWheel.tsx             # Horizontal year picker (touch + mouse)
│       ├── VerdictHeadline.tsx       # "Nailed it!" / "So close!" / etc.
│       ├── GuessGauge.tsx            # Your-vs-correct year reveal
│       ├── ShowContextCard.tsx       # Date + venue card after reveal
│       ├── ScoringSummary.tsx        # Accuracy + speed bonus breakdown
│       └── GuessOMeter.tsx           # Histogram of all-player guesses
│
├── lib/
│   ├── game/                         # PURE, BAND-AGNOSTIC game engine
│   │   ├── types.ts                  # RoundSeed, GameSession, Source contract
│   │   ├── scoring.ts                # scoreRound(), verdictForDistance()
│   │   ├── snippet.ts                # pickSnippet(), mulberry32 seedable rng
│   │   ├── store.ts                  # Zustand session store (client only)
│   │   └── constants.ts              # ROUNDS_PER_GAME, store keys
│   │
│   └── sources/grateful-dead/        # One implementation of the Source contract
│       ├── config.ts                 # Year range, collection, padding values
│       ├── archive.ts                # archive.org search + metadata fetch
│       └── source.ts                 # `Source` adapter that emits RoundSeed[]
│
└── public/
```

## Portability

The engine is split intentionally so it can be lifted into other apps:

- **Anything in `lib/game/` is pure** &mdash; no network, no source-specific
  logic, no Grateful Dead references. It expects an array of `RoundSeed` from
  somewhere and emits scores. Drop this folder into another Next.js or React
  app and it will work unchanged.
- **`lib/sources/<artist>/` adapters** implement the `Source` contract from
  `lib/game/types.ts`. To add King Gizzard later, write
  `lib/sources/king-gizzard/source.ts` that returns `RoundSeed[]` and add an
  API route that calls its `pickRounds(count)`.

## Game mechanics

| Aspect | Value |
|---|---|
| Rounds per game | 5 |
| Snippet length | 10 seconds |
| Year range (Grateful Dead) | 1965 &ndash; 1995 |
| Snippet selection | Random 10s window inside the middle of a track (30s padding from start/end) |
| Source ranking | SBD &raquo; MATRIX &raquo; AUD; ties broken by archive.org rating |

### Scoring

```
Round score = Accuracy Bonus (0..50, exponential decay by year distance)
            + Quick Guess Bonus (linear: 150 if instant, 0 at 10s)
```

Calibrated so an exact, fast guess scores ~168 points (matching the Figma
prototype example). The full code is in `lib/game/scoring.ts` and is
trivially re-tunable.

## Roadmap

This is the **Phase 1** MVP: fully client-side, single-player, fresh five
rounds each game. Future phases:

- **Phase 2** &ndash; persistence: per-song histogram, leaderboards,
  daily-challenge with a deterministic seed (`mulberry32 + dailySeed`
  helpers are already in `lib/game/snippet.ts`). Recommended host: Vercel KV.
- **Phase 3** &ndash; async multiplayer (the "Your Games" home section in the
  original Figma), invite codes, push-style notifications.

## Notes / non-goals

- The audio comes from archive.org&rsquo;s GratefulDead etree collection. The
  game does not redistribute audio &mdash; it streams from archive.org with
  range-request seeking.
- No Grateful Dead trademarks or "Steal Your Face" artwork are used. The
  brand mark in `components/ui/BrandMark.tsx` is an original lightning sigil
  in the same visual register as the Figma prototype.
