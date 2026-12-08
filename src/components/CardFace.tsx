import { forwardRef, type ReactNode } from 'react';
import { HANDLE, shareHost } from '../config';
import { TIER_COLOR, type Tier } from '../data/standards';
import { ON_COLOR, TypeMark, Wordmark, hexA, typeBlock } from './brand';

/** Native card width: the export geometry. FitWidth scales it on small phones. */
export const CARD_WIDTH = 392;

export interface CardLiftRow {
  name: string;
  tier: Tier;
  /** 0–100, drives the gauge. */
  pct: number;
  /** Right-hand detail, e.g. "1.39× BW". */
  detail?: string;
  /** Tracked, not ranked: no gauge. */
  unranked?: boolean;
}

export interface CardFaceProps {
  /** Type name, or null for the teaser (no type yet). */
  name: string | null;
  tagline: string;
  color: string;
  /** Gradient end for the colour block. */
  deep: string;
  /** Readable on black: gauges and accents. */
  light: string;
  signature: readonly number[];
  /** "Top 31%" */
  topLabel: string;
  /** "stronger than 68% of men who lift" */
  strongerLine: ReactNode;
  score: number;
  dots?: number | null;
  chip: string;
  lifts: CardLiftRow[];
  stamps?: string[];
  /** Mid-reveal: the name block is neutral and the gauges are empty. */
  rolling?: boolean;
  barsFilled?: boolean;
  /** Story export: the frame carries the wordmark and URL. */
  bare?: boolean;
  /** Animate the name in (the reveal's final beat). */
  stampIn?: boolean;
  /** Teaser footnote under the block (e.g. "Add a leg lift to reveal your type"). */
  teaserNote?: ReactNode;
}

/** Name size: fit the longest unbreakable word into the block (Funnel Display is wide). */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return longest >= 12 ? 44 : longest >= 10 ? 48 : longest >= 8 ? 52 : 56;
}

const CARD_EDGE = 'linear-gradient(160deg, #3a3631, #141312 45%, #2a2622)';

/**
 * The Caliber card, as a sports card: header strip, a flat block in the type's
 * colour with the name set huge in ink, a stat line, per-lift gauges with tier
 * ticks, earned club stamps, and a footer that carries the invitation.
 * Pure presentation: the real result (ResultCard) and the landing preview
 * (LandingCard) both render through this, so the preview is the product.
 */
export const CardFace = forwardRef<HTMLDivElement, CardFaceProps>(function CardFace(p, ref) {
  const ink = p.rolling ? 'var(--color-text2)' : ON_COLOR;
  const display = p.name ?? 'Type locked';
  const block = p.rolling
    ? { background: '#1d1c1a', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)', color: ink }
    : typeBlock(p.color, p.deep);

  return (
    <div ref={ref} style={{ width: CARD_WIDTH, borderRadius: 22, padding: 1, background: CARD_EDGE }}>
      <div
        className="relative overflow-hidden"
        style={{
          borderRadius: 21,
          background: `radial-gradient(120% 70% at 100% 0%, ${hexA(p.color, p.rolling ? 0 : 0.22)} 0%, transparent 60%), linear-gradient(165deg, #151514, #0c0c0c)`,
          color: 'var(--color-text)',
          transition: 'background 380ms ease',
        }}
      >
      {!p.bare && (
        <div className="flex items-center justify-between px-5 pt-4 pb-3.5">
          <Wordmark size={19} />
          <span className="tnum text-[11px] font-semibold uppercase tracking-[0.08em] text-textmut">{p.chip}</span>
        </div>
      )}

      {/* The colour block: identity first */}
      <div
        className="relative mx-3 overflow-hidden"
        style={{
          ...block,
          borderRadius: 15,
          padding: '16px 18px 18px',
          marginTop: p.bare ? 12 : 0,
          transition: 'background 380ms ease',
        }}
      >
        <div className="flex items-start justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em]" style={{ opacity: 0.72 }}>
            {p.name ? 'Lifter type' : 'Lifter type · locked'}
          </span>
          <TypeMark signature={p.signature} size={26} color={p.rolling ? 'var(--color-textmut)' : 'rgba(244,240,232,0.92)'} />
        </div>
        <p
          key={p.stampIn ? `in-${display}` : display}
          className={'font-display mt-5 font-semibold ' + (p.stampIn ? 'ir-stamp' : '')}
          style={{ fontSize: p.name ? nameSize(display) : 40, lineHeight: 1, letterSpacing: '-0.045em' }}
        >
          {display}
        </p>
        <p className="mt-2 text-[16px] font-medium leading-snug" style={{ opacity: p.rolling ? 0 : 0.88 }}>
          {p.tagline}
        </p>
      </div>

      {p.teaserNote && <div className="mx-5 mt-3 text-[13px] leading-snug text-text2">{p.teaserNote}</div>}

      {/* Stat line */}
      <div className="flex items-end justify-between gap-4 px-5 pt-4">
        <div className="min-w-0">
          <p className="font-display text-[37px] font-semibold leading-[0.98]">{p.topLabel}</p>
          <p className="mt-2 text-[13px] leading-snug text-text2">{p.strongerLine}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-textmut">Score</p>
          <p className="font-display mt-0.5 text-[34px] font-semibold leading-none">{p.score}</p>
          {p.dots ? <p className="tnum mt-1 text-[11px] font-semibold text-textmut">DOTS {Math.round(p.dots)}</p> : null}
        </div>
      </div>
      <p className="px-5 pt-1.5 text-[11px] text-textmut">Adjusted for age and bodyweight</p>

      {/* Per-lift gauges */}
      <div className="mx-5 mt-4 flex flex-col gap-3.5 border-t border-[#24221f] pt-4">
        {p.lifts.map((l) => (
          <div key={l.name} style={{ opacity: l.unranked ? 0.7 : 1 }}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[14px] font-semibold">{l.name}</span>
              <span className="tnum shrink-0 text-[12px] text-textmut">
                {l.unranked ? (
                  'not ranked'
                ) : (
                  <span className="font-semibold" style={{ color: TIER_COLOR[l.tier] }}>
                    {l.tier}
                  </span>
                )}
                {l.detail ? <span> · {l.detail}</span> : null}
              </span>
            </div>
            {!l.unranked && (
              <div className="relative mt-2 h-[4px] w-full overflow-hidden rounded-full" style={{ background: '#22211f' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: p.barsFilled === false ? '0%' : `${Math.max(2, Math.round(l.pct))}%`,
                    background: `linear-gradient(90deg, ${p.color}, ${p.light})`,
                    transition: 'width 900ms cubic-bezier(0.2,0.8,0.2,1)',
                  }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {p.stamps && p.stamps.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-5 pt-4">
          {p.stamps.map((s) => (
            <span
              key={s}
              className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.07em]"
              style={{ border: '1px solid rgba(200,169,106,0.5)', color: 'var(--color-gold)' }}
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {!p.bare ? (
        <div className="mx-5 mt-4 flex items-center justify-between border-t border-[#24221f] py-3.5">
          <span className="font-display text-[18px] font-semibold leading-none">Beat my {p.score}</span>
          <span className="text-right text-[12px] leading-tight text-textmut">
            <span className="block font-medium text-text2">{shareHost()}</span>
            {HANDLE}
          </span>
        </div>
      ) : (
        <div className="h-5" />
      )}
      </div>
    </div>
  );
});
