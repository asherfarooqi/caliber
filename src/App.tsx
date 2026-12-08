import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Landing } from './routes/Landing';
import { Shell } from './components/Shell';
import { goToQuiz, navState, takeChallenger } from './lib/nav';
import { ErrorBoundary } from './components/ErrorBoundary';

// Code-split: the funnel (scoring engine, html-to-image, step UI) and the
// shared-result view load ONLY when needed, never on the landing (P0: speed).
const Quiz = lazy(() => import('./routes/Quiz'));
const Result = lazy(() => import('./routes/Result').then((m) => ({ default: m.Result })));

type Route = 'landing' | 'quiz' | 'result';

function getRoute(): Route {
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  // /r is the result route; "/?s=…&L=…" is the edge function's fallback form.
  if (path === '/r' || (params.has('s') && params.has('L'))) return 'result';
  return navState().cal === 'quiz' ? 'quiz' : 'landing';
}

/** Lightweight hold while a lazy chunk loads — no heavy deps, no layout jump. */
function Splash() {
  return (
    <Shell>
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-display text-2xl font-black tracking-tight text-textmut">
          CALIBER<span className="text-accent">.</span>
        </p>
      </div>
    </Shell>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>(getRoute);

  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Warm the quiz chunk once the landing is idle so the CTA tap feels instant.
  useEffect(() => {
    if (route !== 'landing') return;
    const warm = () => void import('./routes/Quiz');
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(warm);
    else setTimeout(warm, 2000);
  }, [route]);

  // Challenge acceptance stashes the challenger first and then calls this.
  const acceptChallenge = useCallback(() => goToQuiz(0), []);
  // A plain start from the landing never carries a stale challenge along.
  const startFresh = useCallback(() => {
    takeChallenger();
    goToQuiz(0);
  }, []);

  return (
    <ErrorBoundary>
      {route === 'result' ? (
        <Suspense fallback={<Splash />}>
          <Result onStartQuiz={acceptChallenge} />
        </Suspense>
      ) : route === 'quiz' ? (
        <Suspense fallback={<Splash />}>
          <Quiz />
        </Suspense>
      ) : (
        <Landing onStart={startFresh} />
      )}
      <Analytics />
      <SpeedInsights />
    </ErrorBoundary>
  );
}
