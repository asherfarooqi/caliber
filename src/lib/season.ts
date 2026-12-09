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
  /** "2026-12" when this is a monthly report, else null. */
  month: string | null;
  /** "Wrapped 2026", "December 2026" or "Then vs Now". */
  title: string;
  /** Label for the earlier side: "January", "Last month" or "Then". */
  thenLabel: string;
  /** The question that asks for the earlier numbers. */
  thenQuestion: string;
  /** Story intro, two big lines and a tagline. */
  introTop: string;
  introBottom: string;
  tagline: string;
  /** "In January you were" / "Last month you were" / "You started as". */
  thenIntro: string;
  /** "on January" / "on last month" / "since then". */
  sinceThen: string;
  /** "January" / "last month" / "then", after "since". */
  sinceWord: string;
  /** "on the year" / "this month" / "since then". */
  span: string;
  /** What the thing is called in buttons: "Wrapped", "report" or "card". */
  noun: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-12" -> { y: 2026, name: "December" }, or null if malformed. */
export function parseMonth(raw: string | null): { key: string; y: number; name: string } | null {
  const m = raw?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (y < 2024 || y > 2100 || mo < 1 || mo > 12) return null;
  return { key: raw!, y, name: MONTHS[mo - 1] };
}

export function season(year: number | null, month: string | null = null): Season {
  const mo = parseMonth(month);
  if (mo) {
    return {
      year: null,
      month: mo.key,
      title: `${mo.name} ${mo.y}`,
      thenLabel: 'Last month',
      thenQuestion: 'How did your month go?',
      introTop: mo.name,
      introBottom: 'report',
      tagline: 'Your month under the bar.',
      thenIntro: 'Last month you were',
      sinceThen: 'on last month',
      sinceWord: 'last month',
      span: 'this month',
      noun: 'report',
    };
  }
  return year
    ? {
        year,
        month: null,
        title: `Wrapped ${year}`,
        thenLabel: 'January',
        thenQuestion: 'Where were you in January?',
        introTop: 'Wrapped',
        introBottom: String(year),
        tagline: 'Your year under the bar.',
        thenIntro: 'In January you were',
        sinceThen: 'on January',
        sinceWord: 'January',
        span: 'on the year',
        noun: 'Wrapped',
      }
    : {
        year: null,
        month: null,
        title: 'Then vs Now',
        thenLabel: 'Then',
        thenQuestion: 'Where did you start?',
        introTop: 'Then',
        introBottom: 'vs Now',
        tagline: 'How far you’ve come.',
        thenIntro: 'You started as',
        sinceThen: 'since then',
        sinceWord: 'then',
        span: 'since then',
        noun: 'card',
      };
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
