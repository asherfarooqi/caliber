/**
 * Recap season, import-free so the home page can show the Wrapped entry
 * without loading the scoring engine.
 */

/**
 * The Wrapped year for a date: December wraps its own year, January still
 * wraps the year just gone. Any other month is not recap season (null).
 */
export function seasonYear(date: Date = new Date()): number | null {
  const m = date.getMonth();
  if (m === 11) return date.getFullYear();
  if (m === 0) return date.getFullYear() - 1;
  return null;
}

export interface Season {
  year: number | null;
  /** "Wrapped 2026" or "Then vs Now". */
  title: string;
  /** Label for the earlier side: "January" or "Then". */
  thenLabel: string;
  /** The question that asks for the earlier numbers. */
  thenQuestion: string;
}

export function season(year: number | null): Season {
  return year
    ? { year, title: `Wrapped ${year}`, thenLabel: 'January', thenQuestion: 'Where were you in January?' }
    : { year: null, title: 'Then vs Now', thenLabel: 'Then', thenQuestion: 'Where did you start?' };
}

/* The last Wrapped made on this device, so home and My card can link back to it. */
const LAST_KEY = 'caliber_wrapped_v1';

export function saveLastWrapped(path: string): void {
  try {
    window.localStorage.setItem(LAST_KEY, path);
  } catch {
    /* storage blocked: the entry points just start a new one */
  }
}

export function lastWrapped(): string | null {
  try {
    const v = window.localStorage.getItem(LAST_KEY);
    return v && v.startsWith('/wrapped?') ? v : null;
  } catch {
    return null;
  }
}

export function clearLastWrapped(): void {
  try {
    window.localStorage.removeItem(LAST_KEY);
  } catch {
    /* nothing to clear */
  }
}
