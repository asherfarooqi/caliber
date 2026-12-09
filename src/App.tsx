import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Landing } from './routes/Landing';
import { goToQuiz, takeChallenger } from './lib/nav';
import { currentRoute, type Route } from './lib/router';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteShell } from './components/SiteShell';
import { Wordmark } from './components/brand';
import { Link } from './components/Link';
import { trackEvent } from './lib/analytics';
import { ARCHETYPES } from './data/archetypes';

// Code-split: the funnel (scoring engine, html-to-image, step UI) and the other
// sections load only when visited, never on the landing (P0: speed).
const Quiz = lazy(() => import('./routes/Quiz'));
const Result = lazy(() => import('./routes/Result').then((m) => ({ default: m.Result })));
const TypesIndex = lazy(() => import('./pages/Types').then((m) => ({ default: m.TypesIndex })));
const TypePage = lazy(() => import('./pages/Types').then((m) => ({ default: m.TypePage })));
const Standards = lazy(() => import('./pages/Standards').then((m) => ({ default: m.Standards })));
const Me = lazy(() => import('./pages/Me').then((m) => ({ default: m.Me })));
const Simulator = lazy(() => import('./pages/Simulator').then((m) => ({ default: m.Simulator })));
const Leagues = lazy(() => import('./pages/Leagues').then((m) => ({ default: m.Leagues })));
const FaqPage = lazy(() => import('./pages/Faq').then((m) => ({ default: m.FaqPage })));
const Wrapped = lazy(() => import('./pages/Wrapped').then((m) => ({ default: m.Wrapped })));

const TITLE = 'Caliber | What kind of lifter are you?';

function titleFor(route: Route): string {
  switch (route.name) {
    case 'types':
      return 'The 10 lifter types | Caliber';
    case 'type':
      return `${ARCHETYPES[route.id].name}: ${ARCHETYPES[route.id].tagline} | Caliber`;
    case 'standards':
      return route.tool === '1000-lb-club'
        ? 'Am I in the 1,000 lb club? | Caliber'
        : `How strong is my ${route.tool.replace('-', ' ')}? Strength standards | Caliber`;
    case 'me':
      return 'My profile | Caliber';
    case 'simulate':
      return 'Strength simulator | Caliber';
    case 'faq':
      return 'How Caliber works: score, standards, kg vs lb, privacy | Caliber';
    case 'leagues':
    case 'league':
      return 'Leagues | Caliber';
    case 'join':
      return 'Join a league | Caliber';
    case 'wrapped':
      return 'Caliber Wrapped | Your year in lifting';
    case 'quiz':
      return 'Find your lifter type | Caliber';
    case 'notfound':
      return 'Not found | Caliber';
    default:
      return TITLE;
  }
}

/** Lightweight hold while a lazy chunk loads: no heavy deps, no layout jump. */
function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg">
      <Wordmark size={34} ink="var(--color-textmut)" />
    </div>
  );
}

function NotFound() {
  return (
    <SiteShell tab={null}>
      <section className="pt-16">
        <p className="eyebrow">404</p>
        <h1 className="font-display mt-3 text-[63px] font-semibold leading-[0.98] text-text">Missed the lift.</h1>
        <p className="mt-4 text-[17px] text-text2">That page doesn't exist. Try one of these.</p>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link to="/" className="btn-gold inline-flex h-11 items-center rounded-sm px-5 font-semibold">Home</Link>
          <Link to="/types" className="inline-flex h-11 items-center rounded-sm border border-line px-5 font-semibold text-text">Types</Link>
          <Link to="/standards" className="inline-flex h-11 items-center rounded-sm border border-line px-5 font-semibold text-text">Standards</Link>
        </div>
      </section>
    </SiteShell>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Title + a page view for every section (the landing keeps homepage_view too).
  const key = route.name + ('id' in route ? route.id : '') + ('tool' in route ? route.tool : '');
  useEffect(() => {
    document.title = titleFor(route);
    if (route.name !== 'quiz' && route.name !== 'result') {
      trackEvent('page_viewed', { page: route.name, path: window.location.pathname });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Leaving the funnel abandons any pending challenge (never attach it to a later run).
  useEffect(() => {
    if (route.name !== 'quiz' && route.name !== 'result') takeChallenger();
  }, [route.name]);

  // Warm the quiz chunk once a page is idle so the CTA tap feels instant.
  useEffect(() => {
    if (route.name === 'quiz') return;
    const warm = () => void import('./routes/Quiz');
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm);
    else setTimeout(warm, 2000);
  }, [route.name]);

  // Challenge acceptance stashes the challenger first and then calls this.
  const acceptChallenge = useCallback(() => goToQuiz(0), []);
  // A plain start never carries a stale challenge along.
  const startFresh = useCallback(() => {
    takeChallenger();
    goToQuiz(0);
  }, []);

  let page;
  switch (route.name) {
    case 'result':
      page = <Result onStartQuiz={acceptChallenge} />;
      break;
    case 'quiz':
      page = <Quiz />;
      break;
    case 'types':
      page = <TypesIndex onStart={startFresh} />;
      break;
    case 'type':
      page = <TypePage key={route.id} id={route.id} onStart={startFresh} />;
      break;
    case 'standards':
      page = <Standards tool={route.tool} />;
      break;
    case 'me':
      page = <Me onStart={startFresh} />;
      break;
    case 'simulate':
      page = <Simulator key={window.location.search} onStart={startFresh} />;
      break;
    case 'leagues':
      page = <Leagues view="list" />;
      break;
    case 'league':
      page = <Leagues key={route.leagueId} view="board" id={route.leagueId} />;
      break;
    case 'join':
      page = <Leagues key={route.code} view="join" code={route.code} />;
      break;
    case 'faq':
      page = <FaqPage onStart={startFresh} />;
      break;
    case 'wrapped':
      page = <Wrapped key={window.location.search} onStart={startFresh} />;
      break;
    case 'notfound':
      page = <NotFound />;
      break;
    default:
      page = <Landing onStart={startFresh} />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<Splash />}>{page}</Suspense>
      <Analytics />
      <SpeedInsights />
    </ErrorBoundary>
  );
}
