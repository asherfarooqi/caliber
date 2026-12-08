import { forwardRef, useEffect, useState } from 'react';
import { LIFT_BY_ID, TIER_VERDICT, isCompound } from '../data/standards';
import { ARCHETYPES, ARCHETYPE_SHOWCASE } from '../data/archetypes';
import { strongerPct, topLabel, type IronRankResult } from '../lib/result';
import { cardStamps } from '../lib/clubs';
import { fromKg, roundWeight } from '../lib/units';
import { CardFace, CARD_WIDTH, type CardLiftRow } from './CardFace';

export { CARD_WIDTH };

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Count 0 → target when `start` flips true. Static otherwise. */
function useCountUp(target: number, start: boolean, duration = 1000): number {
  const reduced = prefersReduced();
  const [val, setVal] = useState(start && !reduced ? 0 : target);
  useEffect(() => {
    if (reduced || !start) {
      setVal(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      setVal(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, start, duration, reduced]);
  return val;
}

/** Who the percentile is against, in plain words ("men who lift"). */
export function sexPhrase(result: IronRankResult): string {
  const m = result.input.sex === 'male';
  switch (result.input.population) {
    case 'general':
      return m ? 'all men' : 'all women';
    case 'gym':
      return m ? 'men who lift' : 'women who lift';
    case 'serious':
      return m ? 'serious male lifters' : 'serious female lifters';
  }
}

/** "M · 23 · 78 KG" */
export function statsChip(result: IronRankResult): string {
  const { input } = result;
  const bw = roundWeight(fromKg(input.bodyweightKg, input.unit), input.unit);
  return `${input.sex === 'male' ? 'M' : 'F'} · ${input.age} · ${bw} ${input.unit.toUpperCase()}`;
}

const ROLL = ARCHETYPE_SHOWCASE.map((id) => ARCHETYPES[id]);
const TEASER_SIGNATURE = [1, 1, 1, 1];

interface Props {
  result: IronRankResult;
  animate?: boolean;
  /** Called once the reveal (name roll, score count-up, bars) has finished. */
  onSettled?: () => void;
  /** Story export: drop the card's own header/footer (the frame has them). */
  bare?: boolean;
}

/**
 * A real result on the card face. Two-beat reveal: the block flicks through the
 * type names on neutral grey, then lands in the type's colour; the score counts
 * up and the gauges fill.
 */
export const ResultCard = forwardRef<HTMLDivElement, Props>(function ResultCard(
  { result, animate = true, onSettled, bare = false },
  ref,
) {
  const { composite, input, dots, lifts, tracked, archetype } = result;
  const arch = archetype ? ARCHETYPES[archetype.id] : null;
  const shouldAnimate = animate && !prefersReduced();

  const [settled, setSettled] = useState(!(shouldAnimate && arch));
  const [rollIdx, setRollIdx] = useState(0);
  useEffect(() => {
    if (!(shouldAnimate && arch)) {
      setSettled(true);
      return;
    }
    setSettled(false);
    const roll = window.setInterval(() => setRollIdx((i) => i + 1), 75);
    const done = window.setTimeout(() => {
      window.clearInterval(roll);
      setSettled(true);
    }, 950);
    return () => {
      window.clearInterval(roll);
      window.clearTimeout(done);
    };
  }, [shouldAnimate, arch]);

  const score = useCountUp(composite.strengthScore, shouldAnimate && settled);

  useEffect(() => {
    if (!settled || !onSettled) return;
    const t = window.setTimeout(onSettled, shouldAnimate && arch ? 1100 : 0);
    return () => window.clearTimeout(t);
  }, [settled, onSettled, shouldAnimate, arch]);

  // Floor, capped at 99, so "stronger than" never contradicts "top X%".
  const pct = strongerPct(composite.overallPct);
  const rolling = !settled && !!arch;
  const shown = rolling ? ROLL[rollIdx % ROLL.length] : arch;

  const rows: CardLiftRow[] = [
    ...lifts.map((l) => ({
      name: LIFT_BY_ID[l.id].name,
      tier: l.tier,
      pct: l.percentile,
      detail: `${l.ratio.toFixed(2)}× BW`,
    })),
    ...tracked.map((t) => ({
      name: LIFT_BY_ID[t.id].name,
      tier: 'Untrained' as const,
      pct: 0,
      unranked: true,
      detail: LIFT_BY_ID[t.id].addedLoad
        ? `+${Math.round(fromKg(t.oneRMkg, input.unit))} ${input.unit} added`
        : `${t.ratio.toFixed(2)}× BW`,
    })),
  ];

  // Teaser: which region is missing → tailor the nudge.
  let teaserNote = null;
  if (!arch) {
    const groups = new Set(lifts.filter((l) => isCompound(l.id)).map((l) => LIFT_BY_ID[l.id].group));
    const need = !groups.has('lower') ? 'a leg lift (squat or deadlift)' : 'a press or pull (bench, overhead press, row)';
    teaserNote = (
      <>
        Add <span className="font-semibold text-text">{need}</span> to unlock your lifter type.
      </>
    );
  }

  return (
    <CardFace
      ref={ref}
      name={shown ? shown.name : null}
      tagline={arch ? arch.tagline : TIER_VERDICT[composite.overallTier]}
      color={arch ? arch.color : '#5b5750'}
      deep={arch ? arch.deep : '#2f2d29'}
      light={arch ? arch.light : '#c9c3b7'}
      signature={shown ? shown.signature : TEASER_SIGNATURE}
      topLabel={topLabel(composite.overallPct)}
      strongerLine={
        <>
          Stronger than <span className="font-semibold text-text">{pct}%</span> of {sexPhrase(result)}
        </>
      }
      score={score}
      dots={dots ? dots.score : null}
      chip={statsChip(result)}
      lifts={rows}
      stamps={cardStamps(input)}
      rolling={rolling}
      barsFilled={settled}
      stampIn={settled && shouldAnimate && !!arch}
      bare={bare}
      teaserNote={teaserNote}
    />
  );
});
