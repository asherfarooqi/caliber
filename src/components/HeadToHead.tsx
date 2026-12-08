import { forwardRef } from 'react';
import { shareHost } from '../config';
import { LIFT_BY_ID } from '../data/standards';
import { ARCHETYPES } from '../data/archetypes';
import { repopulate, topLabel, type IronRankResult } from '../lib/result';
import { compareResults } from '../lib/compare';
import { CARD_WIDTH } from './CardFace';
import { ON_COLOR, TypeMark, Wordmark, typeBlock } from './brand';

interface Side {
  label: string;
  name: string;
  color: string;
  deep: string;
  signature: readonly number[];
  top: string;
  score: number;
}

const NEUTRAL_SIG = [3, 3, 3, 3] as const;

function sideOf(result: IronRankResult, label: string): Side {
  const arch = result.archetype ? ARCHETYPES[result.archetype.id] : null;
  const tier = result.composite.overallTier;
  return {
    label,
    name: arch ? arch.name : tier,
    color: arch ? arch.color : '#5b5750',
    deep: arch ? arch.deep : '#2f2d29',
    signature: arch ? arch.signature : NEUTRAL_SIG,
    top: topLabel(result.composite.overallPct),
    score: result.composite.strengthScore,
  };
}

/** Fit the longest word of a type name into a half-width block. */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return longest >= 12 ? 19 : longest >= 10 ? 21 : longest >= 8 ? 24 : 27;
}

function Block({ s, lead }: { s: Side; lead: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-text2">{s.label}</span>
        {lead && (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.07em]" style={{ color: 'var(--color-gold)', border: '1px solid rgba(200,169,106,0.5)' }}>
            Ahead
          </span>
        )}
      </div>
      <div
        className="flex flex-1 flex-col justify-between"
        style={{ ...typeBlock(s.color, s.deep), borderRadius: 13, padding: 12, minHeight: 140, opacity: lead ? 1 : 0.9 }}
      >
        <TypeMark signature={s.signature} size={20} color={ON_COLOR} />
        <p
          className="font-display mt-3 font-semibold"
          style={{ fontSize: nameSize(s.name), lineHeight: 1, letterSpacing: '-0.04em', overflowWrap: 'anywhere' }}
        >
          {s.name}
        </p>
      </div>
      <div className="mt-2.5 flex items-end justify-between px-0.5">
        <span className="font-display text-[21px] font-semibold leading-none">{s.top}</span>
        <span className="tnum text-[12px] font-semibold text-textmut">Score {s.score}</span>
      </div>
    </div>
  );
}

/**
 * Side-by-side compare card: the "I beat Jake" trophy. Same family as the
 * main card (flat surface, type-colour blocks, names in ink) and exportable
 * (forwardRef) so it is its own share trigger. All from URL state.
 */
export const HeadToHead = forwardRef<
  HTMLDivElement,
  {
    you: IronRankResult;
    them: IronRankResult;
    /** Third-party view: name both sides instead of "You" / "Rival". */
    labels?: [string, string];
  }
>(function HeadToHead({ you, them: themRaw, labels }, ref) {
  const them = repopulate(themRaw, you.input.population);
  const cmp = compareResults(you, them);
  const youSide = sideOf(you, labels ? labels[0] : 'You');
  const themSide = sideOf(them, labels ? labels[1] : 'Rival');
  const verdict = labels
    ? cmp.outcome === 'tie'
      ? 'Dead even'
      : youSide.name === themSide.name
        ? `${cmp.outcome === 'win' ? labels[0] : labels[1]} wins`
        : `${(cmp.outcome === 'win' ? youSide : themSide).name} wins`
    : cmp.verdict;
  const youShort = labels ? labels[0] : 'You';
  const themShort = labels ? labels[1] : 'Rival';

  return (
    <div ref={ref} style={{ width: CARD_WIDTH, borderRadius: 22, padding: 1, background: 'linear-gradient(160deg, #3a3631, #141312 45%, #2a2622)' }}>
    <div
      className="relative overflow-hidden"
      style={{
        borderRadius: 21,
        background: 'linear-gradient(165deg, #151514, #0c0c0c)',
        color: 'var(--color-text)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <Wordmark size={19} />
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-text2">Head to head</span>
      </div>

      {/* Verdict */}
      <div className="px-5">
        <p className="font-display text-[32px] font-semibold leading-[0.98]">{verdict}</p>
        <p className="tnum mt-2 text-[14px] text-text2">
          {cmp.outcome === 'tie'
            ? `Score ${cmp.youScore} to ${cmp.themScore}. No daylight.`
            : `Score ${cmp.youScore} vs ${cmp.themScore}`}
        </p>
      </div>

      {/* Two identities */}
      <div className="mt-4 flex items-stretch gap-2 px-2.5">
        <Block s={youSide} lead={cmp.outcome === 'win'} />
        <Block s={themSide} lead={cmp.outcome === 'lose'} />
      </div>

      {/* Per-lift duel: fuels the group-chat argument */}
      {cmp.lifts.length > 0 && (
        <div className="mt-4 border-t border-[#24221f] px-5 pt-3.5">
          <div className="mb-2 grid grid-cols-[1fr_56px_56px] items-baseline text-[11px] font-semibold uppercase tracking-[0.06em] text-textmut">
            <span>Percentile by lift</span>
            <span className="truncate text-right">{youShort}</span>
            <span className="truncate text-right">{themShort}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {cmp.lifts.map((d) => (
              <div key={d.id} className="tnum grid grid-cols-[1fr_56px_56px] items-baseline text-[14px]">
                <span className="truncate font-semibold text-text2">{LIFT_BY_ID[d.id]?.name ?? d.name}</span>
                <span className="text-right" style={{ color: d.winner === 'you' ? 'var(--color-text)' : 'var(--color-textmut)', fontWeight: d.winner === 'you' ? 700 : 400 }}>
                  {Math.round(d.youPct)}
                </span>
                <span className="text-right" style={{ color: d.winner === 'them' ? 'var(--color-text)' : 'var(--color-textmut)', fontWeight: d.winner === 'them' ? 700 : 400 }}>
                  {Math.round(d.themPct)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer: keep the loop going */}
      <div className="mt-4 flex items-center justify-between border-t border-[#24221f] px-5 py-3.5">
        <span className="font-display text-[18px] font-semibold leading-none">
          {labels ? 'Settle it' : cmp.outcome === 'win' ? 'Beat me' : 'Rematch'}
        </span>
        <span className="text-[12px] font-medium text-text2">{shareHost()}</span>
      </div>
    </div>
    </div>
  );
});
