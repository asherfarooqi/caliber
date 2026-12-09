/**
 * Path-based routes for the site (home, types, standards, me) plus the two
 * funnel routes that predate them (/test for the quiz, /r for results).
 * Vercel rewrites every non-API path to index.html (vercel.json), so a deep
 * link or a refresh on any of these lands here.
 */
import { typeFromSlug, type ArchetypeId } from '../data/archetypes';

export type Route =
  | { name: 'home' }
  | { name: 'quiz' }
  | { name: 'result' }
  | { name: 'types' }
  | { name: 'type'; id: ArchetypeId }
  | { name: 'standards'; tool: StandardsTool }
  | { name: 'me' }
  | { name: 'wrapped' }
  | { name: 'simulate' }
  | { name: 'faq' }
  | { name: 'leagues' }
  | { name: 'league'; leagueId: string }
  | { name: 'join'; code: string }
  | { name: 'notfound' };

export type Tab = 'home' | 'types' | 'standards' | 'me';

/** The checks on the Standards tab: one lift each, or the 1,000 lb club. */
export const STANDARDS_TOOLS = ['bench', 'squat', 'deadlift', 'overhead-press', '1000-lb-club'] as const;
export type StandardsTool = (typeof STANDARDS_TOOLS)[number];

export function parseRoute(pathname: string, search: string, state: unknown): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  // Wrapped links carry a full result too, so this goes before the /r fallback.
  if (path === '/wrapped') return { name: 'wrapped' };
  // /r is the result route; "/?s=…&L=…" is the edge function's fallback form.
  if (path === '/r' || (params.has('s') && params.has('L'))) return { name: 'result' };
  if (path === '/test') return { name: 'quiz' };
  // History entries from before /test existed kept the quiz on "/".
  if (path === '/' && (state as { cal?: string } | null)?.cal === 'quiz') return { name: 'quiz' };
  if (path === '/') return { name: 'home' };
  if (path === '/types') return { name: 'types' };
  const t = path.match(/^\/types\/([\w-]+)$/);
  if (t) {
    const id = typeFromSlug(t[1]);
    return id ? { name: 'type', id } : { name: 'notfound' };
  }
  if (path === '/standards') return { name: 'standards', tool: 'bench' };
  const s = path.match(/^\/standards\/([\w-]+)$/);
  if (s) {
    const tool = s[1].toLowerCase() as StandardsTool;
    return STANDARDS_TOOLS.includes(tool) ? { name: 'standards', tool } : { name: 'notfound' };
  }
  if (path === '/me') return { name: 'me' };
  if (path === '/simulate') return { name: 'simulate' };
  if (path === '/faq') return { name: 'faq' };
  if (path === '/leagues') return { name: 'leagues' };
  const lg = path.match(/^\/leagues\/([0-9a-f-]{36})$/i);
  if (lg) return { name: 'league', leagueId: lg[1].toLowerCase() };
  const j = path.match(/^\/join\/([A-Za-z0-9]{6})$/);
  if (j) return { name: 'join', code: j[1].toUpperCase() };
  return { name: 'notfound' };
}

export function currentRoute(): Route {
  let state: unknown = null;
  try {
    state = window.history.state;
  } catch {
    /* no history */
  }
  return parseRoute(window.location.pathname, window.location.search, state);
}

/** Which bottom tab a route lights up (null = none: the quiz, a stranger's card). */
export function tabOf(route: Route): Tab | null {
  switch (route.name) {
    case 'home':
      return 'home';
    case 'types':
    case 'type':
      return 'types';
    case 'standards':
      return 'standards';
    case 'me':
    case 'simulate':
    case 'leagues':
    case 'league':
    case 'join':
      return 'me';
    default:
      return null;
  }
}

/** Client-side navigation: push a history entry and let App re-read the URL. */
export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (opts.replace) window.history.replaceState({}, '', to);
  else window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
  window.scrollTo(0, 0);
}
