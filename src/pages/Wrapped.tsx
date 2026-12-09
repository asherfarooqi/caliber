import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SiteShell } from '../components/SiteShell';
import { FitWidth } from '../components/FitWidth';
import { Link } from '../components/Link';
import { ThenNowCard } from '../components/ThenNowCard';
import { WrappedStory, type Outro } from '../components/WrappedStory';
import { StoryFrame } from '../components/StoryCard';
import { CARD_WIDTH } from '../components/CardFace';
import { TypeMark } from '../components/brand';
import { primaryCls, secondaryCls } from '../components/ui';
import { ARCHETYPES } from '../data/archetypes';
import { LIFT_BY_ID, type LiftId } from '../data/standards';
import { shareOrigin } from '../config';
import { trackEvent } from '../lib/analytics';
import { canShareFiles, download, nodeToBlob } from '../lib/image';
import { historyResults } from '../lib/history-results';
import { hasHistory } from '../lib/history';
import { buildResult, topLabel, type IronRankResult } from '../lib/result';
import { decodeResult, encodeResult, isOwn, newShareId, tagShareUrl } from '../lib/share';
import { navigate } from '../lib/router';
import { goToQuiz } from '../lib/nav';
import { saveLastWrapped } from '../lib/season';
import { fromKg, toKg } from '../lib/units';
import { BW_MAX_KG, BW_MIN_KG, MAX_REPS, liftWeightInRange, parseNum, persist, stateFromInput } from '../state/quizReducer';
import {
  buildThen,
  compareThenNow,
  decodeWrapped,
  headline,
  season,
  seasonYear,
  shareText,
  thenCandidates,
  wrappedPath,
  wrappedUrl,
  type Season,
  type ThenNow,
} from '../lib/wrapped';

const dateFmt = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/** Typed-in January numbers carried from the view back to the form ("Change"). */
const DRAFT_KEY = 'caliber_then_draft';

function wrappedEventProps(tn: ThenNow, s: Season) {
  return {
    season: s.month ? `month-${s.month}` : s.year ?? 'none',
    score_delta: tn.scoreDelta,
    type_changed: tn.typeChanged,
    then_type: tn.thenType ? ARCHETYPES[tn.thenType].name : 'none',
    now_type: tn.nowType ? ARCHETYPES[tn.nowType].name : 'none',
    new_clubs: tn.newClubs.length,
  };
}

/**
 * /wrapped: Caliber Wrapped (December and January) or Then vs Now (any other
 * month). With both sides in the URL it plays the story and shows the card;
 * without them it's the form that builds one from your saved card.
 */
export function Wrapped({ onStart }: { onStart: () => void }) {
  const data = useMemo(() => decodeWrapped(new URLSearchParams(window.location.search)), []);
  return data ? <WrappedView {...data} onStart={onStart} /> : <WrappedBuilder onStart={onStart} />;
}

/* ----------------------------------- View ----------------------------------- */

type Kind = 'card' | 'story';

