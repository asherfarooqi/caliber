import { forwardRef, type ReactNode } from 'react';
import { HANDLE, shareHost } from '../config';
import { TIER_COLOR, type Tier } from '../data/standards';
import { ON_COLOR, TypeMark, Wordmark } from './brand';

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

const TICKS = [20, 50, 80, 95];

/** Name size: fit the longest unbreakable word into the block. */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return longest >= 12 ? 56 : longest >= 10 ? 62 : longest >= 8 ? 70 : 78;
}

/**
 * The Caliber card, as a sports card: header strip, a flat block in the type's
 * colour with the name set huge in ink, a stat line, per-lift gauges with tier
 * ticks, earned club stamps, and a footer that carries the invitation.
 * Pure presentation: the real result (ResultCard) and the landing preview
 * (LandingCard) both render through this, so the preview is the product.
 */
export const CardFace = forwardRef<HTMLDivElement, CardFaceProps>(function CardFace(p, ref) {
  const blockColor = p.rolling ? '#2A2A2D' : p.color;
  const ink = p.rolling ? 'var(--color-text2)' : ON_COLOR;
  const display = p.name ?? 'Type locked';

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={{
        width: CARD_WIDTH,
        background: '#141415',
        border: '1px solid #2A2A2D',
        borderRadius: 20,
        color: 'var(--color-text)',
      }}
    >
      {!p.bare && (
        <div className="flex items-center justify-between px-5 pt-4 pb-3.5">
          <Wordmark size={20} />
          <span className="tnum text-[12px] font-semibold uppercase tracking-[0.04em] text-text2">{p.chip}</span>
        </div>
      )}

      {/* The colour block: identity first */}
      <div
        className="relative mx-2.5 overflow-hidden"
        style={{
          background: blockColor,
          color: ink,
          borderRadius: 14,
          padding: '16px 18px 18px',
          marginTop: p.bare ? 10 : 0,
          transition: 'background 380ms ease',
        }}
      >
        <div className="flex items-start justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ opacity: 0.72 }}>
            {p.name ? 'Lifter type' : 'Lifter type · locked'}
          </span>
          <TypeMark signature={p.signature} size={30} color={ink} />
        </div>
        <p
          key={p.stampIn ? `in-${display}` : display}
          className={'font-display mt-3 font-extrabold uppercase ' + (p.stampIn ? 'ir-stamp' : '')}
          style={{ fontSize: p.name ? nameSize(display) : 52, lineHeight: 0.86, letterSpacing: '0.005em' }}
        >
          {display}
        </p>
        <p className="mt-3 text-[17px] font-semibold leading-snug" style={{ opacity: p.rolling ? 0 : 1 }}>
          {p.tagline}
        </p>
      </div>

      {p.teaserNote && <div className="mx-5 mt-3 text-[13px] leading-snug text-text2">{p.teaserNote}</div>}

      {/* Stat line */}
      <div className="flex items-end justify-between gap-4 px-5 pt-4">
        <div className="min-w-0">
          <p className="font-display text-[52px] font-extrabold uppercase leading-[0.85]">{p.topLabel}</p>
          <p className="mt-2 text-[13px] leading-snug text-text2">{p.strongerLine}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-textmut">Score</p>
          <p className="font-display text-[36px] font-bold leading-none">{p.score}</p>
          {p.dots ? <p className="tnum mt-1 text-[11px] font-semibold text-textmut">DOTS {Math.round(p.dots)}</p> : null}
        </div>
      </div>
      <p className="px-5 pt-1.5 text-[11px] font-medium text-textmut">Adjusted for age and bodyweight</p>

      {/* Per-lift gauges */}
      <div className="mt-4 flex flex-col gap-3 border-t border-[#2A2A2D] px-5 pt-4">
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
              <div className="relative mt-1.5 h-[6px] w-full overflow-hidden rounded-full" style={{ background: '#2A2A2D' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: p.barsFilled === false ? '0%' : `${Math.max(2, Math.round(l.pct))}%`,
                    background: p.color,
                    transition: 'width 900ms cubic-bezier(0.2,0.8,0.2,1)',
                  }}
                />
                {TICKS.map((t) => (
                  <span key={t} aria-hidden className="absolute top-0 h-full" style={{ left: `${t}%`, width: 2, background: '#141415' }} />
                ))}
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
              className="rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-[0.06em]"
              style={{ border: '1.5px solid #F3F1EC', color: '#F3F1EC' }}
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {!p.bare ? (
        <div className="mt-4 flex items-center justify-between border-t border-[#2A2A2D] px-5 py-3.5">
          <span className="font-display text-[20px] font-bold uppercase leading-none">Beat my {p.score}</span>
          <span className="text-right text-[12px] leading-tight text-textmut">
            <span className="block font-semibold text-text2">{shareHost()}</span>
            {HANDLE}
          </span>
        </div>
      ) : (
        <div className="h-5" />
      )}
    </div>
  );
});
