/**
 * The always-loaded half of accounts: config, a tiny status store and the hook
 * the UI reads. The Supabase client (~45KB gz) lives in account.ts and is only
 * fetched when someone opens sign-in or already has a session on this device,
 * so the landing and the test never pay for it.
 *
 * Accounts are optional. With no Supabase env vars the whole feature hides.
 */
import { useSyncExternalStore } from 'react';

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
export const ACCOUNTS_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Where the Supabase session is kept in localStorage. */
export const AUTH_KEY = 'caliber_auth';

export type AccountStatus = 'off' | 'unknown' | 'signed-out' | 'signed-in';

export interface AccountState {
  status: AccountStatus;
  email: string | null;
  syncing: boolean;
  /** ms of the last finished sync */
  syncedAt: number | null;
  /** bumps whenever a sync rewrote this device's cards, so pages re-read them */
  dataVersion: number;
}

let state: AccountState = {
  status: ACCOUNTS_ENABLED ? (hasStoredSession() ? 'unknown' : 'signed-out') : 'off',
  email: null,
  syncing: false,
  syncedAt: null,
  dataVersion: 0,
};
const listeners = new Set<() => void>();

export function getAccountState(): AccountState {
  return state;
}

export function setAccountState(patch: Partial<AccountState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, getAccountState, getAccountState);
}

export function hasStoredSession(): boolean {
  try {
    return !!window.localStorage.getItem(AUTH_KEY);
  } catch {
    return false;
  }
}

type AccountModule = typeof import('./account');
let loading: Promise<AccountModule> | null = null;

/** Fetch and start the account module once. */
export function loadAccount(): Promise<AccountModule> {
  if (!ACCOUNTS_ENABLED) return Promise.reject(new Error('accounts off'));
  if (!loading) {
    loading = import('./account').then(async (m) => {
      await m.start();
      return m;
    });
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

/** At app start: only signed-in devices load the client (to sync in the background). */
export function bootAccount(): void {
  if (ACCOUNTS_ENABLED && hasStoredSession()) loadAccount().catch(() => undefined);
}
