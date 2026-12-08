import type { IronRankResult } from './result';
import { decodeResult, encodeResult, inputKey } from './share';
import { read, write } from './history';

/** Save a result. Re-saving the same lifts moves it to the top instead of duplicating. */
export function saveHistory(result: IronRankResult, now = Date.now()): void {
  const key = inputKey(result.input);
  const list = read().filter((e) => {
    const r = decodeResult(new URLSearchParams(e.q));
    return !r || inputKey(r.input) !== key;
  });
  list.unshift({ q: encodeResult(result), t: now });
  write(list);
}

/** Decoded history, newest first; entries that no longer decode are skipped. */
export function historyResults(): { result: IronRankResult; t: number; q: string }[] {
  const out: { result: IronRankResult; t: number; q: string }[] = [];
  for (const e of read()) {
    const r = decodeResult(new URLSearchParams(e.q));
    if (r) out.push({ result: r, t: e.t, q: e.q });
  }
  return out;
}

