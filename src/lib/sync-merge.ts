/**
 * Pure merge rules for syncing a device with an account. No I/O, so they are
 * tested on their own (sync-merge.test.ts).
 *
 * History: union of both sides, one card per set of lifts (the newest wins),
 * newest first, capped. A clear on any device wins over every card saved
 * before it, so "Clear" sticks everywhere instead of the cloud refilling it.
 * Goal: the newest record wins, where a cleared goal is a dated tombstone.
 */
import type { HistoryEntry } from './history';
import type { GoalRecord } from './goal';

export interface SyncState {
  history: HistoryEntry[];
  clearedAt: number;
  goal: GoalRecord | null;
}

export function mergeHistory(
  a: HistoryEntry[],
  b: HistoryEntry[],
  clearedAt: number,
  keyOf: (q: string) => string,
  max: number,
): HistoryEntry[] {
  const best = new Map<string, HistoryEntry>();
  for (const e of [...a, ...b]) {
    if (!e || typeof e.q !== 'string' || typeof e.t !== 'number' || e.t <= clearedAt) continue;
    const k = keyOf(e.q);
    const cur = best.get(k);
    if (!cur || e.t > cur.t) best.set(k, e);
  }
  return [...best.values()].sort((x, y) => y.t - x.t).slice(0, max);
}

export function mergeGoal(a: GoalRecord | null, b: GoalRecord | null): GoalRecord | null {
  if (!a) return b;
  if (!b) return a;
  return b.t > a.t ? b : a;
}

export function mergeState(local: SyncState, remote: SyncState, keyOf: (q: string) => string, max: number): SyncState {
  const clearedAt = Math.max(local.clearedAt || 0, remote.clearedAt || 0);
  return {
    clearedAt,
    history: mergeHistory(local.history, remote.history, clearedAt, keyOf, max),
    goal: mergeGoal(local.goal, remote.goal),
  };
}

/** Same content (order-sensitive), so a sync can skip a write that changes nothing. */
export function sameState(x: SyncState, y: SyncState): boolean {
  return JSON.stringify(x) === JSON.stringify(y);
}
