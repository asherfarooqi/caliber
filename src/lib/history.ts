/**
 * Results made on this device, newest first, so "My card" works with no
 * account. Each entry is the same encoded query string a /r link carries, so
 * every saved card recomputes exactly (and survives scoring fixes).
 */
/* Deliberately import-free: the home page reads the summary without pulling in
 * the scoring engine. Saving and decoding live in history-results.ts. */

export const KEY = 'caliber_history_v1';
/** When this device last cleared its history (ms). Synced, so a clear sticks everywhere. */
export const CLEARED_KEY = 'caliber_history_cleared_v1';
export const MAX = 20;

/** Fired on window whenever saved cards or the goal change, so an account can sync. */
export const LOCAL_CHANGE = 'caliber:local-change';

export function announceLocalChange(): void {
  try {
    window.dispatchEvent(new Event(LOCAL_CHANGE));
  } catch {
    /* no window (tests) */
  }
}

export interface HistoryEntry {
  /** encodeResult() output */
  q: string;
  /** ms since epoch */
  t: number;
}

export function read(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v)
      ? v.filter((e): e is HistoryEntry => !!e && typeof e.q === 'string' && typeof e.t === 'number')
      : [];
  } catch {
    return [];
  }
}

export function write(list: HistoryEntry[], { silent = false } = {}): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage blocked: My card just stays empty */
  }
  if (!silent) announceLocalChange();
}

export function clearedAt(): number {
  try {
    const n = Number(window.localStorage.getItem(CLEARED_KEY));
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function setClearedAt(t: number): void {
  try {
    if (t > 0) window.localStorage.setItem(CLEARED_KEY, String(t));
  } catch {
    /* storage blocked */
  }
}

export function historyEntries(): HistoryEntry[] {
  return read();
}

export function hasHistory(): boolean {
  return read().length > 0;
}

/** The lightweight summary the home page shows without loading the scoring engine. */
export function latestSummary(): { q: string; t: number; archetype: string | null; pct: number | null; score: number | null } | null {
  const e = read()[0];
  if (!e) return null;
  const p = new URLSearchParams(e.q);
  const pc = Number(p.get('pc'));
  const sc = Number(p.get('sc'));
  return {
    q: e.q,
    t: e.t,
    archetype: p.get('ar'),
    pct: Number.isFinite(pc) ? pc : null,
    score: Number.isFinite(sc) ? sc : null,
  };
}

export function clearHistory(now = Date.now()): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
  setClearedAt(now);
  announceLocalChange();
}
