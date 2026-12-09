import { forwardRef, type ReactNode } from 'react';
import { HANDLE, shareHost } from '../config';
import { TIER_COLOR, type Tier } from '../data/standards';
import { TypeMark, Wordmark, typeBlock } from './brand';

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

/** Name size: fit the longest unbreakable word (Archivo condensed caps, ~0.44em a letter). */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return longest >= 13 ? 56 : longest >= 12 ? 60 : longest >= 10 ? 68 : longest >= 8 ? 78 : 86;
}

const RULE = '1px solid #262626';

/**
 * The Caliber card, as a meet sheet: header strip, a flat block in the type's
 * plate colour with the name set huge, a two-cell scoreboard (rank, score),
 * one row per lift with a hairline rule, earned club stamps, and a footer
 * that carries the invitation. Square corners, no gradients.
 * Pure presentation: the real result (ResultCard) and the landing preview
 * (LandingCard) both render through this, so the preview is the product.
 */
export const CardFace = forwardRef<HTMLDivElement, CardFaceProps>(function CardFace(p, ref) {
  const display = p.name ?? 'Type locked';
  const block = p.rolling ? { background: '#1c1c1c', color: 'var(--color-text2)' } : typeBlock(p.color);
  const bar = p.light;

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={{ width: CARD_WIDTH, borderRadius: 6, border: '1px solid #2c2c2c', background: '#141414', color: 'var(--color-text)' }}
    >
      {!p.bare && (
        <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: RULE }}>
          <Wordmark size={17} />
          <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-textmut">{p.chip}</span>
        </div>
      )}

      {/* The plate block: identity first */}
      <div className="relative overflow-hidden" style={{ ...block, padding: '14px 16px 16px', transition: 'background 380ms ease' }}>
        <div className="flex items-start justify-between">
          <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.06em]" style={{ opacity: 0.75 }}>
            {p.name ? 'Lifter type' : 'Lifter type · locked'}
          </span>
          <TypeMark signature={p.signature} size={24} color="currentColor" style={{ opacity: p.rolling ? 0.4 : 0.9 }} />
        </div>
        <p
          key={p.stampIn ? `in-${display}` : display}
          className={'font-display mt-5 ' + (p.stampIn ? 'ir-stamp' : '')}
          style={{ fontSize: p.name ? nameSize(display) : 48, lineHeight: 0.86 }}
        >
          {display}
        </p>
        <p className="mt-2.5 text-[15px] font-medium leading-snug" style={{ opacity: p.rolling ? 0 : 0.92 }}>
          {p.tagline}
        </p>
      </div>

      {p.teaserNote && <div className="px-4 pt-3 text-[13px] leading-snug text-text2">{p.teaserNote}</div>}

      {/* Scoreboard */}
      <div className="grid grid-cols-[1fr_auto]" style={{ borderBottom: RULE, borderTop: p.teaserNote ? RULE : undefined, marginTop: p.teaserNote ? 12 : 0 }}>
        <div className="min-w-0 px-4 pt-3 pb-3" style={{ borderRight: RULE }}>
          <p className="eyebrow" style={{ fontSize: 10.5 }}>Rank</p>
          <p className="font-display mt-1.5 text-[50px]">{p.topLabel}</p>
        </div>
        <div className="min-w-[120px] px-4 pt-3 pb-3">
          <p className="eyebrow" style={{ fontSize: 10.5 }}>Score</p>
          <p className="font-display mt-1.5 text-[50px]">{p.score}</p>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-3 px-4 py-2.5" style={{ borderBottom: RULE }}>
        <p className="text-[13px] leading-snug text-text2">{p.strongerLine}</p>
        <p className="font-mono shrink-0 text-[10.5px] uppercase tracking-[0.04em] text-textmut">
          {p.dots ? `DOTS ${Math.round(p.dots)} · ` : ''}age + BW adj.
        </p>
      </div>

      {/* One row per lift */}
      <div>
        {p.lifts.map((l, i) => (
          <div key={l.name} className="px-4 py-2.5" style={{ opacity: l.unranked ? 0.7 : 1, borderTop: i ? RULE : undefined }}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[14px] font-bold uppercase" style={{ fontStretch: '80%', letterSpacing: '0.01em' }}>{l.name}</span>
              <span className="font-mono shrink-0 text-[11.5px] text-textmut">
                {l.detail ? <span>{l.detail} · </span> : null}
                {l.unranked ? (
                  'not ranked'
                ) : (
                  <span className="font-medium" style={{ color: TIER_COLOR[l.tier] }}>
                    {l.tier}
                  </span>
                )}
              </span>
            </div>
            {!l.unranked && (
              <div className="relative mt-2 h-[3px] w-full overflow-hidden" style={{ background: '#262626' }}>
                <div
                  className="h-full"
                  style={{
                    width: p.barsFilled === false ? '0%' : `${Math.max(2, Math.round(l.pct))}%`,
                    background: bar,
                    transition: 'width 900ms cubic-bezier(0.2,0.8,0.2,1)',
                  }}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {p.stamps && p.stamps.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 py-3" style={{ borderTop: RULE }}>
          {p.stamps.map((s) => (
            <span
              key={s}
              className="font-mono rounded-xs px-2 py-1 text-[10px] font-medium uppercase tracking-[0.05em] text-text"
              style={{ border: '1px solid #3a3a3a' }}
            >
              {s}
            </span>
          ))}
        </div>
      )}

      {!p.bare ? (
        <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: RULE }}>
          <span className="font-display text-[22px] leading-none">Beat my {p.score}</span>
          <span className="font-mono text-right text-[10.5px] uppercase leading-tight tracking-[0.04em] text-textmut">
            <span className="block text-text2">{shareHost()}</span>
            {HANDLE}
          </span>
        </div>
      ) : (
        <div className="h-4" />
      )}
    </div>
  );
});
