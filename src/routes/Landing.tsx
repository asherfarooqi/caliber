import { useEffect, useRef, useState } from 'react';
import { APP_NAME, HANDLE, shareHost } from '../config';
import { trackEvent } from '../lib/analytics';
import { LandingCard } from '../components/LandingCard';
import { ARCHETYPES, ARCHETYPE_SHOWCASE } from '../data/archetypes';

const TYPES = ARCHETYPE_SHOWCASE.map((id) => ARCHETYPES[id]);
const CYCLE_MS = 2800;

/**
 * The landing route — the one screen ~95% of TikTok traffic bounces from. Its
 * ONLY job is to raise the start rate (homepage_view → clicked_find_your_type).
 *
 * One CTA, above the fold. The preview card shows exactly what you get, and
 * the type list drives it: tap a type to see its card (that's the "which one
 * am I?" itch). Auto-cycles until the visitor picks one. Mobile: a single
 * column; desktop: copy + types on the left, the card on the right.
 *
 * Deliberately lightweight: no scoring engine, no html-to-image, no eager
 * PostHog — those load when the visitor taps "Find my type".
 */

const HEADLINES = {
  default: 'What kind of lifter are you?',
  bench: 'Strong — or just good at bench?',
  findout: 'Find out what kind of lifter you actually are.',
} as const;

/** Message match: continue the TikTok hook. Swap headline by UTM, else default. */
function resolveHeadline(): string {
  try {
    const p = new URLSearchParams(window.location.search);
    const raw = (p.get('utm_campaign') || p.get('utm_content') || '').toLowerCase();
    if (raw.includes('bench')) return HEADLINES.bench;
    if (raw.includes('findout') || raw.includes('actually') || raw.includes('type'))
      return HEADLINES.findout;
  } catch {
    /* default below */
  }
  return HEADLINES.default;
}

export function Landing({ onStart }: { onStart: () => void }) {
  const [headline] = useState(resolveHeadline);
  const [idx, setIdx] = useState(0);
  const userPicked = useRef(false);

  useEffect(() => {
    trackEvent('homepage_view', {
      path: window.location.pathname,
      referrer: document.referrer || undefined,
    });
  }, []);

  // Auto-cycle the preview until someone picks a type (and never under reduced motion).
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

  const start = () => {
    trackEvent('clicked_find_your_type', {
      path: window.location.pathname,
      cta_location: 'hero',
      previewed_type: userPicked.current ? TYPES[idx].name : undefined,
    });
    onStart();
  };

  const active = TYPES[idx];

  return (
    <div className="app-bg min-h-dvh w-full">
      <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 lg:grid lg:max-w-[1060px] lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-20 lg:px-10">
        <header className="pt-4 lg:col-span-2 lg:pt-8">
          <p className="font-display text-lg font-black tracking-tight text-text">
            {APP_NAME}
            <span className="text-accent">.</span>
          </p>
        </header>

        {/* Copy + the one CTA */}
        <section className="lg:col-start-1 lg:row-start-2 lg:self-end lg:pt-16">
          <h1
            className="font-display mt-5 font-black tracking-[-0.03em] text-text lg:mt-0"
            style={{ fontSize: 'clamp(2.15rem, 9.5vw, 3.6rem)', lineHeight: 1.0 }}
          >
            {headline}
          </h1>
          <p className="mt-3 max-w-[30rem] text-[16px] leading-snug text-text2 lg:text-[18px]">
            Enter a few lifts. Get your lifter type, how you rank for your age and bodyweight,
            and a card worth posting.
          </p>
          <div className="mt-5 lg:max-w-[22rem]">
            <button
              onClick={start}
              className="font-display flex w-full items-center justify-center rounded-xl bg-accent px-5 text-[17px] font-black tracking-tight text-[#0E0F12] transition-colors hover:bg-[#ff8a45]"
              style={{ minHeight: 56 }}
            >
              Find my type →
            </button>
            <p className="mt-2 text-center text-[13px] text-text2 lg:text-left">
              Free · No signup · Two quick screens
            </p>
          </div>
        </section>

        {/* The preview: exactly what you get */}
        <div className="mt-8 lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:mt-0 lg:self-center lg:pt-16">
          <LandingCard id={active.id} />
        </div>

        {/* The ten types — each one previews its card */}
        <section className="mt-9 pb-10 lg:col-start-1 lg:row-start-3 lg:mt-12 lg:self-start" aria-labelledby="types-h">
          <h2 id="types-h" className="font-mono text-[11px] uppercase tracking-[0.22em] text-textmut">
            {TYPES.length} types · tap one to preview
          </h2>
          <ul className="mt-3 flex flex-wrap gap-x-1 gap-y-1">
            {TYPES.map((t, i) => {
              const on = i === idx;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => pick(i)}
                    aria-pressed={on}
                    className="font-display rounded-md px-2 py-1.5 text-[15px] font-extrabold tracking-tight transition-colors"
                    style={{
                      color: on ? '#0E0F12' : t.color,
                      background: on ? t.color : 'transparent',
                    }}
                  >
                    <span aria-hidden className="mr-1.5 font-sans text-[11px]">
                      {t.icon}
                    </span>
                    {t.name}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-[13px] leading-relaxed text-textmut">
            Ranked on published strength standards, adjusted for sex, age and bodyweight.
            <span className="mt-1 block">
              {shareHost()} · {HANDLE}
            </span>
          </p>
        </section>
      </div>
    </div>
  );
}
