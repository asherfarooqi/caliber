/** Onboarding state + actions (§2). Persisted across Back, refresh and edits. */
import type { LiftId, Population, Sex } from '../data/standards';
import { DEFAULT_LIFTS, LIFT_BY_ID, isScored } from '../data/standards';
import { fromKg, toKg, type Unit } from '../lib/units';

/**
 * Epley stays usable (if loose) to ~15 reps; past that a 1-rep-max estimate is
 * fiction and would produce fake scores, so the stepper hard-caps here (§4.1).
 * Shared-link decoding uses the same cap so a link always reproduces the card.
 */
export const MAX_REPS = 15;

/** Input bounds, in kg. Outside these the math is meaningless (or a typo). */
export const AGE_MIN = 13;
export const AGE_MAX = 80;
export const BW_MIN_KG = 30;
export const BW_MAX_KG = 250;
/** Heaviest load we accept for any single entry (leg press can legitimately be huge). */
export const LIFT_MAX_KG = 1000;

export interface LiftDraft {
  weight: string; // raw input in the current unit
  reps: number;
}

export interface QuizState {
  step: number; // 0 = you, 1 = lifts
  sex: Sex | null;
  unit: Unit;
  age: string;
  bodyweight: string;
  population: Population;
  order: LiftId[];
  lifts: Partial<Record<LiftId, LiftDraft>>;
}

export const STEP_COUNT = 2;

export const initialState: QuizState = {
  step: 0,
  sex: null,
  unit: 'kg',
  age: '',
  bodyweight: '',
  population: 'gym', // default comparison; changeable on the result screen
  order: [...DEFAULT_LIFTS],
  lifts: Object.fromEntries(DEFAULT_LIFTS.map((id) => [id, { weight: '', reps: 5 }])),
};

export type Action =
  | { type: 'SET_SEX'; sex: Sex }
  | { type: 'SET_UNIT'; unit: Unit }
  | { type: 'SET_AGE'; age: string }
  | { type: 'SET_BODYWEIGHT'; bodyweight: string }
  | { type: 'SET_POPULATION'; population: Population }
  | { type: 'ADD_LIFT'; id: LiftId }
  | { type: 'REMOVE_LIFT'; id: LiftId }
  | { type: 'SET_LIFT_WEIGHT'; id: LiftId; weight: string }
  | { type: 'SET_LIFT_REPS'; id: LiftId; reps: number }
  | { type: 'NEXT' }
  | { type: 'BACK' }
  | { type: 'GOTO'; step: number }
  | { type: 'HYDRATE'; state: QuizState }
  | { type: 'RESET' };

/** Re-express a typed number in a new unit, keeping it tidy (1 decimal). */
function convertField(raw: string, from: Unit, to: Unit): string {
  const n = parseNum(raw);
  if (!Number.isFinite(n) || from === to) return raw;
  const v = fromKg(toKg(n, from), to);
  return String(Math.round(v * 10) / 10);
}

