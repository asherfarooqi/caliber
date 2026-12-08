/**
 * Results made on this device, newest first, so "My card" works with no
 * account. Each entry is the same encoded query string a /r link carries, so
 * every saved card recomputes exactly (and survives scoring fixes).
 */
/* Deliberately import-free: the home page reads the summary without pulling in
 * the scoring engine. Saving and decoding live in history-results.ts. */

export const KEY = 'caliber_history_v1';
const MAX = 20;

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

export function write(list: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage blocked: My card just stays empty */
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

export function clearHistory(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
