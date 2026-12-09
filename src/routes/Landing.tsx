import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../lib/analytics';
import { LandingCard } from '../components/LandingCard';
import { FitWidth } from '../components/FitWidth';
import { SiteShell } from '../components/SiteShell';
import { Link } from '../components/Link';
import { TypeMark, onColor } from '../components/brand';
import { TypeTile } from '../components/TypeTile';
import { CARD_WIDTH } from '../components/CardFace';
import { ARCHETYPES, ARCHETYPE_SHOWCASE, withArticle, type ArchetypeId } from '../data/archetypes';
import { latestSummary } from '../lib/history';
import { lastWrapped, season, seasonYear } from '../lib/season';

const TYPES = ARCHETYPE_SHOWCASE.map((id) => ARCHETYPES[id]);
const CYCLE_MS = 2800;

/**
 * Home. Its first job is still the start rate (homepage_view →
 * clicked_find_your_type): one CTA above the fold, the real card beside it,
 * and the type picker driving the preview. Below the fold it's a real site:
 * the ten types, quick one-lift checks, how it works.
 *
 * Deliberately light: no scoring engine, no html-to-image, no eager PostHog.
 */

const HEADLINES = {
  default: 'What kind of lifter are you?',
  bench: 'Strong, or just good at bench?',
  findout: 'Find out what kind of lifter you are.',
} as const;

/** Message match: continue the TikTok hook. Swap headline by UTM, else default. */
function resolveHeadline(): string {
  try {
    const p = new URLSearchParams(window.location.search);
    const raw = (p.get('utm_campaign') || p.get('utm_content') || '').toLowerCase();
    if (raw.includes('bench')) return HEADLINES.bench;
    if (raw.includes('findout') || raw.includes('actually') || raw.includes('type')) return HEADLINES.findout;
  } catch {
    /* default below */
  }
  return HEADLINES.default;
}

const CHECKS: { to: string; title: string; sub: string }[] = [
  { to: '/standards/bench', title: 'How strong is my bench?', sub: 'Your percentile and the standards for your bodyweight.' },
  { to: '/standards/squat', title: 'How strong is my squat?', sub: 'Novice to world class, in your units.' },
  { to: '/standards/deadlift', title: 'How strong is my deadlift?', sub: 'Where your pull sits, adjusted for age.' },
  { to: '/standards/1000-lb-club', title: 'Am I in the 1,000 lb club?', sub: 'Squat + bench + deadlift, and how far to go.' },
];