export function quizReducer(state: QuizState, action: Action): QuizState {
  switch (action.type) {
    case 'SET_SEX':
      return { ...state, sex: action.sex };
    case 'SET_UNIT': {
      // Switching units converts what's already typed — otherwise "84" kg
      // silently becomes 84 lb and the whole score is wrong.
      if (action.unit === state.unit) return state;
      const lifts: QuizState['lifts'] = {};
      for (const [id, d] of Object.entries(state.lifts)) {
        if (d) lifts[id] = { ...d, weight: convertField(d.weight, state.unit, action.unit) };
      }
      return {
        ...state,
        unit: action.unit,
        bodyweight: convertField(state.bodyweight, state.unit, action.unit),
        lifts,
      };
    }
    case 'SET_AGE':
      return { ...state, age: action.age };
    case 'SET_BODYWEIGHT':
      return { ...state, bodyweight: action.bodyweight };
    case 'SET_POPULATION':
      return { ...state, population: action.population };
    case 'ADD_LIFT': {
      if (state.order.includes(action.id)) return state;
      return {
        ...state,
        order: [...state.order, action.id],
        lifts: { ...state.lifts, [action.id]: { weight: '', reps: 5 } },
      };
    }
    case 'REMOVE_LIFT': {
      const { [action.id]: _removed, ...rest } = state.lifts;
      return {
        ...state,
        order: state.order.filter((id) => id !== action.id),
        lifts: rest,
      };
    }
    case 'SET_LIFT_WEIGHT':
      if (!state.lifts[action.id]) return state;
      return {
        ...state,
        lifts: {
          ...state.lifts,
          [action.id]: { ...state.lifts[action.id]!, weight: action.weight },
        },
      };
    case 'SET_LIFT_REPS':
      if (!state.lifts[action.id]) return state;
      return {
        ...state,
        lifts: {
          ...state.lifts,
          [action.id]: {
            ...state.lifts[action.id]!,
            reps: Math.max(1, Math.min(MAX_REPS, Math.round(action.reps) || 1)),
          },
        },
      };
    case 'NEXT':
      return { ...state, step: Math.min(STEP_COUNT - 1, state.step + 1) };
    case 'BACK':
      return { ...state, step: Math.max(0, state.step - 1) };
    case 'GOTO':
      return { ...state, step: Math.max(0, Math.min(STEP_COUNT - 1, action.step)) };
    case 'HYDRATE':
      return action.state;
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

/* ------------------------------- Derived helpers ------------------------------ */

export const parseNum = (str: string): number => {
  const n = parseFloat(str);
  return Number.isFinite(n) ? n : NaN;
};

export function ageValid(raw: string): boolean {
  const a = parseNum(raw);
  return Number.isFinite(a) && a >= AGE_MIN && a <= AGE_MAX;
}

export function bodyweightValid(raw: string, unit: Unit): boolean {
  const w = parseNum(raw);
  if (!Number.isFinite(w)) return false;
  const kg = toKg(w, unit);
  // Tolerance so a boundary value survives a kg↔lb round trip (30 kg → 66.1 lb).
  const eps = 0.1;
  return kg >= BW_MIN_KG - eps && kg <= BW_MAX_KG + eps;
}

/** Human range for the bodyweight hint, in the user's unit. */
export function bodyweightRange(unit: Unit): string {
  return unit === 'kg'
    ? `${BW_MIN_KG}–${BW_MAX_KG} kg`
    : `${Math.ceil(fromKg(BW_MIN_KG, 'lb'))}–${Math.floor(fromKg(BW_MAX_KG, 'lb'))} lb`;
}

/** Is a weight value in range for a lift (catalog or custom)? */
export function liftWeightInRange(id: LiftId, raw: string, unit: Unit): boolean {
  const w = parseNum(raw);
  if (!Number.isFinite(w)) return false;
  const addedLoad = LIFT_BY_ID[id]?.addedLoad ?? false;
  if (addedLoad ? w < 0 : w <= 0) return false;
  return toKg(w, unit) <= LIFT_MAX_KG;
}

/** Is a single lift draft a valid, scoreable entry? (Custom lifts never are.) */
export function isLiftEntered(id: LiftId, draft: LiftDraft | undefined, unit: Unit = 'kg'): boolean {
  if (!draft || !LIFT_BY_ID[id]) return false;
  return liftWeightInRange(id, draft.weight, unit);
}

/** At least one *scored* lift entered — tracked-only lifts can't get you ranked. */
export function hasScoredEntry(state: QuizState): boolean {
  return state.order.some((id) => isScored(id) && isLiftEntered(id, state.lifts[id], state.unit));
}

/** Per-step validity gate for the Continue button (§2). */
export function isStepValid(state: QuizState): boolean {
  switch (state.step) {
    case 0:
      return state.sex !== null && ageValid(state.age) && bodyweightValid(state.bodyweight, state.unit);
    case 1:
      return isStepValid({ ...state, step: 0 }) && hasScoredEntry(state);
    default:
      return false;
  }
}

/* ------------------------------ Persistence ---------------------------------- *
 * The draft survives refresh, browser Back/Forward, and "Edit lifts" from the
 * result. sessionStorage only: nothing leaves the device, nothing outlives the tab.
 * ----------------------------------------------------------------------------- */

const STORE_KEY = 'caliber_quiz_v2';

export function loadPersisted(): QuizState | null {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<QuizState>;
    if (!s || !Array.isArray(s.order) || typeof s.lifts !== 'object' || s.lifts === null) return null;
    const unit: Unit = s.unit === 'lb' ? 'lb' : 'kg';
    const sex = s.sex === 'male' || s.sex === 'female' ? s.sex : null;
    const population: Population =
      s.population === 'general' || s.population === 'serious' ? s.population : 'gym';
    const order = s.order.filter((id): id is LiftId => typeof id === 'string' && !!s.lifts![id]);
    return {
      step: Math.max(0, Math.min(STEP_COUNT - 1, Number(s.step) || 0)),
      sex,
      unit,
      age: typeof s.age === 'string' ? s.age : '',
      bodyweight: typeof s.bodyweight === 'string' ? s.bodyweight : '',
      population,
      order,
      lifts: Object.fromEntries(order.map((id) => [id, s.lifts![id]!])),
    };
  } catch {
    return null;
  }
}

export function persist(state: QuizState): void {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* private mode — the flow still works, it just won't survive a refresh */
  }
}

export function clearPersisted(): void {
  try {
    window.sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

/** Rebuild an editable draft from a computed result's input (for "Edit lifts"). */
export function stateFromInput(input: {
  sex: Sex;
  age: number;
  bodyweightKg: number;
  population: Population;
  unit: Unit;
  entries: { id: LiftId; weightKg: number; reps: number }[];
}): QuizState {
  const show = (kg: number) => String(Math.round(fromKg(kg, input.unit) * 10) / 10);
  return {
    step: 1,
    sex: input.sex,
    unit: input.unit,
    age: String(input.age),
    bodyweight: show(input.bodyweightKg),
    population: input.population,
    order: input.entries.map((e) => e.id),
    lifts: Object.fromEntries(
      input.entries.map((e) => [e.id, { weight: show(e.weightKg), reps: e.reps }]),
    ),
  };
}
