import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SiteShell } from '../components/SiteShell';
import { Link } from '../components/Link';
import { BigNumberInput, FieldLabel, Segmented, type SegOption } from '../components/ui';
import { LIFT_BY_ID, POP_LABEL, TIERS, TIER_COLOR, type LiftId, type Population, type Sex } from '../data/standards';
import { ageCoeff, effectiveThresholds, oneRM, scoreLift } from '../lib/scoring';
import { strongerPct, topLabel } from '../lib/result';
import { fromKg, kgToLb, lbToKg, toKg, type Unit } from '../lib/units';
import { plateLoad } from '../lib/clubs';
import { STANDARDS_TOOLS, type StandardsTool } from '../lib/router';
import { trackEvent } from '../lib/analytics';
import { goToQuiz } from '../lib/nav';
import {
  AGE_MAX,
  AGE_MIN,
  MAX_REPS,
  initialState,
  isStepValid,
  loadPersisted,
  parseNum,
  persist,
  type QuizState,
} from '../state/quizReducer';

const TOOL_LIFT: Record<Exclude<StandardsTool, '1000-lb-club'>, LiftId> = {
  bench: 'bench_press',
  squat: 'back_squat',
  deadlift: 'deadlift',
  'overhead-press': 'overhead_press',
};
const TOOL_LABEL: Record<StandardsTool, string> = {
  bench: 'Bench',
  squat: 'Squat',
  deadlift: 'Deadlift',
  'overhead-press': 'Overhead press',
  '1000-lb-club': '1,000 lb club',
};
const NOUN: Record<LiftId, string> = {
  bench_press: 'bench',
  back_squat: 'squat',
  deadlift: 'deadlift',
  overhead_press: 'overhead press',
};

const SEX: SegOption<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const UNITS: SegOption<Unit>[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];
const POPS: SegOption<Population>[] = [
  { value: 'general', label: 'Everyone' },
  { value: 'gym', label: 'Lifters' },
  { value: 'serious', label: 'Serious' },
];

/* ---------------------------- Saved check inputs ----------------------------- */

interface SetDraft {
  w: string;
  r: number;
}
interface CheckState {
  sex: Sex | null;
  unit: Unit;
  bw: string;
  age: string;
  pop: Population;
  sets: Partial<Record<LiftId, SetDraft>>;
}
const KEY = 'caliber_check_v1';
const EMPTY: CheckState = { sex: null, unit: 'kg', bw: '', age: '', pop: 'gym', sets: {} };

function loadCheck(): CheckState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    /* fall through */
  }
  // First visit: borrow what the quiz already knows.
  const q = loadPersisted();
  if (q) return { ...EMPTY, sex: q.sex, unit: q.unit, bw: q.bodyweight, age: q.age };
  return EMPTY;
}

function useCheckState() {
  const [s, setS] = useState<CheckState>(loadCheck);
  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* fine */
    }
  }, [s]);
  return [s, setS] as const;
}

