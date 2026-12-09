# Accounts (optional sign-in + sync)

The test still needs no account. Signing in only makes saved cards and the goal
follow a person to every device. With the env vars unset, every sign-in surface
hides and the app behaves exactly as before.

## How it works

- **Sign-in:** email, then a 6-digit code (Supabase Auth, no password). A code,
  not a magic link, because most visitors are in TikTok/Instagram's in-app
  browser, where a link opens a different browser without the session. Google
  sign-in is blocked inside those webviews, so it is not offered yet.
- **Data:** one row per user in `public.caliber_state` (history `[{q,t}]`,
  clear timestamp, goal). Row-level security: each user reads/writes only their
  own row. Schema: `supabase/migrations/0001_accounts.sql`.
- **Sync:** pull, merge, push. Union of both sides, one card per set of lifts,
  newest wins, max 20; a "Clear" on any device wins over older cards; newest
  goal (or goal-clear) wins. Runs on sign-in, after each new card or goal
  change, and when the tab comes back into view. Rules: `src/lib/sync-merge.ts`.
- **Cost on the landing:** none. `account-lite.ts` is tiny; the Supabase client
  is a lazy chunk loaded only when someone opens sign-in or already has a session.
- **Delete account:** `DELETE /api/account` (Vercel edge function) verifies the
  user's token, then deletes the auth user with the service-role key; the row
  goes with it (`on delete cascade`). Cards on the device stay.
- **Analytics:** PostHog `identify(user.id)` on sign-in, `reset()` on sign-out.
  The email is never sent to PostHog. Events: `account_open`,
  `account_code_sent`, `account_signed_in`, `account_signed_out`,
  `account_deleted`, `account_nudge_clicked`.

## Setup (owner, ~15 minutes)

1. Create a Supabase project (free plan is fine to start).
2. SQL editor → run `supabase/migrations/0001_accounts.sql`.
3. Authentication → Email templates → **Magic Link** template: include the code,
   for example `Your Caliber code is {{ .Token }}`. (Supabase sends this
   template for email-code sign-in.) Also set the subject, e.g. "Your Caliber code".
4. Authentication → SMTP: connect a sender (e.g. Resend) with a
   caliberlifts.app address. Supabase's built-in sender is rate-limited to a
   handful of emails per hour and is only for testing.
5. Vercel → caliber project → Environment Variables (Production + Preview):
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   Redeploy.

Free-plan note: Supabase pauses a free project after a week with no requests.
While paused, sign-in fails gracefully and cards stay on the device. Upgrade
to Pro once real people are signing in.

## Private leagues

Invite-only leaderboards for a friend group, gym, school or team, on top of
accounts. Routes: `/leagues` (mine, create, join by code), `/leagues/:id`
(the board), `/join/:code` (invite link).

- **Setup:** after `0001_accounts.sql`, run `supabase/migrations/0002_leagues.sql`
  in the SQL editor. No new env vars.
- **Data:** `profiles` (display name, visible only to you and people who share a
  league with you), `leagues` (name, kind, 6-character code, owner),
  `league_members` (each member's newest card `card_q` and the card they joined
  with `base_q`). A league is invisible until you join; joining and creating go
  through `join_league()` / `create_league()` (security definer), and
  `league_preview()` shows only name, kind and size for an invite link.
- **Fairness:** scores are never stored. Every board recomputes from the lifts
  in each card and ranks everyone against the same group (gym-goers), so
  picking an easier comparison group gains nothing. Lift boards rank by
  age/bodyweight-adjusted percentile, not raw kilos.
- **Moderation:** the owner can remove members or delete the league; anyone can
  leave. Limits: 10 leagues per owner, 200 members per league.
- **Freshness:** opening a league posts your newest saved card to every league
  you're in. "Most improved" counts from the card you joined with.
- **Events:** `leagues_viewed`, `league_created`, `league_joined`,
  `league_invite_shared`, `league_left`, `league_member_removed`,
  `league_deleted`, `leagues_cta_clicked`.
