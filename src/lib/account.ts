/**
 * Optional accounts: email + 6-digit code sign-in (Supabase Auth) and a sync of
 * this device's saved cards and goal to one row per user.
 *
 * Why a code, not a magic link: most visitors arrive inside TikTok/Instagram's
 * in-app browser. A link opens in a different browser with no session; a code
 * is typed right where they are. (Google sign-in is blocked in those webviews.)
 *
 * Loaded lazily through account-lite.ts. Nothing here runs on the landing.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AUTH_KEY, SUPABASE_ANON_KEY, SUPABASE_URL, getAccountState, setAccountState } from './account-lite';
import { LOCAL_CHANGE, MAX, clearedAt, read, setClearedAt, write, type HistoryEntry } from './history';
import { readGoalRecord, writeGoalRecord, type GoalRecord } from './goal';
import { decodeResult, inputKey, rememberOwn } from './share';
import { mergeState, sameState, type SyncState } from './sync-merge';
import { identifyUser, trackEvent } from './analytics';

const TABLE = 'caliber_state';

let sb: SupabaseClient | null = null;
let started = false;

function client(): SupabaseClient {
  if (!sb) {
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storageKey: AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return sb;
}

/** The shared Supabase client, for features built on top of accounts. */
export function getClient(): SupabaseClient {
  return client();
}

export async function start(): Promise<void> {
  if (started) return;
  started = true;
  const c = client();
  const { data } = await c.auth.getSession();
  const user = data.session?.user ?? null;
  setAccountState({ status: user ? 'signed-in' : 'signed-out', email: user?.email ?? null });
  if (user) {
    identifyUser(user.id);
    void sync();
  }
  c.auth.onAuthStateChange((event, session) => {
    const u = session?.user ?? null;
    setAccountState({ status: u ? 'signed-in' : 'signed-out', email: u?.email ?? null });
    if (event === 'SIGNED_IN' && u) {
      identifyUser(u.id);
      void sync();
    }
    if (event === 'SIGNED_OUT') identifyUser(null);
  });
  window.addEventListener(LOCAL_CHANGE, scheduleSync);
  // Pick up cards made on another device when the tab comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleSync();
  });
}

/* ---------------------------------- Sign-in ---------------------------------- */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendCode(email: string): Promise<{ error: string | null }> {
  const { error } = await client().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  if (error) return { error: friendly(error.message) };
  trackEvent('account_code_sent', {});
  return { error: null };
}

export async function verifyCode(email: string, code: string): Promise<{ error: string | null }> {
  const { error } = await client().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error) return { error: friendly(error.message) };
  trackEvent('account_signed_in', { cards: read().length });
  return { error: null };
}

export async function signOut(): Promise<void> {
  await client().auth.signOut({ scope: 'local' });
  trackEvent('account_signed_out', {});
}

/** Deletes the account and its synced cards. Cards on this device stay. */
export async function deleteAccount(): Promise<{ error: string | null }> {
  const { data } = await client().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { error: 'You are signed out.' };
  try {
    const res = await fetch('/api/account', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return { error: 'Could not delete the account. Try again in a minute.' };
  } catch {
    return { error: 'No connection. Try again in a minute.' };
  }
  await client().auth.signOut({ scope: 'local' });
  trackEvent('account_deleted', {});
  return { error: null };
}

function friendly(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('expired') || m.includes('invalid')) return 'That code did not work. Check it or send a new one.';
  if (m.includes('rate') || m.includes('security purposes')) return 'Too many tries. Wait a minute and try again.';
  return 'Something went wrong. Try again.';
}

/* ----------------------------------- Sync ------------------------------------ */

let timer: number | undefined;
let running: Promise<void> | null = null;
let again = false;

function scheduleSync(): void {
  if (getAccountState().status !== 'signed-in') return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void sync(), 600);
}

const keyOf = (q: string) => {
  const r = decodeResult(new URLSearchParams(q));
  return r ? inputKey(r.input) : q;
};

function localState(): SyncState {
  return { history: read(), clearedAt: clearedAt(), goal: readGoalRecord() };
}

interface Row {
  history: HistoryEntry[] | null;
  history_cleared_at: number | null;
  goal: GoalRecord | null;
}

/** Pull, merge, write back whichever side changed. Serialized; safe to call often. */
export function sync(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const c = client();
    const { data: s } = await c.auth.getSession();
    const user = s.session?.user;
    if (!user) return;
    setAccountState({ syncing: true });
    try {
      const { data, error } = await c.from(TABLE).select('history, history_cleared_at, goal').eq('user_id', user.id).maybeSingle<Row>();
      if (error) throw error;
      const remote: SyncState = {
        history: Array.isArray(data?.history) ? data!.history : [],
        clearedAt: Number(data?.history_cleared_at) || 0,
        goal: data?.goal ?? null,
      };
      const local = localState();
      const merged = mergeState(local, remote, keyOf, MAX);

      if (!sameState(merged, local)) {
        write(merged.history, { silent: true });
        setClearedAt(merged.clearedAt);
        writeGoalRecord(merged.goal, { silent: true });
        // Cards made on another device are still "yours" here (own-card framing on /r).
        for (const e of merged.history) {
          const r = decodeResult(new URLSearchParams(e.q));
          if (r) rememberOwn(r.input);
        }
        setAccountState({ dataVersion: getAccountState().dataVersion + 1 });
      }
      if (!data || !sameState(merged, remote)) {
        const { error: upErr } = await c.from(TABLE).upsert({
          user_id: user.id,
          history: merged.history,
          history_cleared_at: merged.clearedAt,
          goal: merged.goal,
          updated_at: new Date().toISOString(),
        });
        if (upErr) throw upErr;
      }
      setAccountState({ syncedAt: Date.now() });
    } catch {
      /* offline or the backend is paused: the device copy is untouched, retry on next change */
    } finally {
      setAccountState({ syncing: false });
    }
  })().finally(() => {
    running = null;
    if (again) {
      again = false;
      scheduleSync();
    }
  });
  return running;
}
