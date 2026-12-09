import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { SiteShell } from '../components/SiteShell';
import { Link } from '../components/Link';
import { TypeMark } from '../components/brand';
import { AccountPanel } from '../components/AccountPanel';
import { DivisionBadge } from '../components/StrengthProfile';
import { Segmented, primaryCls, secondaryCls } from '../components/ui';
import { ARCHETYPES } from '../data/archetypes';
import { ACCOUNTS_ENABLED, useAccount } from '../lib/account-lite';
import { CODE_RE, METRICS, normalizeCode, standings, type Metric } from '../lib/league-rank';
import type { League, LeagueBoard, LeagueKind } from '../lib/leagues';
import { historyEntries } from '../lib/history';
import { navigate } from '../lib/router';
import { shareOrigin } from '../config';
import { trackEvent } from '../lib/analytics';
import type { Unit } from '../lib/units';

const fieldCls =
  'w-full rounded-2xl border border-line bg-raised px-5 py-4 text-[17px] text-text outline-none transition-colors placeholder:text-textmut focus:border-text';
const panel = 'w-full rounded-3xl border border-line bg-surface p-5';

const KINDS: { value: LeagueKind; label: string }[] = [
  { value: 'friends', label: 'Friends' },
  { value: 'gym', label: 'Gym' },
  { value: 'school', label: 'School' },
  { value: 'team', label: 'Team' },
];

const lib = () => import('../lib/leagues');

/** /leagues, /leagues/:id and /join/:code. */
export function Leagues({ view, id, code }: { view: 'list' | 'board' | 'join'; id?: string; code?: string }) {
  const acct = useAccount();

  if (!ACCOUNTS_ENABLED) {
    return (
      <SiteShell tab="me">
        <section className="pt-12">
          <p className="eyebrow">Leagues</p>
          <h1 className="font-display mt-3 text-[44px] font-semibold leading-[0.98] text-text">Private leagues are coming.</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-text2">
            Leaderboards for your friends, gym, school or team, invite-only. They need accounts, which are switching on soon.
          </p>
          <Link to="/me" className={secondaryCls + ' mt-8 h-[52px]'}>
            Back to my profile
          </Link>
        </section>
      </SiteShell>
    );
  }

  if (acct.status !== 'signed-in') {
    return (
      <SiteShell tab="me">
        <section className="pt-10">
          <p className="eyebrow">{view === 'join' ? 'You’re invited' : 'Leagues'}</p>
          <h1 className="font-display mt-3 text-[42px] font-semibold leading-[0.98] text-text">
            {view === 'join' ? 'Join the league' : 'Leaderboards for your people'}
          </h1>
          {view === 'join' && code && <JoinPreview code={code} />}
          <p className="mt-4 text-[17px] leading-relaxed text-text2">
            Private, invite-only boards for your friends, gym, school or team. Scores come from each member's real card, ranked against the same group so
            it's fair. Sign in with your email to {view === 'join' ? 'join' : 'start one'}.
          </p>
        </section>
        <div className="mt-6">{acct.status === 'unknown' ? <p className="text-[14px] text-textmut">Checking sign-in…</p> : <AccountPanel cards={historyEntries().length} />}</div>
      </SiteShell>
    );
  }

  if (view === 'board' && id) return <Board id={id} />;
  if (view === 'join' && code) return <Join code={code} />;
  return <LeagueList />;
}

/* ------------------------------- Display name ------------------------------ */

function useDisplayName() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void lib()
      .then((m) => m.getDisplayName())
      .then((n) => setName(n))
      .catch(() => setName(null));
  }, []);
  return [name, setName] as const;
}

