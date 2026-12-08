# CALIBER

Find your lifter type. Enter a few lifts and get an archetype, an age- and
bodyweight-adjusted percentile, and a card built to post — plus friend
challenges and head-to-heads, all carried in the URL (no accounts, no backend
database). Live at [caliberlifts.app](https://caliberlifts.app).

## Stack

- Vite + React 18 + TypeScript + Tailwind CSS v4, deployed on Vercel
- `html-to-image` for the card / Story PNG exports (rendered client-side)
- Vercel Edge Functions: [`api/r.tsx`](api/r.tsx) (per-result link-preview
  meta for `/r` links) and [`api/miss.ts`](api/miss.ts) (logs lift searches
  that found nothing)
- Analytics: PostHog (lazy-loaded after first paint) + Vercel Web Analytics.
  All events go through `trackEvent` in [`src/lib/analytics.ts`](src/lib/analytics.ts);
  add `?debugEvents=true` to any URL to log them to the console.

```bash
npm install
npm run dev     # local dev
npm test        # vitest: scoring, classifier, share links, reducer, head-to-head, copy/data consistency
npm run build   # tsc -b && vite build -> dist/
```

Copy `.env.example` to `.env.local` and set `VITE_PUBLIC_POSTHOG_KEY` to send
PostHog events locally; without it PostHog stays off.

## Flow

Landing → **You** (sex, bodyweight + kg/lb, age) → **Lifts** (bench, squat and
deadlift preloaded; search or browse ~60 lifts; reps 1–15) → reveal → result.

- The draft lives in `sessionStorage`, and quiz screens are history entries, so
  browser Back/Forward and refresh never lose input. "Edit my lifts" on the
  result goes back to the lifts screen with everything filled in.
- The comparison group (everyone / people who lift / serious lifters) is a
  toggle on the result, defaulting to "people who lift".
- Switching kg↔lb converts whatever is already typed.

## Scoring

All math runs in kg ([`src/lib/scoring.ts`](src/lib/scoring.ts), constants in
[`src/data/standards.ts`](src/data/standards.ts)):

1. Estimated 1RM — Epley, `w × (1 + reps/30)`; reps capped at 15.
2. Bodyweight ratio, then age adjustment (`ratio / ageCoeff(age)`, a gentle
   curve that peaks at 24–34).
3. Placed on per-sex StrengthLevel standards (transcribed at a reference
   bodyweight; female tables are sourced separately, never male × factor),
   scaled by the comparison group (general 0.72 / lifters 1.0 / serious 1.15).
4. Piecewise-linear percentile. Tiers: Novice ≥20th, Intermediate ≥50th,
   Advanced ≥80th, Elite ≥95th, World Class ≥99th.

Only lifts with a verified standard are ranked; others are shown as "not
ranked". The Strength Score is the mean ranked-lift percentile × 10 (0–1000).
DOTS (IPF coefficients) shows when squat, bench and deadlift are all entered.

## Lifter types

[`src/lib/classify.ts`](src/lib/classify.ts) uses compound lifts only and needs
at least one upper and one lower compound (otherwise the card shows a teaser).
In order: Specialist (Deadlift Demon / Squat Monster / Bench Boss / Press
Machine) → Different Breed → Prospect → Glass Cannon → Mirror Athlete → The Mule
→ Powerbuilder. Copy, colours and rivals live in
[`src/data/archetypes.ts`](src/data/archetypes.ts). There are no rarity
percentages: add them only from real data.

## Sharing

- `/r?…` encodes the inputs (weights in kg); the page recomputes everything, so
  a link always reproduces the card. Links are validated with the same bounds
  as the quiz.
- `&c=1` makes a link a challenge. Taking a challenge produces a head-to-head
  (`&vs=<challenger>`); both sides are ranked against the same comparison group.
- Results generated on a device are remembered in `localStorage`, so `/r`
  frames itself: your own result gets share actions, a verdict sent back to you
  shows the matchup from your side, and anyone else's link is shown read-only
  with a "find my type → compare" CTA.
- Shared links carry `sid` (random share id) + `utm_source=caliber_share`; the
  landing visit records them as `touch_share_id` / `touch_medium` on every event.
- Card and Story (1080×1920, inside Instagram's safe zones) are pre-rendered
  after the reveal settles, then handed to the OS share sheet where supported
  (download elsewhere).
- Link previews: `api/r.tsx` points `og:image` at `public/og/<type>.jpg`.
  Regenerate them after changing a type's name, colour or tagline:
  `node scripts/gen-og.mjs` (needs Playwright; a test fails if one is missing).

Brand, handle and canonical domain: [`src/config.ts`](src/config.ts).

## Deploying

Vercel builds `dist/` and deploys `api/*` as Edge Functions; `vercel.json`
rewrites `/r` → `/api/r`. If that function can't load the SPA shell, it
redirects to `/?<same params>`, which the app also renders as a result.
