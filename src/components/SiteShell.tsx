import type { ReactNode } from 'react';
import { HANDLE, shareHost } from '../config';
import type { Tab } from '../lib/router';
import { trackEvent } from '../lib/analytics';
import { Link } from './Link';
import { Wordmark } from './brand';

const TABS: { id: Tab; label: string; to: string; icon: (on: boolean) => ReactNode }[] = [
  { id: 'home', label: 'Home', to: '/', icon: (on) => <HomeIcon on={on} /> },
  { id: 'types', label: 'Types', to: '/types', icon: (on) => <TypesIcon on={on} /> },
  { id: 'standards', label: 'Standards', to: '/standards', icon: (on) => <PlateIcon on={on} /> },
  { id: 'me', label: 'Profile', to: '/me', icon: (on) => <CardIcon on={on} /> },
];

/**
 * The site frame: a top bar (wordmark, section links on tablet and up, the one
 * call to action), the page, a footer, and on phones an app-style tab bar.
 * The quiz deliberately doesn't use this: it's a focused, full-screen flow.
 */
export function SiteShell({
  tab,
  children,
  wide = false,
  mid = false,
  hideCta = false,
}: {
  tab: Tab | null;
  children: ReactNode;
  /** Pages with a desktop grid (home, types) get the wider column. */
  wide?: boolean;
  /** Phone column, opening to two columns on desktop (result, profile, simulator). */
  mid?: boolean;
  hideCta?: boolean;
}) {
  const nav = (to: Tab) => trackEvent('nav_clicked', { to, from: tab ?? 'none' });
  return (
    <div className="min-h-dvh w-full bg-bg">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1120px] items-center gap-6 px-5 md:h-16 md:px-8">
          <Link to="/" aria-label="Caliber home" onClick={() => nav('home')} className="shrink-0">
            <Wordmark size={24} />
          </Link>
          <nav aria-label="Sections" className="hidden flex-1 items-center gap-1 md:flex">
            {TABS.map((t) => (
              <Link
                key={t.id}
                to={t.to}
                onClick={() => nav(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={
                  'rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors ' +
                  (tab === t.id ? 'text-text' : 'text-textmut hover:text-text')
                }
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto md:ml-0">
            {!hideCta && (
              <Link
                to="/test"
                onClick={() => trackEvent('clicked_find_your_type', { path: window.location.pathname, cta_location: 'header' })}
                className="inline-flex h-9 items-center rounded-sm border border-[#363636] px-4 text-[14px] font-semibold text-text transition-colors hover:border-textmut"
              >
                Get my type
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className={'mx-auto w-full px-5 md:px-8 ' + (wide ? 'max-w-[1120px]' : mid ? 'max-w-[520px] lg:max-w-[1040px]' : 'max-w-[520px]')}>{children}</div>

      <footer className="mx-auto mt-16 w-full max-w-[1120px] border-t border-line px-5 pt-8 pb-28 md:px-8 md:pb-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Wordmark size={20} />
            <p className="mt-3 text-[14px] leading-relaxed text-textmut">
              Ranked on published strength standards, adjusted for sex, age and bodyweight. Free, no signup.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-[14px]">
            <Link to="/test" className="text-text2 hover:text-text">Get my type</Link>
            <Link to="/types" className="text-text2 hover:text-text">All 10 types</Link>
            <Link to="/standards/bench" className="text-text2 hover:text-text">Bench standards</Link>
            <Link to="/standards/squat" className="text-text2 hover:text-text">Squat standards</Link>
            <Link to="/standards/deadlift" className="text-text2 hover:text-text">Deadlift standards</Link>
            <Link to="/standards/1000-lb-club" className="text-text2 hover:text-text">1,000 lb club</Link>
            <Link to="/faq" className="text-text2 hover:text-text">FAQ</Link>
          </nav>
        </div>
        <p className="mt-8 text-[13px] text-textmut">
          {shareHost()} · {HANDLE}
        </p>
      </footer>

      {/* Phone tab bar */}
      <nav
        aria-label="Tabs"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="mx-auto grid max-w-[520px] grid-cols-4">
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <li key={t.id}>
                <Link
                  to={t.to}
                  onClick={() => nav(t.id)}
                  aria-current={on ? 'page' : undefined}
                  className={'flex h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ' + (on ? 'text-text' : 'text-textmut')}
                >
                  {t.icon(on)}
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

const stroke = (on: boolean) => ({
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: on ? 2 : 1.6,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
});

function HomeIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path d="M4 10.5 12 4l8 6.5V20H4z" {...stroke(on)} fill={on ? 'currentColor' : 'none'} />
    </svg>
  );
}
function TypesIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      {[
        [3, 9],
        [8.5, 4],
        [14, 12],
        [19.5, 7],
      ].map(([x, y]) => (
        <rect key={x} x={x - 1.5} y={y} width={3.5} height={20 - y} rx={1} {...stroke(on)} fill={on ? 'currentColor' : 'none'} />
      ))}
    </svg>
  );
}
function PlateIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="8.5" {...stroke(on)} fill={on ? 'currentColor' : 'none'} />
      <circle cx="12" cy="12" r="2.2" {...stroke(on)} fill={on ? 'var(--color-bg)' : 'none'} />
    </svg>
  );
}
function CardIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="3" width="14" height="18" rx="2.5" {...stroke(on)} fill={on ? 'currentColor' : 'none'} />
      <path d="M8.5 15.5h7" {...stroke(on)} stroke={on ? 'var(--color-bg)' : 'currentColor'} />
    </svg>
  );
}