function NameForm({ initial, onSaved }: { initial: string; onSaved: (n: string) => void }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const n = v.trim();
    if (n.length < 1 || n.length > 24) return setErr('Use 1 to 24 characters.');
    setBusy(true);
    const { error } = await (await lib()).setDisplayName(n);
    setBusy(false);
    if (error) setErr(error);
    else onSaved(n);
  };
  return (
    <form onSubmit={save} className={panel}>
      <label htmlFor="dn" className="font-display block text-[22px] font-semibold leading-none text-text">
        Your name on the board
      </label>
      <p className="mt-2 text-[14px] text-text2">Only people in your leagues see it. A first name or a nickname is fine.</p>
      <input id="dn" value={v} onChange={(e) => setV(e.target.value)} maxLength={24} autoComplete="nickname" className={fieldCls + ' mt-4'} placeholder="e.g. Sam" />
      {err && <p className="mt-2 text-[14px] text-signal">{err}</p>}
      <button disabled={busy} className={primaryCls + ' mt-4 h-[52px]'}>
        Save
      </button>
    </form>
  );
}

/* ---------------------------------- List ----------------------------------- */

function LeagueList() {
  const [name, setName] = useDisplayName();
  const [leagues, setLeagues] = useState<League[] | null>(null);
  const [newName, setNewName] = useState('');
  const [kind, setKind] = useState<LeagueKind>('friends');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    trackEvent('leagues_viewed', {});
    void lib().then(async (m) => {
      await m.postLatestCard().catch(() => undefined);
      setLeagues(await m.myLeagues());
    });
  }, []);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (newName.trim().length < 2) return setErr('Give the league a name.');
    setBusy(true);
    const { league, error } = await (await lib()).createLeague(newName, kind);
    setBusy(false);
    if (error || !league) return setErr(error);
    navigate(`/leagues/${league.id}`);
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const c = normalizeCode(code);
    if (!CODE_RE.test(c)) return setErr('Codes are 6 letters and numbers.');
    navigate(`/join/${c}`);
  };

  return (
    <SiteShell tab="me">
      <section className="pt-8">
        <p className="eyebrow">Leagues</p>
        <h1 className="font-display mt-2 text-[37px] font-semibold leading-[0.98] text-text">Your leagues</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text2">
          Invite-only boards. Your newest card is posted to each league when you open it; retest to move up.
        </p>
      </section>

      <div className="mt-6 flex flex-col gap-4">
        {name === null && <NameForm initial="" onSaved={setName} />}

        {leagues === null ? (
          <p className="text-[14px] text-textmut">Loading…</p>
        ) : leagues.length > 0 ? (
          <ul className="border-t border-line">
            {leagues.map((l) => (
              <li key={l.id} className="border-b border-line">
                <Link to={`/leagues/${l.id}`} className="flex items-center gap-3 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="font-display block text-[21px] font-semibold leading-none text-text">{l.name}</span>
                    <span className="mt-1 block text-[13px] text-textmut">{KINDS.find((k) => k.value === l.kind)?.label} league</span>
                  </span>
                  <span className="text-[14px] font-semibold text-text2">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[15px] text-text2">No leagues yet. Start one and send the code to your group, or join with a code you were sent.</p>
        )}

        <form onSubmit={create} className={panel}>
          <h2 className="font-display text-[24px] font-semibold leading-none text-text">Start a league</h2>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} className={fieldCls + ' mt-4'} placeholder="e.g. 6am crew" aria-label="League name" />
          <div className="mt-3">
            <Segmented ariaLabel="League type" options={KINDS} value={kind} onChange={setKind} columns={4} compact />
          </div>
          <button disabled={busy || name === null} className={primaryCls + ' mt-4 h-[52px]'}>
            Create and get the invite code
          </button>
        </form>

        <form onSubmit={join} className={panel}>
          <h2 className="font-display text-[24px] font-semibold leading-none text-text">Join with a code</h2>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={8}
            autoCapitalize="characters"
            className={fieldCls + ' tnum mt-4 tracking-[0.2em]'}
            placeholder="ABC123"
            aria-label="Invite code"
          />
          <button className={secondaryCls + ' mt-4 h-[52px] w-full'}>Join</button>
        </form>
        {err && <p className="text-[14px] text-signal">{err}</p>}
      </div>
    </SiteShell>
  );
}

/* ---------------------------------- Join ----------------------------------- */

function JoinPreview({ code }: { code: string }) {
  const [p, setP] = useState<{ name: string; kind: LeagueKind; members: number } | null | undefined>(undefined);
  useEffect(() => {
    void lib()
      .then((m) => m.previewLeague(code))
      .then(setP)
      .catch(() => setP(null));
  }, [code]);
  if (p === undefined) return null;
  if (p === null) return <p className="mt-4 text-[15px] text-signal">No league with code {code}.</p>;
  return (
    <p className="mt-4 text-[17px] text-text">
      <span className="font-semibold">{p.name}</span>
      <span className="text-text2">
        {' '}
        · {KINDS.find((k) => k.value === p.kind)?.label} · {p.members} member{p.members === 1 ? '' : 's'}
      </span>
    </p>
  );
}

function Join({ code }: { code: string }) {
  const [name, setName] = useDisplayName();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setBusy(true);
    const { league, error } = await (await lib()).joinLeague(code);
    setBusy(false);
    if (error || !league) return setErr(error);
    navigate(`/leagues/${league.id}`, { replace: true });
  };
  return (
    <SiteShell tab="me">
      <section className="pt-10">
        <p className="eyebrow">You’re invited</p>
        <h1 className="font-display mt-3 text-[42px] font-semibold leading-[0.98] text-text">Join the league</h1>
        <JoinPreview code={code} />
        <p className="mt-4 text-[15px] leading-relaxed text-text2">
          Your newest card goes on the board{historyEntries().length === 0 ? ' once you have one' : ''}. Members see your name, type and scores, never your
          email.
        </p>
      </section>
      <div className="mt-6 flex flex-col gap-4">
        {name === null && <NameForm initial="" onSaved={setName} />}
        <button onClick={join} disabled={busy || !name} className={primaryCls + ' h-[56px]'}>
          Join
        </button>
        {err && <p className="text-[14px] text-signal">{err}</p>}
      </div>
    </SiteShell>
  );
}

