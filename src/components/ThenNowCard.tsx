import { forwardRef } from 'react';
import { HANDLE, shareHost } from '../config';
import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';
import { topLabel, type IronRankResult } from '../lib/result';
import { headline, signed, type Season, type ThenNow } from '../lib/wrapped';
import { CARD_WIDTH } from './CardFace';
import { ON_COLOR, TypeMark, Wordmark, hexA, typeBlock } from './brand';

const EDGE = 'linear-gradient(160deg, #3a3631, #141312 45%, #2a2622)';
const NEUTRAL = { color: '#5b5750', deep: '#2f2d29', light: '#c9c3b7', signature: [3, 3, 3, 3] as readonly number[] };

function look(id: ArchetypeId | null) {
  return id ? ARCHETYPES[id] : NEUTRAL;
}

/** Fit the longest word of a type name into a half-width block. */
function nameSize(name: string): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  return longest >= 12 ? 19 : longest >= 10 ? 21 : longest >= 8 ? 24 : 27;
}

/** A thin drawn arrow for "from → to" figures (data notation, not copy). */
export function ToGlyph({ size = 12, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden style={{ display: 'inline-block', verticalAlign: '-0.06em' }}>
      <path d="M1 6h9M6.5 2.5 10 6l-3.5 3.5" fill="none" stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Side({ label, result, id, dim }: { label: string; result: IronRankResult; id: ArchetypeId | null; dim?: boolean }) {
  const a = look(id);
  const name = id ? ARCHETYPES[id].name : 'No type yet';
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="mb-1.5 px-0.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-text2">{label}</span>
      <div
        className="flex flex-1 flex-col justify-between"
        style={{ ...typeBlock(a.color, a.deep), borderRadius: 13, padding: 12, minHeight: 128, opacity: dim ? 0.82 : 1 }}
      >
        <TypeMark signature={a.signature} size={20} color={ON_COLOR} />
        <p className="font-display mt-3 font-semibold" style={{ fontSize: nameSize(name), lineHeight: 1, letterSpacing: '-0.04em', overflowWrap: 'anywhere' }}>
          {name}
        </p>
      </div>
      <div className="mt-2.5 flex items-end justify-between px-0.5">
        <span className="font-display text-[19px] font-semibold leading-none">{topLabel(result.composite.overallPct)}</span>
        <span className="tnum text-[12px] font-semibold text-textmut">Score {result.composite.strengthScore}</span>
      </div>
    </div>
  );
}

/**
 * The Wrapped / Then vs Now card: the transformation post. Same family as the
 * result and head-to-head cards (metal edge, jewel blocks, bone ink), built to
 * be exported. Each lift shows its estimated max then and now, and a gauge
 * with a tick where it started.
 */
export const ThenNowCard = forwardRef<HTMLDivElement, { tn: ThenNow; season: Season; bare?: boolean }>(function ThenNowCard(
  { tn, season, bare },
  ref,
) {
  const nowLook = look(tn.nowType);
  const rows = tn.lifts.slice(0, 5);
  return (
    <div ref={ref} style={{ width: CARD_WIDTH, borderRadius: 22, padding: 1, background: EDGE }}>
      <div
        className="relative overflow-hidden"
        style={{
          borderRadius: 21,
          background: `radial-gradient(120% 60% at 100% 0%, ${hexA(nowLook.color, 0.2)} 0%, transparent 60%), linear-gradient(165deg, #151514, #0c0c0c)`,
          color: 'var(--color-text)',
        }}
      >
        {!bare && (
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <Wordmark size={19} />
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--color-gold)' }}>
              {season.title}
            </span>
          </div>
        )}

        <div className="px-5" style={{ paddingTop: bare ? 18 : 0 }}>
          <p className="font-display text-[30px] font-semibold leading-[1.02]" style={{ letterSpacing: '-0.04em' }}>
            {headline(tn, season)}
          </p>
        </div>

        <div className="mt-4 flex items-stretch gap-2 px-2.5">
          <Side label={season.thenLabel} result={tn.then} id={tn.thenType} dim />
          <Side label="Now" result={tn.now} id={tn.nowType} />
        </div>

        {/* The number the post is about */}
        <div className="mx-5 mt-4 flex items-end justify-between gap-4 border-t border-[#24221f] pt-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-textmut">Strength Score</p>
            <p className="font-display mt-1 text-[52px] font-semibold leading-[0.9]" style={{ letterSpacing: '-0.05em' }}>
              {signed(tn.scoreDelta)}
            </p>
          </div>
          <p className="tnum pb-1 text-right text-[13px] leading-snug text-text2">
            {tn.then.composite.strengthScore} <ToGlyph size={11} color="var(--color-textmut)" /> {tn.now.composite.strengthScore}
            <span className="block text-textmut">
              {topLabel(tn.then.composite.overallPct)} <ToGlyph size={10} color="var(--color-textmut)" /> {topLabel(tn.now.composite.overallPct).toLowerCase()}
            </span>
          </p>
        </div>

        {/* Lift by lift */}
        {rows.length > 0 && (
          <div className="mx-5 mt-4 flex flex-col gap-3 border-t border-[#24221f] pt-4">
            {rows.map((l) => (
              <div key={l.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[14px] font-semibold">{l.name}</span>
                  <span className="tnum shrink-0 text-[12px] text-textmut">
                    {l.thenMax} <ToGlyph size={9} color="var(--color-textmut)" /> {l.nowMax} {tn.unit}
                    <span className="ml-1.5 font-semibold text-text">{signed(l.delta)}</span>
                  </span>
                </div>
                {l.nowPct !== null && (
                  <div className="relative mt-2 h-[4px] w-full rounded-full" style={{ background: '#22211f' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(2, Math.round(l.nowPct))}%`, background: `linear-gradient(90deg, ${nowLook.color}, ${nowLook.light})` }}
                    />
                    {l.thenPct !== null && (
                      <span
                        aria-hidden
                        className="absolute top-[-3px] h-[10px] w-[2px] rounded-full"
                        style={{ left: `calc(${Math.max(1, Math.min(99, l.thenPct))}% - 1px)`, background: 'rgba(238,234,227,0.7)' }}
                      />
                    )}
                  </div>
                )}
              </div>
            ))}
            <p className="text-[10.5px] text-textmut">Estimated maxes. The tick marks where you started.</p>
          </div>
        )}

        {tn.newClubs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 pt-4">
            <span className="mr-0.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-textmut">New</span>
            {tn.newClubs.slice(0, 3).map((c) => (
              <span
                key={c}
                className="rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.07em]"
                style={{ border: '1px solid rgba(200,169,106,0.5)', color: 'var(--color-gold)' }}
              >
                {c}
              </span>
            ))}
          </div>
        )}

        {!bare ? (
          <div className="mx-5 mt-4 flex items-center justify-between border-t border-[#24221f] py-3.5">
            <span className="font-display text-[17px] font-semibold leading-none">{season.thenQuestion}</span>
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