const num = (raw: string) => {
  const n = parseNum(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const fmtW = (v: number, unit: Unit) => `${(unit === 'lb' ? Math.round(v) : Math.round(v * 2) / 2).toLocaleString('en-US')} ${unit}`;

/* ---------------------------------- Page ------------------------------------- */

export function Standards({ tool }: { tool: StandardsTool }) {
  const [s, setS] = useCheckState();

  useEffect(() => {
    trackEvent('standards_viewed', { tool });
  }, [tool]);

  const setUnit = (unit: Unit) =>
    setS((p) => {
      if (unit === p.unit) return p;
      const conv = (raw: string) => {
        const n = num(raw);
        return n === null ? raw : String(Math.round(fromKg(toKg(n, p.unit), unit) * 10) / 10);
      };
      const sets = Object.fromEntries(Object.entries(p.sets).map(([k, d]) => [k, { ...d!, w: conv(d!.w) }]));
      return { ...p, unit, bw: conv(p.bw), sets };
    });

  return (
    <SiteShell tab="standards" wide>
      <div className="pt-8 md:pt-12">
        <p className="eyebrow">Strength standards</p>
        <nav aria-label="Checks" className="-mx-5 mt-4 overflow-x-auto px-5 md:mx-0 md:px-0">
          <ul className="flex gap-2">
            {STANDARDS_TOOLS.map((t) => (
              <li key={t}>
                <Link
                  to={`/standards/${t}`}
                  aria-current={t === tool ? 'page' : undefined}
                  className={
                    'inline-flex h-10 items-center whitespace-nowrap rounded-full border px-4 text-[14px] font-semibold transition-colors ' +
                    (t === tool ? 'border-accent bg-accent text-ink' : 'border-line text-text2 hover:border-textmut hover:text-text')
                  }
                >
                  {TOOL_LABEL[t]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {tool === '1000-lb-club' ? (
        <ClubTool s={s} setS={setS} setUnit={setUnit} />
      ) : (
        <LiftTool liftId={TOOL_LIFT[tool]} s={s} setS={setS} setUnit={setUnit} />
      )}
    </SiteShell>
  );
}

type Setter = (fn: (p: CheckState) => CheckState) => void;

/* ------------------------------- One lift check ------------------------------ */

function LiftTool({ liftId, s, setS, setUnit }: { liftId: LiftId; s: CheckState; setS: Setter; setUnit: (u: Unit) => void }) {
  const lift = LIFT_BY_ID[liftId];
  const noun = NOUN[liftId];
  const set = s.sets[liftId] ?? { w: '', r: 1 };
  const bw = num(s.bw);
  const w = num(set.w);
  const ageN = num(s.age);
  const ageOk = ageN !== null && ageN >= AGE_MIN && ageN <= AGE_MAX;
  const age = ageOk ? Math.round(ageN!) : 28; // 28 sits in the no-adjustment band
  const bwKg = bw !== null ? toKg(bw, s.unit) : null;
  const bwOk = bwKg !== null && bwKg >= 30 && bwKg <= 250;

  const res = useMemo(() => {
    if (!s.sex || !bwOk || w === null) return null;
    return scoreLift({ id: liftId, weightKg: toKg(w, s.unit), reps: set.r }, { sex: s.sex, age, bodyweightKg: bwKg!, population: s.pop });
  }, [s.sex, s.unit, s.pop, bwOk, bwKg, w, set.r, liftId, age]);

  useEffect(() => {
    if (!res) return;
    const t = window.setTimeout(() => trackEvent('standards_checked', { lift: lift.name, tier: res.tier, percentile: Math.round(res.percentile) }), 800);
    return () => window.clearTimeout(t);
  }, [res, lift.name]);

  const setSet = (d: Partial<SetDraft>) => setS((p) => ({ ...p, sets: { ...p.sets, [liftId]: { ...set, ...d } } }));
  const T = s.sex ? effectiveThresholds(s.sex, liftId, s.pop) : null;
  const coeff = ageCoeff(age);
  const who = s.sex === 'female' ? 'women' : s.sex === 'male' ? 'men' : 'lifters';

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-16">
      <section>
        <h1 className="font-display text-[40px] font-semibold leading-[0.98] text-text md:text-[58px]">
          How strong is your {noun}?
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-text2">
          Enter a recent hard set. We estimate your max and rank it against published standards for your sex,
          bodyweight and age.
        </p>

        <div className="mt-8 flex flex-col gap-5">
          <div>
            <FieldLabel>Sex</FieldLabel>
            <Segmented ariaLabel="Sex" options={SEX} value={s.sex} onChange={(sex) => setS((p) => ({ ...p, sex }))} />
          </div>
          <div className="grid grid-cols-[1fr_120px] items-end gap-3">
            <div>
              <FieldLabel>Bodyweight</FieldLabel>
              <BigNumberInput ariaLabel={`Bodyweight in ${s.unit}`} value={s.bw} showUnit={false} placeholder={s.unit === 'kg' ? '84' : '185'} onChange={(v) => setS((p) => ({ ...p, bw: v }))} />
            </div>
            <div className="[&_button]:min-h-[72px]">
              <Segmented ariaLabel="Units" options={UNITS} value={s.unit} compact onChange={setUnit} />
            </div>
          </div>
          <div className="grid grid-cols-[1fr_150px] items-end gap-3">
            <div>
              <FieldLabel>{lift.name} weight</FieldLabel>
              <BigNumberInput ariaLabel={`${lift.name} weight in ${s.unit}`} value={set.w} unit={s.unit} placeholder={s.unit === 'kg' ? '100' : '225'} onChange={(v) => setSet({ w: v })} />
            </div>
            <RepStepper reps={set.r} onChange={(r) => setSet({ r })} label={lift.name} />
          </div>
          <div>
            <FieldLabel>Age (optional)</FieldLabel>
            <BigNumberInput ariaLabel="Age in years" value={s.age} unit="yrs" inputMode="numeric" placeholder="28" onChange={(v) => setS((p) => ({ ...p, age: v }))} />
            <p className="mt-2 text-[13px] text-textmut">Teen and masters lifters get an age adjustment. Leave it blank for none.</p>
          </div>
        </div>
      </section>

      <section aria-live="polite" className="flex flex-col gap-8 lg:pt-4">
        {res ? (
          <div className="rounded-3xl border border-line bg-surface p-6 md:p-8">
            <p className="eyebrow">Your {noun}</p>
            <p className="font-display mt-2 text-[60px] leading-[0.92] font-semibold text-text">{topLabel(res.percentile)}</p>
            <p className="mt-3 text-[16px] text-text2">
              <span className="font-semibold" style={{ color: TIER_COLOR[res.tier] }}>
                {res.tier}
              </span>
              {'. '}Stronger than {strongerPct(res.percentile)}% of {s.sex === 'female' ? 'women' : 'men'} {s.pop === 'general' ? 'overall' : s.pop === 'gym' ? 'who lift' : 'who train seriously'}.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5">
              <Stat label="Estimated max" value={fmtW(fromKg(res.oneRMkg, s.unit), s.unit)} />
              <Stat label="× bodyweight" value={`${res.ratio.toFixed(2)}×`} />
            </div>
            <Gauge pct={res.percentile} />
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line p-6 text-[15px] leading-relaxed text-textmut md:p-8">
            Pick your sex and enter your bodyweight and a set to see your rank.
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-[27px] font-semibold leading-none text-text">
              {lift.name} standards
            </h2>
          </div>
          <p className="mt-2 text-[14px] text-textmut">
            {s.sex && bwOk
              ? `One-rep max to reach each level for ${who} at ${fmtW(bw!, s.unit)}${ageOk ? `, age ${age}` : ''}, against ${POP_LABEL[s.pop]}.`
              : s.sex
                ? `As a multiple of bodyweight for ${who}. Enter your bodyweight to see weights.`
                : 'Pick your sex to see the standards.'}
          </p>
          {T && (
            <table className="mt-4 w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line text-[12px] font-semibold uppercase tracking-[0.06em] text-textmut">
                  <th className="py-2 font-semibold">Level</th>
                  <th className="py-2 font-semibold">Top</th>
                  {bwOk && <th className="py-2 text-right font-semibold">Max</th>}
                  <th className="py-2 text-right font-semibold">× BW</th>
                </tr>
              </thead>
              <tbody className="tnum text-[16px]">
                {TIERS.slice(1).map((tier, i) => {
                  const ratio = T[i] * coeff;
                  const mine = res?.tier === tier;
                  return (
                    <tr key={tier} className={'border-b border-line ' + (mine ? 'bg-raised' : '')}>
                      <td className="py-3 pl-2 font-semibold" style={{ color: TIER_COLOR[tier] }}>
                        {tier}
                        {mine && <span className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-gold" style={{ border: '1px solid rgba(200,169,106,0.5)' }}>You</span>}
                      </td>
                      <td className="py-3 text-text2">{['80%', '50%', '20%', '5%', '1%'][i]}</td>
                      {bwOk && <td className="py-3 text-right font-semibold text-text">{fmtW(fromKg(ratio * bwKg!, s.unit), s.unit)}</td>}
                      <td className="py-3 pr-2 text-right text-text2">{ratio.toFixed(2)}×</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div className="mt-5">
            <FieldLabel>Compare against</FieldLabel>
            <Segmented ariaLabel="Compare against" options={POPS} value={s.pop} onChange={(pop) => setS((p) => ({ ...p, pop }))} />
          </div>
        </div>

        <TypeCta
          s={s}
          lifts={[liftId]}
          text={`That's one lift. Your lifter type takes your ${liftId === 'bench_press' || liftId === 'overhead_press' ? 'legs' : 'presses'} too.`}
          source={noun}
        />
      </section>
    </div>
  );
}

/* ------------------------------- 1,000 lb club ------------------------------- */

const CLUB_LIFTS: LiftId[] = ['back_squat', 'bench_press', 'deadlift'];

function ClubTool({ s, setS, setUnit }: { s: CheckState; setS: Setter; setUnit: (u: Unit) => void }) {
  const est = CLUB_LIFTS.map((id) => {
    const d = s.sets[id];
    const w = d ? num(d.w) : null;
    return w === null ? null : oneRM(toKg(w, s.unit), d!.r);
  });
  const all = est.every((x) => x !== null);
  const totalKg = est.reduce<number>((t, x) => t + (x ?? 0), 0);
  const totalLb = kgToLb(totalKg);
  const inClub = all && totalLb >= 1000;

  useEffect(() => {
    if (!all) return;
    const t = window.setTimeout(() => trackEvent('club_checked', { total_lb: Math.round(totalLb), in_club: inClub }), 800);
    return () => window.clearTimeout(t);
  }, [all, totalLb, inClub]);

  const setSet = (id: LiftId, d: Partial<SetDraft>) =>
    setS((p) => ({ ...p, sets: { ...p.sets, [id]: { ...(p.sets[id] ?? { w: '', r: 1 }), ...d } } }));

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-16">
      <section>
        <h1 className="font-display text-[40px] font-semibold leading-[0.98] text-text md:text-[58px]">
          Am I in the 1,000 lb club?
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-text2">
          Squat, bench and deadlift maxes that add up to 1,000 lb (453.6 kg). Enter a recent hard set for each and we
          estimate the max.
        </p>
        <div className="mt-8 flex flex-col gap-5">
          <div className="w-[160px]">
            <FieldLabel>Units</FieldLabel>
            <Segmented ariaLabel="Units" options={UNITS} value={s.unit} onChange={setUnit} />
          </div>
          {CLUB_LIFTS.map((id) => {
            const d = s.sets[id] ?? { w: '', r: 1 };
            return (
              <div key={id} className="grid grid-cols-[1fr_150px] items-end gap-3">
                <div>
                  <FieldLabel>{LIFT_BY_ID[id].name}</FieldLabel>
                  <BigNumberInput ariaLabel={`${LIFT_BY_ID[id].name} weight in ${s.unit}`} value={d.w} unit={s.unit} placeholder={s.unit === 'kg' ? '100' : '225'} onChange={(v) => setSet(id, { w: v })} />
                </div>
                <RepStepper reps={d.r} onChange={(r) => setSet(id, { r })} label={LIFT_BY_ID[id].name} />
              </div>
            );
          })}
        </div>
      </section>

      <section aria-live="polite" className="flex flex-col gap-8 lg:pt-4">
        <div
          className={'rounded-3xl p-6 md:p-8 ' + (inClub ? 'text-ink' : 'border border-line bg-surface')}
          style={inClub ? { background: 'linear-gradient(150deg, #e3cb95, #b38f52)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)' } : undefined}
        >
          <p className={'eyebrow ' + (inClub ? '!text-ink/70' : '')}>{inClub ? "You're in" : 'Estimated total'}</p>
          <p className="font-display mt-2 text-[69px] font-semibold leading-[0.98]">
            {all ? Math.round(totalLb).toLocaleString('en-US') : '–'}
            <span className="ml-2 text-[36px]">lb</span>
          </p>
          <p className={'mt-3 text-[16px] ' + (inClub ? 'text-ink/75' : 'text-text2')}>
            {!all
              ? 'Enter all three lifts to see your total.'
              : inClub
                ? `${Math.round(totalKg)} kg. Welcome to the club.`
                : `${Math.round(totalKg)} kg. ${Math.ceil(1000 - totalLb)} lb to go.`}
          </p>
          <div className={'relative mt-6 h-3 w-full overflow-hidden rounded-full ' + (inClub ? 'bg-ink/15' : 'bg-line')}>
            <div className={'h-full rounded-full ' + (inClub ? 'bg-ink' : 'bg-gold')} style={{ width: `${Math.min(100, (totalLb / 1000) * 100)}%`, transition: 'width 500ms ease' }} />
          </div>
          {all && (
            <ul className="mt-5 grid grid-cols-3 gap-3 text-[14px]">
              {CLUB_LIFTS.map((id, i) => (
                <li key={id}>
                  <span className={'block ' + (inClub ? 'text-ink/65' : 'text-textmut')}>{LIFT_BY_ID[id].short}</span>
                  <span className="tnum font-semibold">{Math.round(kgToLb(est[i]!))} lb</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-display text-[27px] font-semibold leading-none text-text">Plate math</h2>
          <p className="mt-2 text-[14px] text-textmut">
            "Plates" means big plates per side. A 45 lb plate on a 45 lb bar, or 20 kg on a 20 kg bar.
          </p>
          <table className="mt-4 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-[12px] font-semibold uppercase tracking-[0.06em] text-textmut">
                <th className="py-2 font-semibold">Plates</th>
                <th className="py-2 text-right font-semibold">lb</th>
                <th className="py-2 text-right font-semibold">kg</th>
              </tr>
            </thead>
            <tbody className="tnum text-[16px]">
              {[1, 2, 3, 4, 5].map((n) => (
                <tr key={n} className="border-b border-line">
                  <td className="py-3 font-semibold text-text">{n} plate{n > 1 ? 's' : ''}</td>
                  <td className="py-3 text-right text-text2">{plateLoad(n, 'lb')}</td>
                  <td className="py-3 text-right text-text2">{plateLoad(n, 'kg')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[13px] text-textmut">1,000 lb = {Math.round(lbToKg(1000) * 10) / 10} kg.</p>
        </div>

        <TypeCta s={s} lifts={CLUB_LIFTS} text="You've entered the big three. That's everything your lifter type needs." source="1000-lb-club" />
      </section>
    </div>
  );
}

/* --------------------------------- Pieces ------------------------------------ */

function TypeCta({ s, lifts, text, source }: { s: CheckState; lifts: LiftId[]; text: ReactNode; source: string }) {
  const go = () => {
    // Carry everything typed here into the quiz, then skip what's already answered.
    const base: QuizState = loadPersisted() ?? initialState;
    const order = [...new Set([...lifts, ...base.order])];
    const merged: QuizState = {
      ...base,
      sex: s.sex ?? base.sex,
      unit: s.unit,
      bodyweight: s.bw || base.bodyweight,
      age: s.age || base.age,
      population: s.pop,
      order,
      lifts: {
        ...Object.fromEntries(order.map((id) => [id, base.lifts[id] ?? { weight: '', reps: 5 }])),
        ...Object.fromEntries(
          lifts.filter((id) => s.sets[id]?.w).map((id) => [id, { weight: s.sets[id]!.w, reps: s.sets[id]!.r }]),
        ),
      },
    };
    const profileDone = isStepValid({ ...merged, step: 0 });
    persist({ ...merged, step: profileDone ? 1 : 0 });
    trackEvent('clicked_find_your_type', { path: window.location.pathname, cta_location: `standards_${source}` });
    goToQuiz(profileDone ? 1 : 0);
  };
  return (
    <div className="metal rounded-3xl">
      <div className="rounded-[23px] p-6 md:p-8" style={{ background: 'radial-gradient(90% 120% at 100% 0%, rgba(200,169,106,0.16), transparent 60%), linear-gradient(165deg, #151514, #0c0c0c)' }}>
        <p className="font-display text-[28px] font-semibold leading-[1]">Get your lifter type</p>
        <p className="mt-2 text-[15px] leading-relaxed text-text2">{text} What you typed here comes with you.</p>
        <button onClick={go} className="btn-gold mt-5 inline-flex h-[52px] items-center rounded-full px-7 text-[16px] font-semibold">
          Continue to my type
        </button>
      </div>
    </div>
  );
}

function RepStepper({ reps, onChange, label }: { reps: number; onChange: (r: number) => void; label: string }) {
  return (
    <div>
      <FieldLabel>Reps</FieldLabel>
      <div className="flex h-[70px] items-center rounded-2xl border border-line bg-raised">
        <button aria-label={`Fewer ${label} reps`} disabled={reps <= 1} onClick={() => onChange(Math.max(1, reps - 1))} className="h-full w-12 text-[22px] font-semibold text-text2 disabled:text-textmut/40">
          −
        </button>
        <span className="font-display flex-1 text-center text-[26px] font-semibold text-text" aria-live="polite">
          {reps}
        </span>
        <button aria-label={`More ${label} reps`} disabled={reps >= MAX_REPS} onClick={() => onChange(Math.min(MAX_REPS, reps + 1))} className="h-full w-12 text-[22px] font-semibold text-text2 disabled:text-textmut/40">
          +
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-textmut">{label}</p>
      <p className="font-display mt-1 text-[27px] font-semibold leading-none text-text">{value}</p>
    </div>
  );
}

/** Percentile on a 0–100 track with the tier boundaries marked. */
function Gauge({ pct }: { pct: number }) {
  // Tier boundaries, labelled by percentile: Novice 20th, Intermediate 50th, Advanced 80th, Elite 95th.
  const marks = [
    [20, '20th'],
    [50, '50th'],
    [80, '80th'],
    [95, '95th'],
  ] as const;
  return (
    <div className="mt-6">
      <div className="relative h-3 w-full rounded-full bg-line">
        <div className="h-full rounded-full bg-text" style={{ width: `${Math.max(1.5, pct)}%`, transition: 'width 500ms ease' }} />
        {marks.map(([m]) => (
          <span key={m} aria-hidden className="absolute top-0 h-full w-[2px] bg-surface" style={{ left: `${m}%` }} />
        ))}
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] font-semibold text-textmut">
        {marks.map(([m, l]) => (
          <span key={m} className="absolute -translate-x-1/2" style={{ left: `${m}%` }}>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
