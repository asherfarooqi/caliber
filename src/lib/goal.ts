/**
 * One saved goal per device ("Road to Powerbuilder: squat 142.5 kg × 5") and a
 * calendar reminder to re-test. No account: localStorage + an .ics file.
 */
import type { ArchetypeId } from '../data/archetypes';
import type { LiftId } from '../data/standards';
import type { Unit } from './units';

const KEY = 'caliber_goal_v1';

export interface Goal {
  target: ArchetypeId;
  lift: LiftId;
  newWeight: number;
  reps: number;
  unit: Unit;
  /** The type and score when the goal was set, for "then vs now". */
  fromType: ArchetypeId | null;
  fromScore: number;
  t: number;
}

export function saveGoal(goal: Goal): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(goal));
  } catch {
    /* storage blocked */
  }
}

export function readGoal(): Goal | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw);
    return g && typeof g.target === 'string' && typeof g.lift === 'string' ? (g as Goal) : null;
  } catch {
    return null;
  }
}

export function clearGoal(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing */
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
const icsDate = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** An all-day calendar event `weeks` from now, as .ics text. */
export function retestIcs(title: string, details: string, url: string, weeks = 6, now = new Date()): string {
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + weeks * 7));
  const next = new Date(day.getTime() + 864e5);
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Caliber//Retest//EN',
    'BEGIN:VEVENT',
    `UID:retest-${now.getTime()}@caliberlifts.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDate(day)}`,
    `DTEND;VALUE=DATE:${icsDate(next)}`,
    `SUMMARY:${icsEscape(title)}`,
    `DESCRIPTION:${icsEscape(`${details}\n${url}`)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadIcs(ics: string, filename = 'caliber-retest.ics'): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