export function Landing({ onStart }: { onStart: () => void }) {
  const [headline] = useState(resolveHeadline);
  const [idx, setIdx] = useState(0);
  const userPicked = useRef(false);
  const chipRow = useRef<HTMLUListElement>(null);

  // Keep the active chip visible in the phone's swipe row, without moving the page.
  useEffect(() => {
    const row = chipRow.current;
    const chip = row?.children[idx] as HTMLElement | undefined;
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [idx]);
  const [mine] = useState(latestSummary);
  const [wrapped] = useState(() => ({ s: season(seasonYear()), last: lastWrapped() }));

  useEffect(() => {
    trackEvent('homepage_view', {
      path: window.location.pathname,
      referrer: document.referrer || undefined,
      returning: !!mine,
    });
  }, [mine]);

  // Auto-cycle the preview until someone picks a type (never under reduced motion).
  useEffect(() => {
    let reduced = false;
    try {
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      /* motion on */
    }
    if (reduced) return;
    const t = window.setInterval(() => {
      if (!userPicked.current) setIdx((i) => (i + 1) % TYPES.length);
    }, CYCLE_MS);
    return () => window.clearInterval(t);
  }, []);

  const pick = (i: number) => {
    userPicked.current = true;
    setIdx(i);
    trackEvent('landing_type_previewed', { archetype: TYPES[i].name });
  };

  const start = (where: string) => {
    trackEvent('clicked_find_your_type', {
      path: window.location.pathname,
      cta_location: where,
      previewed_type: userPicked.current ? TYPES[idx].name : undefined,
    });
    onStart();
  };

  const active = TYPES[idx];
  const mineArch = mine?.archetype && mine.archetype in ARCHETYPES ? ARCHETYPES[mine.archetype as ArchetypeId] : null;

  return (
    <SiteShell tab="home" wide hideCta>
      {mine && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <p className="flex items-center gap-3 text-[14px] text-text2">
            {mineArch && <TypeMark signature={mineArch.signature} color={mineArch.light} size={22} />}
            <span>
              Welcome back.{' '}
              {mineArch ? (
                <>
                  You're <span className="font-semibold text-text">{withArticle(mineArch.name)}</span>
                </>
              ) : (
                'Your card is saved'
              )}
              {mine.pct !== null ? `, ${topLabel(mine.pct)}.` : '.'}
            </span>
          </p>
          <div className="flex gap-2">
            <Link to="/me" className="inline-flex h-9 items-center rounded-sm border border-[#363636] px-4 text-[14px] font-semibold text-text hover:border-textmut">
              My card
            </Link>
            <button onClick={() => start('welcome_back')} className="inline-flex h-9 items-center rounded-sm border border-line px-4 text-[14px] font-semibold text-text hover:border-textmut">
              Retest
            </button>
          </div>
        </div>
      )}

      {/* Hero: the question, the one CTA, the real card */}
      <section className="grid grid-cols-1 gap-10 pt-8 md:pt-14 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-16 lg:pt-16">
        <div>
          <Link
            to={wrapped.last ?? '/wrapped'}
            onClick={() => trackEvent('wrapped_cta_clicked', { from: 'home', has_wrapped: !!wrapped.last })}
            className="mb-6 inline-flex items-center gap-2.5 rounded-sm border border-[#363636] py-1.5 pl-1.5 pr-4 text-[14px] font-semibold text-text transition-colors hover:border-textmut"
          >
            <span className="font-mono rounded-sm px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]" style={{ background: 'var(--color-gold)', color: 'var(--color-ink)' }}>
              New
            </span>
            {wrapped.last ? `Your ${wrapped.s.title}` : `Caliber ${wrapped.s.title}`}
          </Link>
          <p className="eyebrow">Ranked for your age and bodyweight</p>
          <h1
            className="font-display mt-3 font-semibold text-text"
            style={{ fontSize: 'clamp(4.3rem, 19.5vw, 7.6rem)' }}
          >
            {headline}
          </h1>
          <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-text2 lg:text-[19px]">
            Enter a few lifts. Get your lifter type, where you rank, and a card worth posting.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              onClick={() => start('hero')}
              className="btn-gold inline-flex h-[58px] items-center justify-center rounded-sm px-10 text-[17px] font-semibold sm:w-auto"
            >
              Get my type
            </button>
            <p className="text-center text-[14px] text-textmut sm:text-left">Free. No signup. Two quick screens.</p>
          </div>

          {/* The ten types drive the preview */}
          <div className="mt-9 lg:mt-10">
            <p className="eyebrow" id="types-h">
              Preview a type
            </p>
            {/* One swipeable row on phones so the card stays near the fold; wraps on desktop. */}
            <ul
              ref={chipRow}
              aria-labelledby="types-h"
              className="relative -mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
            >
              {TYPES.map((t, i) => {
                const on = i === idx;
                return (
                  <li key={t.id} className="shrink-0">
                    <button
                      onClick={() => pick(i)}
                      aria-pressed={on}
                      className="inline-flex h-9 items-center gap-2 rounded-sm border px-3 text-[14px] font-semibold transition-colors"
                      style={{
                        background: on ? t.color : 'transparent',
                        borderColor: on ? t.color : 'var(--color-line)',
                        color: on ? onColor(t.color) : 'var(--color-text2)',
                      }}
                    >
                      <TypeMark signature={t.signature} size={13} color={on ? onColor(t.color) : t.light} />
                      {t.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[420px]">
          <FitWidth width={CARD_WIDTH}>
            <LandingCard id={active.id} />
          </FitWidth>
        </div>
      </section>

      {/* The types */}
      <section className="mt-24" aria-labelledby="all-types">
        <div className="flex items-end justify-between gap-4">
          <h2 id="all-types" className="font-display text-[39px] font-semibold leading-[0.98] text-text md:text-[49px]">
            Ten types.
            <br className="sm:hidden" /> One is yours.
          </h2>
          <Link to="/types" className="shrink-0 pb-1 text-[15px] font-semibold text-text underline-offset-4 hover:underline">
            See all
          </Link>
        </div>
        <ul className="-mx-5 mt-6 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-5 md:overflow-visible md:px-0">
          {ARCHETYPE_SHOWCASE.map((id) => (
            <li key={id} className="w-[200px] shrink-0 snap-start md:w-auto">
              <TypeTile id={id} compact onClick={() => trackEvent('type_tile_clicked', { archetype: ARCHETYPES[id].name, from: 'home' })} />
            </li>
          ))}
        </ul>
      </section>

      {/* Quick checks: one question, one screen */}
      <section className="mt-24 grid gap-8 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="checks">
        <div>
          <h2 id="checks" className="font-display text-[39px] font-semibold leading-[0.98] text-text md:text-[49px]">
            Just one lift?
          </h2>
          <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-text2">
            Check a single lift against the standards for your sex, age and bodyweight. Ten seconds, no type needed.
          </p>
        </div>
        <ol className="border-t border-line">
          {CHECKS.map((c, i) => (
            <li key={c.to} className="border-b border-line">
              <Link to={c.to} className="group flex items-center gap-5 py-5">
                <span className="font-display w-8 shrink-0 text-[24px] font-semibold text-textmut">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] font-semibold text-text">{c.title}</span>
                  <span className="mt-0.5 block text-[14px] text-textmut">{c.sub}</span>
                </span>
                <Chevron />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* How it works */}
      <section className="mt-24" aria-labelledby="how">
        <h2 id="how" className="font-display text-[39px] font-semibold leading-[0.98] text-text md:text-[49px]">
          How it works
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {[
            ['Enter your best recent sets', 'Weight and reps from a hard set on bench, squat, deadlift, or any of 60+ lifts. We estimate your max.'],
            ['We rank each lift', 'Against published strength standards for your sex, adjusted for your age and bodyweight.'],
            ['Get your type and your card', 'Which side of your body leads, where you rank overall, and a card to post or challenge a friend with.'],
          ].map(([h, p], i) => (
            <li key={h} className="border-t border-line pt-5">
              <p className="font-display text-[22px] font-semibold text-gold">{String(i + 1).padStart(2, '0')}</p>
              <p className="mt-2 text-[19px] font-semibold text-text">{h}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-text2">{p}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-[15px] text-text2">
          Questions about the score, kg vs lb or your data?{' '}
          <Link to="/faq" className="font-semibold text-text underline underline-offset-4">Read the FAQ</Link>
        </p>
        <div className="metal mt-12 rounded-3xl">
        <div className="flex flex-col items-start gap-3 rounded-md px-6 py-8 md:flex-row md:items-center md:justify-between md:px-10" style={{ background: '#141414', border: '1px solid #2a2a2a' }}>
          <div>
            <p className="font-display text-[39px] font-semibold leading-[1]">Settle it with your crew.</p>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-text2">
              Every card comes with a challenge link. Your friend enters their lifts and you both get the head-to-head.
            </p>
          </div>
          <button
            onClick={() => start('crew_band')}
            className="btn-gold mt-3 inline-flex h-[54px] shrink-0 items-center justify-center rounded-sm px-8 text-[16px] font-semibold md:mt-0"
          >
            Get my type
          </button>
        </div>
        </div>
      </section>
    </SiteShell>
  );
}

/** Same bounds as lib/result topPercent, without importing the scoring engine. */
function topLabel(pct: number): string {
  const top = Math.min(99, Math.max(0.1, 100 - pct));
  return `top ${top >= 10 ? Math.round(top) : top.toFixed(1)}%`;
}

function Chevron() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="shrink-0 text-textmut transition-transform group-hover:translate-x-0.5 group-hover:text-text">
      <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