/* ---------------------------------- Board ---------------------------------- */

function Board({ id }: { id: string }) {
  const [board, setBoard] = useState<LeagueBoard | null | undefined>(undefined);
  const [metric, setMetric] = useState<Metric>('score');
  const [copied, setCopied] = useState(false);
  const [manage, setManage] = useState(false);
  const unit: Unit = useMemo(() => {
    const q = historyEntries()[0]?.q;
    return q && new URLSearchParams(q).get('u') === 'lb' ? 'lb' : 'kg';
  }, []);

  const load = useCallback(async () => {
    const m = await lib();
    await m.postLatestCard().catch(() => undefined);
    setBoard(await m.loadBoard(id));
  }, [id]);

  useEffect(() => {
    void load().catch(() => setBoard(null));
  }, [load]);

  const rows = useMemo(() => (board ? standings(board.members, metric, unit) : []), [board, metric, unit]);

  if (board === undefined)
    return (
      <SiteShell tab="me">
        <p className="pt-12 text-[14px] text-textmut">Loading the board…</p>
      </SiteShell>
    );
  if (board === null)
    return (
      <SiteShell tab="me">
        <section className="pt-12">
          <h1 className="font-display text-[40px] font-semibold leading-none text-text">League not found</h1>
          <p className="mt-3 text-[16px] text-text2">You may have left it, or it was deleted.</p>
          <Link to="/leagues" className={secondaryCls + ' mt-6 h-[52px]'}>
            My leagues
          </Link>
        </section>
      </SiteShell>
    );

  const { league, me } = board;
  const isOwner = league.owner === me;
  const link = `${shareOrigin() || window.location.origin}/join/${league.code}`;

  const invite = async () => {
    trackEvent('league_invite_shared', {});
    const text = `Join ${league.name} on Caliber. Code ${league.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: league.name, text, url: link });
        return;
      }
    } catch {
      /* fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(`${text}: ${link}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* nothing */
    }
  };

  const leave = async () => {
    const m = await lib();
    if (isOwner) {
      if (!window.confirm(`Delete ${league.name} for everyone?`)) return;
      if (await m.deleteLeague(league.id)) navigate('/leagues', { replace: true });
    } else {
      if (!window.confirm(`Leave ${league.name}?`)) return;
      if (await m.leaveLeague(league.id)) navigate('/leagues', { replace: true });
    }
  };

  const kick = async (uid: string, name: string) => {
    if (!window.confirm(`Remove ${name} from the league?`)) return;
    if (await (await lib()).removeMember(league.id, uid)) void load();
  };

  return (
    <SiteShell tab="me">
      <section className="pt-8">
        <p className="eyebrow">
          {KINDS.find((k) => k.value === league.kind)?.label} league · {board.members.length} member{board.members.length === 1 ? '' : 's'}
        </p>
        <h1 className="font-display mt-2 text-[37px] font-semibold leading-[0.98] text-text">{league.name}</h1>
      </section>

      <div className="[scrollbar-width:none] -mx-5 mt-5 flex gap-2 overflow-x-auto px-5" role="tablist" aria-label="Board">
        {METRICS.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={metric === m.id}
            onClick={() => setMetric(m.id)}
            className={
              'h-9 shrink-0 rounded-full border px-4 text-[14px] font-semibold transition-colors ' +
              (metric === m.id ? 'border-accent bg-accent text-ink' : 'border-line text-text2 hover:border-textmut')
            }
          >
            {m.label}
          </button>
        ))}
      </div>

      <ol className="mt-4 border-t border-line">
        {rows.map((s) => {
          const a = s.type ? ARCHETYPES[s.type] : null;
          const mine = s.user_id === me;
          return (
            <li key={s.user_id} className={'flex items-center gap-3 border-b border-line px-2 py-3.5 ' + (mine ? 'bg-surface' : '')}>
              <span className={'tnum w-7 text-center font-display text-[20px] font-semibold ' + (s.rank === 1 ? 'text-gold' : 'text-textmut')}>
                {s.rank || '–'}
              </span>
              {a ? <TypeMark signature={a.signature} color={a.light} size={20} /> : <span className="h-[20px] w-[20px] rounded bg-line" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold text-text">
                  {s.name}
                  {mine && <span className="ml-1.5 text-[12px] text-textmut">you</span>}
                </span>
                <span className="block truncate text-[13px] text-textmut">
                  {s.detail}
                  {a ? ` · ${a.name}` : ''}
                </span>
              </span>
              <span className="tnum text-right">
                <span className="font-display block text-[20px] font-semibold leading-none text-text">
                  {s.display}
                </span>
                {metric === 'score' && s.score !== null && <DivisionBadge score={s.score} className="mt-1 text-[11px]" />}
              </span>
              {isOwner && manage && !mine && (
                <button onClick={() => kick(s.user_id, s.name)} className="ml-1 text-[12px] text-textmut hover:text-text" aria-label={`Remove ${s.name}`}>
                  Remove
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[12px] leading-snug text-textmut">
        Everyone is ranked against gym-goers for their age and bodyweight, recomputed from their lifts. Lift boards rank by percentile, not raw kilos.
        Most improved counts from the card each person joined with.
      </p>

      <section className={panel + ' mt-6'}>
        <p className="eyebrow">Invite code</p>
        <p className="tnum font-display mt-2 text-[40px] font-semibold leading-none tracking-[0.12em] text-text">{league.code}</p>
        <button onClick={invite} className={primaryCls + ' mt-4 h-[52px]'}>
          {copied ? 'Link copied' : 'Invite people'}
        </button>
      </section>

      <div className="mt-6 flex items-center justify-between">
        <span className="flex items-center gap-4">
          <Link to="/leagues" className="text-[14px] font-semibold text-text2 hover:text-text">
            All my leagues
          </Link>
          {isOwner && board.members.length > 1 && (
            <button onClick={() => setManage((v) => !v)} className="text-[14px] font-semibold text-text2 hover:text-text">
              {manage ? 'Done' : 'Manage members'}
            </button>
          )}
        </span>
        <button onClick={leave} className="text-[13px] text-textmut underline-offset-4 hover:text-text hover:underline">
          {isOwner ? 'Delete league' : 'Leave league'}
        </button>
      </div>
    </SiteShell>
  );
}
