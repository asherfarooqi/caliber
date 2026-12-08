import { useEffect, useState, type ReactNode } from 'react';
import { APP_NAME, HANDLE, shareHost } from '../config';
import { trackEvent } from '../lib/analytics';
import { Shell } from '../components/Shell';
import { LandingCard } from '../components/LandingCard';
import { ARCHETYPES, ARCHETYPE_SHOWCASE } from '../data/archetypes';

const TYPES = ARCHETYPE_SHOWCASE.map((id) => ARCHETYPES[id]);

/**
 * The landing route — the one screen ~95% of TikTok traffic bounces from. Its
 * ONLY job is to raise the start rate (homepage_view → clicked_find_your_type).
 *
 * It is deliberately lightweight: no funnel, no scoring engine, no
 * html-to-image, no eager PostHog. Those load only when the visitor taps
 * "Find my type" (App lazy-loads the quiz chunk then). The page is short enough
 * that the single above-the-fold CTA stays on screen — one button, no clutter.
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

  useEffect(() => {
    trackEvent('homepage_view', {
      path: window.location.pathname,
      referrer: document.referrer || undefined,
    });
  }, []);

  const start = () => {
    trackEvent('clicked_find_your_type', { path: window.location.pathname, cta_location: 'hero' });
    onStart();
  };

  return (
    <Shell>
      {/* Top bar — wordmark only, no nav competing with the CTA */}
        <header className="flex items-center pt-3 pb-1">
          <p className="font-display text-lg font-black tracking-tight text-text">
            {APP_NAME}
            <span className="text-accent">.</span>
          </p>
        </header>

        {/* ── Above the fold ── */}
        <section className="flex flex-col">
          <h1
            className="font-display mt-4 font-black tracking-[-0.03em] text-text"
            style={{ fontSize: 'clamp(2.1rem, 9.5vw, 2.55rem)', lineHeight: 1.02 }}
          >
            {headline}
          </h1>
          <p className="mt-2.5 text-[16px] leading-snug text-text2">
            Enter a few lifts. Get your <span className="text-text">lifter type</span>, how you rank
            for your age and bodyweight, and a card worth posting.
          </p>

          <div className="mt-4">
            <LandingCard />
          </div>

          <p className="mt-3 text-center text-[17px] font-bold text-text">
            {TYPES.length} lifter types. <span className="text-accent">You're one of them.</span>
          </p>

          <div className="mt-3">
            <CtaButton onClick={start}>Find my type →</CtaButton>
          </div>
          <p className="mt-2 text-center text-[13px] text-text2">Free · No signup · 2 quick screens</p>
        </section>

        {/* ── Below the fold (kept short) ── */}
        <section className="mt-12 flex flex-col gap-7 pb-12">
          <div>
            <h2 className="font-mono text-[11px] uppercase tracking-[0.22em] text-textmut">
              The {TYPES.length} types
            </h2>
            <ul className="mt-3 flex flex-col divide-y divide-line border-y border-line">
              {TYPES.map((t) => (
                <li key={t.id} className="flex items-baseline gap-3 py-2.5">
                  <span aria-hidden className="w-4 shrink-0 text-center text-[13px]" style={{ color: t.color }}>
                    {t.icon}
                  </span>
                  <span className="font-display shrink-0 text-[14px] font-extrabold tracking-tight" style={{ color: t.color }}>
                    {t.name}
                  </span>
                  <span className="truncate text-[13px] text-text2">{t.tagline}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-center text-[13px] leading-relaxed text-text2">
            Ranked on published strength standards, adjusted for sex, age and bodyweight.
          </p>

          <div>
            <CtaButton onClick={() => { trackEvent('clicked_find_your_type', { path: window.location.pathname, cta_location: 'types_list' }); onStart(); }}>
              Find my type →
            </CtaButton>
          </div>

          <footer className="flex flex-col items-center gap-1 pt-2">
            <p className="font-display text-sm font-black tracking-tight text-textmut">
              {APP_NAME}
              <span className="text-accent">.</span>
            </p>
            <p className="font-mono text-[11px] text-textmut">
              {shareHost()} · {HANDLE}
            </p>
          </footer>
        </section>
    </Shell>
  );
}

function CtaButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="font-display flex w-full items-center justify-center rounded-xl bg-accent px-5 text-[17px] font-black tracking-tight text-[#0E0F12] transition-colors hover:bg-[#ff8a45]"
      style={{ minHeight: 56 }}
    >
      {children}
    </button>
  );
}