function WrappedView({
  now,
  then,
  year,
  month,
  onStart,
}: {
  now: IronRankResult;
  then: IronRankResult;
  year: number | null;
  month: string | null;
  onStart: () => void;
}) {
  const s = useMemo(() => season(year, month), [year, month]);
  const tn = useMemo(() => compareThenNow(then, now), [then, now]);
  const own = useMemo(() => isOwn(now.input), [now]);
  const cardRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const cache = useRef<Partial<Record<Kind, Promise<Blob>>>>({});
  const [busy, setBusy] = useState<Kind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nativeFiles] = useState(canShareFiles);
  const toastTimer = useRef<number | undefined>(undefined);
  const props = useMemo(() => wrappedEventProps(tn, s), [tn, s]);

  const flash = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    trackEvent('wrapped_viewed', { ...props, own, source: own ? 'own' : 'shared_link' });
    if (own) saveLastWrapped(window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const render = useCallback((kind: Kind): Promise<Blob> => {
    const hit = cache.current[kind];
    if (hit) return hit;
    const p = Promise.resolve().then(() => {
      const node = kind === 'card' ? cardRef.current : storyRef.current;
      if (!node) throw new Error('no node');
      return nodeToBlob(node, kind === 'card' ? 3 : 1);
    });
    p.catch(() => {
      delete cache.current[kind];
    });
    cache.current[kind] = p;
    return p;
  }, []);

  // Pre-render both images so a tap goes straight to the share sheet (iOS only
  // allows navigator.share() right after a tap).
  useEffect(() => {
    if (!own) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      render('story')
        .catch(() => {})
        .then(() => {
          if (!cancelled) render('card').catch(() => {});
        });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [own, render]);

  const exportImage = useCallback(
    async (kind: Kind) => {
      trackEvent('wrapped_shared', { ...props, via: kind, method: nativeFiles ? 'native' : 'download' });
      setBusy(kind);
      const name = kind === 'story' ? 'caliber-wrapped-story.png' : 'caliber-wrapped.png';
      try {
        const blob = await render(kind);
        if (nativeFiles) {
          try {
            await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
            trackEvent('share_completed', { ...props, via: `wrapped_${kind}`, method: 'native' });
            return;
          } catch (e) {
            if ((e as DOMException)?.name === 'AbortError') return;
          }
        }
        download(blob, name);
        trackEvent('share_completed', { ...props, via: `wrapped_${kind}`, method: 'download' });
        flash(kind === 'story' ? 'Story saved. Post it from your photos.' : 'Image saved');
      } catch {
        trackEvent('export_failed', { kind: `wrapped_${kind}` });
        flash('Export failed. Screenshot the card instead.');
      } finally {
        setBusy(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props, nativeFiles, render],
  );

  const shareLink = async () => {
    const canNative = typeof navigator !== 'undefined' && !!navigator.share;
    const sid = newShareId();
    const url = tagShareUrl(wrappedUrl(now, then, year, shareOrigin() || window.location.origin, month), 'wrapped', sid);
    const text = shareText(tn, s);
    trackEvent('wrapped_shared', { ...props, via: 'link', method: canNative ? 'native' : 'clipboard', share_id: sid });
    if (canNative) {
      try {
        await navigator.share({ title: 'Caliber', text, url });
        trackEvent('share_completed', { ...props, via: 'wrapped_link', method: 'native', share_id: sid });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      trackEvent('share_completed', { ...props, via: 'wrapped_link', method: 'clipboard', share_id: sid });
      flash('Link copied. Paste it in your group chat.');
    } catch {
      flash('Couldn’t copy. Long-press the address bar to share.');
    }
  };

  const makeMine = useCallback(() => {
    trackEvent('wrapped_cta_clicked', { from: 'viewer', has_history: hasHistory() });
    if (hasHistory()) navigate('/wrapped');
    else onStart();
  }, [onStart]);

  const outro: Outro = useMemo(
    () => (own ? { label: `Share my ${s.noun}`, onClick: () => void exportImage('story') } : { label: `Make my own ${s.month ? 'card' : s.noun}`, onClick: makeMine }),
    [own, s, exportImage, makeMine],
  );

  const completed = useRef(false);
  const onSlide = useCallback(
    (i: number, id: string, total: number) => {
      if (i === total - 1 && !completed.current) {
        completed.current = true;
        trackEvent('wrapped_story_completed', { ...props, own, slides: total });
      }
      void id;
    },
    [props, own],
  );

  const editThen = () => {
    try {
      sessionStorage.setItem(DRAFT_KEY, encodeResult(then));
    } catch {
      /* the form just starts empty */
    }
    trackEvent('wrapped_edit_clicked', props);
    navigate('/wrapped');
  };

  return (
    <SiteShell tab={null} wide>
      {/* The headline would spoil the story, so it's only for screen readers here. */}
      <h1 className="sr-only">{headline(tn, s)}</h1>
      <div className="grid grid-cols-1 gap-12 pt-5 lg:grid-cols-[420px_420px] lg:items-start lg:justify-center lg:gap-20 lg:pt-10">
        <section aria-label="Story">
          <p className="eyebrow mb-3" style={{ color: 'var(--color-gold)' }}>
            {own ? `Caliber ${s.title}` : `Someone's ${s.title}`}
          </p>
          <WrappedStory tn={tn} season={s} outro={outro} onSlide={onSlide} />
        </section>

        <section id="wrapped-card" aria-labelledby="card-h" className="lg:pt-8">
          <h2 id="card-h" className="eyebrow">
            The card
          </h2>
          <div className="mt-3">
            <FitWidth width={CARD_WIDTH}>
              <ThenNowCard ref={cardRef} tn={tn} season={s} />
            </FitWidth>
          </div>
          {own ? (
            <div className="mt-5">
              <button onClick={shareLink} className={primaryCls} style={{ minHeight: 56 }}>
                Share my {s.noun}
              </button>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button onClick={() => exportImage('card')} disabled={busy !== null} className={secondaryCls + ' h-12'}>
                  {busy === 'card' ? 'Rendering…' : nativeFiles ? 'Share image' : 'Save image'}
                </button>
                <button onClick={() => exportImage('story')} disabled={busy !== null} className={secondaryCls + ' h-12'}>
                  {busy === 'story' ? 'Rendering…' : nativeFiles ? 'Share to Story' : 'Story 9:16'}
                </button>
              </div>
              <div className="h-5 pt-1.5 text-center" aria-live="polite">
                {toast && <span className="text-[13px] font-semibold text-text">{toast}</span>}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
                <button onClick={editThen} className="text-[15px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline">
                  Change {s.thenLabel === 'January' ? 'January' : 'starting'} numbers
                </button>
                <Link to="/me" className="text-[15px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline">
                  My card
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <button onClick={makeMine} className={primaryCls} style={{ minHeight: 56 }}>
                Make my own {s.month ? 'card' : s.noun}
              </button>
              <p className="mt-2 text-center text-[13px] text-textmut">Free. No signup. Two sets of numbers.</p>
            </div>
          )}
        </section>
      </div>

      {/* Off-screen 1080×1920 node used only for the Story export. */}
      {own && (
        <div aria-hidden style={{ position: 'fixed', left: -99999, top: 0, pointerEvents: 'none' }}>
          <StoryFrame ref={storyRef} measureKey={tn} kicker={s.title} closer={s.thenQuestion}>
            <ThenNowCard tn={tn} season={s} bare />
          </StoryFrame>
        </div>
      )}
    </SiteShell>
  );
}

/* ---------------------------------- Builder --------------------------------- */

interface Row {
  id: LiftId;
  weight: string;
  reps: number;
}

const fmtNum = (n: number) => String(Math.round(n * 10) / 10);

/** A sample before-and-after for the empty state: the product, not a promise. */
function sampleThenNow(): ThenNow {
  const base = { sex: 'male' as const, age: 26, bodyweightKg: 80, population: 'gym' as const, unit: 'lb' as const };
  const then = buildResult({ ...base, entries: [
    { id: 'bench_press', weightKg: 61, reps: 5 },
    { id: 'back_squat', weightKg: 84, reps: 5 },
    { id: 'deadlift', weightKg: 102, reps: 5 },
  ] });
  const now = buildResult({ ...base, bodyweightKg: 82, entries: [
    { id: 'bench_press', weightKg: 84, reps: 5 },
    { id: 'back_squat', weightKg: 125, reps: 5 },
    { id: 'deadlift', weightKg: 152, reps: 5 },
  ] });
  return compareThenNow(then, now);
}

function WrappedBuilder({ onStart }: { onStart: () => void }) {
  const year = seasonYear();
  const s = season(year);
  const list = useMemo(() => historyResults(), []);
  const latest = list[0];
  const candidates = useMemo(() => thenCandidates(list), [list]);
  const now = latest?.result;
  const unit = now?.input.unit ?? 'lb';

  // Typed-in numbers: a draft from "Change", else empty fields with today's reps.
  const draft = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      return raw ? decodeResult(new URLSearchParams(raw)) : null;
    } catch {
      return null;
    }
  }, []);
  const [rows, setRows] = useState<Row[]>(() =>
    (now?.input.entries ?? []).map((e) => {
      const d = draft?.input.entries.find((x) => x.id === e.id);
      return { id: e.id, weight: d ? fmtNum(fromKg(d.weightKg, unit)) : '', reps: d ? d.reps : e.reps };
    }),
  );
  const [bw, setBw] = useState(() => fmtNum(fromKg((draft ?? now)?.input.bodyweightKg ?? 0, unit)));
  const [pick, setPick] = useState<number | 'manual'>(() => (draft || candidates.length === 0 ? 'manual' : 0));
  const [tried, setTried] = useState(false);

  useEffect(() => {
    trackEvent('wrapped_builder_viewed', { has_card: !!now, candidates: candidates.length, season: year ?? 'none' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sample = useMemo(() => (now ? null : sampleThenNow()), [now]);

  if (!now || !latest) {
    return (
      <SiteShell tab={null}>
        <section className="grid grid-cols-1 gap-10 pt-8 md:pt-14 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-16">
          <div>
            <p className="eyebrow" style={{ color: 'var(--color-gold)' }}>
              Caliber {s.title}
            </p>
            <h1 className="font-display mt-3 font-semibold text-text" style={{ fontSize: 'clamp(2.8rem, 11vw, 4.75rem)', lineHeight: 0.98, letterSpacing: '-0.045em' }}>
              {s.year ? 'Your year under the bar.' : 'How far you’ve come.'}
            </h1>
            <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-text2">
              {s.year ? 'Where you were in January' : 'Where you started'} against where you are now: your type, your score and every lift.
              No logging, no account.
            </p>
            <ol className="mt-6 flex flex-col gap-2 text-[15px] text-text2">
              <li>
                <span className="font-display mr-2 font-semibold" style={{ color: 'var(--color-gold)' }}>1</span>Get today’s card. Two quick screens.
              </li>
              <li>
                <span className="font-display mr-2 font-semibold" style={{ color: 'var(--color-gold)' }}>2</span>Add your {s.year ? 'January' : 'starting'} numbers.
              </li>
            </ol>
            <button
              onClick={() => {
                trackEvent('wrapped_start_clicked', { season: year ?? 'none' });
                onStart();
              }}
              className="btn-gold mt-7 inline-flex h-[58px] w-full items-center justify-center rounded-full px-10 text-[17px] font-semibold sm:w-auto"
            >
              Start with today’s numbers
            </button>
          </div>
          {sample && (
            <div>
              <p className="eyebrow mb-3">Example</p>
              <FitWidth width={CARD_WIDTH}>
                <ThenNowCard tn={sample} season={s} />
              </FitWidth>
            </div>
          )}
        </section>
      </SiteShell>
    );
  }

  const nowArch = now.archetype ? ARCHETYPES[now.archetype.id] : null;
  const bwNum = parseNum(bw);
  const bwKg = toKg(bwNum, unit);
  const bwOk = Number.isFinite(bwNum) && bwKg >= BW_MIN_KG && bwKg <= BW_MAX_KG;
  const filled = rows.filter((r) => liftWeightInRange(r.id, r.weight, unit));
  const bad = rows.filter((r) => r.weight.trim() !== '' && !liftWeightInRange(r.id, r.weight, unit));
  const thenManual =
    pick === 'manual' && bwOk && bad.length === 0
      ? buildThen(now, bwKg, filled.map((r) => ({ id: r.id, weightKg: toKg(parseNum(r.weight), unit), reps: r.reps })))
      : null;
  const thenResult = pick === 'manual' ? thenManual : candidates[pick]?.result ?? null;

  const problem =
    pick !== 'manual'
      ? null
      : !bwOk
        ? `Enter your bodyweight in ${unit}.`
        : bad.length
          ? `Check your ${LIFT_BY_ID[bad[0].id].name.toLowerCase()} number.`
          : !thenManual
            ? 'Enter at least one ranked lift.'
            : null;

  const submit = () => {
    setTried(true);
    if (!thenResult) return;
    trackEvent('wrapped_built', {
      then_source: pick === 'manual' ? 'manual' : 'history',
      lifts: pick === 'manual' ? filled.length : thenResult.input.entries.length,
      season: year ?? 'none',
    });
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* fine */
    }
    navigate(wrappedPath(now, thenResult, year));
  };

  const retest = () => {
    trackEvent('retest_clicked', { from: 'wrapped', previous_strength_score: now.composite.strengthScore });
    persist(stateFromInput(now.input));
    goToQuiz(1);
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <SiteShell tab={null}>
      <section className="pt-8 md:pt-12">
        <p className="eyebrow" style={{ color: 'var(--color-gold)' }}>
          Caliber {s.title}
        </p>
        <h1 className="font-display mt-2 text-[40px] font-semibold leading-[0.98] text-text md:text-[52px]">{s.thenQuestion}</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-text2">
          Your card from today is the “now”. Add the {s.year ? 'January' : 'starting'} side and see what changed.
        </p>
      </section>

      {/* Now */}
      <section className="mt-7" aria-labelledby="now-h">
        <h2 id="now-h" className="eyebrow">
          Now
        </h2>
        <div className="mt-2 flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          {nowArch ? <TypeMark signature={nowArch.signature} color={nowArch.light} size={26} /> : <span className="h-[26px] w-[26px] rounded bg-line" />}
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-text">{nowArch ? nowArch.name : 'No type yet'}</span>
            <span className="tnum block text-[13px] text-textmut">
              {dateFmt(latest.t)} · {topLabel(now.composite.overallPct)} · Score {now.composite.strengthScore}
            </span>
          </span>
          <button onClick={retest} className="shrink-0 text-[13px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline">
            Retest
          </button>
        </div>
      </section>

      {/* Then */}
      <section className="mt-7" aria-labelledby="then-h">
        <h2 id="then-h" className="eyebrow">
          {s.thenLabel}
        </h2>
        <div role="radiogroup" aria-label={`Your ${s.thenLabel.toLowerCase()} numbers`} className="mt-2 flex flex-col gap-2">
          {candidates.slice(0, 3).map((c, i) => {
            const a = c.result.archetype ? ARCHETYPES[c.result.archetype.id] : null;
            const on = pick === i;
            return (
              <button
                key={c.q + c.t}
                role="radio"
                aria-checked={on}
                onClick={() => setPick(i)}
                className={
                  'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors ' +
                  (on ? 'border-text bg-raised' : 'border-line bg-surface hover:border-textmut')
                }
              >
                {a ? <TypeMark signature={a.signature} color={a.light} size={24} /> : <span className="h-6 w-6 rounded bg-line" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-text">My card from {dateFmt(c.t)}</span>
                  <span className="tnum block text-[13px] text-textmut">
                    {a ? a.name : 'No type yet'} · Score {c.result.composite.strengthScore}
                  </span>
                </span>
                <span aria-hidden className={'h-5 w-5 shrink-0 rounded-full border-2 ' + (on ? 'border-text bg-text' : 'border-line')} />
              </button>
            );
          })}
          {candidates.length > 0 && (
            <button
              role="radio"
              aria-checked={pick === 'manual'}
              onClick={() => setPick('manual')}
              className={
                'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors ' +
                (pick === 'manual' ? 'border-text bg-raised' : 'border-line bg-surface hover:border-textmut')
              }
            >
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-text">Type in my {s.year ? 'January' : 'starting'} numbers</span>
              <span aria-hidden className={'h-5 w-5 shrink-0 rounded-full border-2 ' + (pick === 'manual' ? 'border-text bg-text' : 'border-line')} />
            </button>
          )}
        </div>

        {pick === 'manual' && (
          <div className="mt-3 flex flex-col gap-2">
            <p className="text-[14px] leading-relaxed text-textmut">
              Same lifts as today, your best set {s.year ? 'back in January' : 'back then'}. Leave a lift empty if you didn’t do it.
            </p>
            <label className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
              <span className="min-w-0 flex-1 text-[15px] font-semibold text-text">Bodyweight</span>
              <span className="flex w-[132px] items-center rounded-xl border border-line bg-raised px-3 focus-within:border-text">
                <input
                  type="number"
                  inputMode="decimal"
                  aria-label={`Bodyweight ${s.year ? 'in January' : 'back then'}, ${unit}`}
                  value={bw}
                  onChange={(e) => setBw(e.target.value)}
                  onWheel={(e) => (e.target as HTMLInputElement).blur()}
                  className="font-display w-full bg-transparent py-2 text-[22px] font-semibold leading-none text-text outline-none"
                />
                <span className="ml-1 text-[13px] font-semibold uppercase text-textmut">{unit}</span>
              </span>
            </label>
            {rows.map((r, i) => {
              const meta = LIFT_BY_ID[r.id];
              const today = now.input.entries.find((e) => e.id === r.id)!;
              const wrong = tried && r.weight.trim() !== '' && !liftWeightInRange(r.id, r.weight, unit);
              return (
                <div key={r.id} className="rounded-2xl border border-line bg-surface p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-[15px] font-semibold text-text">{meta.name}</span>
                    <span className="tnum shrink-0 text-[12px] text-textmut">
                      Today {fmtNum(fromKg(today.weightKg, unit))} × {today.reps}
                    </span>
                  </div>
                  <div className="mt-2 flex items-stretch gap-2">
                    <span className={'flex flex-1 items-center rounded-xl border bg-raised px-3 focus-within:border-text ' + (wrong ? 'border-signal' : 'border-line')}>
                      <input
                        type="number"
                        inputMode="decimal"
                        aria-label={`${meta.name} weight ${s.year ? 'in January' : 'back then'}, ${unit}`}
                        placeholder="Skip"
                        value={r.weight}
                        onChange={(e) => setRow(i, { weight: e.target.value })}
                        onWheel={(e) => (e.target as HTMLInputElement).blur()}
                        className="font-display w-full bg-transparent py-2 text-[22px] font-semibold leading-none text-text outline-none placeholder:text-[15px] placeholder:font-medium placeholder:text-textmut/60"
                      />
                      <span className="ml-1 text-[13px] font-semibold uppercase text-textmut">{unit}</span>
                    </span>
                    <span className="flex shrink-0 items-center rounded-xl border border-line bg-raised">
                      <button
                        aria-label={`Fewer ${meta.name} reps`}
                        onClick={() => setRow(i, { reps: Math.max(1, r.reps - 1) })}
                        disabled={r.reps <= 1}
                        className="flex h-full w-10 items-center justify-center text-lg font-bold text-text2 disabled:text-textmut/40"
                      >
                        −
                      </button>
                      <span className="flex w-10 flex-col items-center" aria-live="polite">
                        <span className="font-display text-[19px] font-semibold leading-none text-text">{r.reps}</span>
                        <span className="text-[10px] font-semibold uppercase text-textmut">reps</span>
                      </span>
                      <button
                        aria-label={`More ${meta.name} reps`}
                        onClick={() => setRow(i, { reps: Math.min(MAX_REPS, r.reps + 1) })}
                        disabled={r.reps >= MAX_REPS}
                        className="flex h-full w-10 items-center justify-center text-lg font-bold text-text2 disabled:text-textmut/40"
                      >
                        +
                      </button>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="mt-6">
        <button onClick={submit} className={primaryCls} style={{ minHeight: 56 }}>
          See my {s.year ? 'Wrapped' : 'before and after'}
        </button>
        <p role={tried && problem ? 'alert' : undefined} className={'mt-2 min-h-5 text-center text-[13px] ' + (tried && problem ? 'text-signal' : 'text-textmut')}>
          {tried && problem ? problem : 'No account needed. Both sets of numbers live in your link.'}
        </p>
      </div>
    </SiteShell>
  );
}
