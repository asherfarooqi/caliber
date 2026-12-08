import { beforeEach, describe, expect, it } from 'vitest';
import { installStorage } from '../test/storage';
import {
  initialState,
  isStepValid,
  loadPersisted,
  persist,
  quizReducer,
  stateFromInput,
  MAX_REPS,
  type QuizState,
} from './quizReducer';
import { buildResult, resolveQuiz } from '../lib/result';

const filled = (patch: Partial<QuizState> = {}): QuizState => ({
  ...initialState,
  sex: 'male',
  age: '28',
  bodyweight: '84',
  lifts: {
    bench_press: { weight: '100', reps: 5 },
    back_squat: { weight: '140', reps: 5 },
    deadlift: { weight: '', reps: 5 },
  },
  ...patch,
});

describe('unit switching converts what was typed', () => {
  it('kg → lb converts bodyweight and lift weights', () => {
    const s = quizReducer(filled(), { type: 'SET_UNIT', unit: 'lb' });
    expect(s.bodyweight).toBe('185.2');
    expect(s.lifts.bench_press!.weight).toBe('220.5');
    expect(s.lifts.deadlift!.weight).toBe(''); // empty stays empty
  });

  it('round trip kg → lb → kg lands back on the same numbers (no score drift)', () => {
    const a = filled();
    const b = quizReducer(quizReducer(a, { type: 'SET_UNIT', unit: 'lb' }), { type: 'SET_UNIT', unit: 'kg' });
    expect(b.bodyweight).toBe('84');
    expect(b.lifts.bench_press!.weight).toBe('100');
  });

  it('switching units does not change the computed result (within rounding)', () => {
    const kg = buildResult(resolveQuiz(filled())!);
    const lb = buildResult(resolveQuiz(quizReducer(filled(), { type: 'SET_UNIT', unit: 'lb' }))!);
    expect(Math.abs(kg.composite.strengthScore - lb.composite.strengthScore)).toBeLessThanOrEqual(1);
  });
});

describe('validation', () => {
  it('profile needs sex, a sane age and a sane bodyweight', () => {
    expect(isStepValid(filled({ step: 0 }))).toBe(true);
    expect(isStepValid(filled({ step: 0, sex: null }))).toBe(false);
    expect(isStepValid(filled({ step: 0, age: '12' }))).toBe(false);
    expect(isStepValid(filled({ step: 0, age: '81' }))).toBe(false);
    expect(isStepValid(filled({ step: 0, bodyweight: '8' }))).toBe(false);
    expect(isStepValid(filled({ step: 0, bodyweight: '400' }))).toBe(false);
    expect(isStepValid(filled({ step: 0, unit: 'lb', bodyweight: '400' }))).toBe(true);
  });

  it('lifts step needs one ranked lift with a real weight', () => {
    expect(isStepValid(filled({ step: 1 }))).toBe(true);
    const none = filled({ step: 1, lifts: { bench_press: { weight: '', reps: 5 } }, order: ['bench_press'] });
    expect(isStepValid(none)).toBe(false);
    const unrankedOnly = filled({ step: 1, order: ['weighted_pullup'], lifts: { weighted_pullup: { weight: '20', reps: 5 } } });
    expect(isStepValid(unrankedOnly)).toBe(false);
    const absurd = filled({ step: 1, order: ['bench_press'], lifts: { bench_press: { weight: '5000', reps: 1 } } });
    expect(isStepValid(absurd)).toBe(false);
  });

  it('reps are clamped to 1..MAX_REPS', () => {
    let s = quizReducer(filled(), { type: 'SET_LIFT_REPS', id: 'bench_press', reps: 99 });
    expect(s.lifts.bench_press!.reps).toBe(MAX_REPS);
    s = quizReducer(s, { type: 'SET_LIFT_REPS', id: 'bench_press', reps: -3 });
    expect(s.lifts.bench_press!.reps).toBe(1);
  });

  it('actions on a removed lift are no-ops, not crashes', () => {
    const s = quizReducer(filled(), { type: 'REMOVE_LIFT', id: 'bench_press' });
    expect(quizReducer(s, { type: 'SET_LIFT_WEIGHT', id: 'bench_press', weight: '1' })).toBe(s);
  });
});

describe('editing and persistence', () => {
  beforeEach(() => installStorage());

  it('"Edit lifts" rebuilds a draft that reproduces the same result', () => {
    const r = buildResult(resolveQuiz(filled())!);
    const draft = stateFromInput(r.input);
    expect(draft.step).toBe(1);
    const again = buildResult(resolveQuiz(draft)!);
    expect(again.composite).toEqual(r.composite);
  });

  it('"Edit lifts" works for pounds users too', () => {
    const lbState = quizReducer(filled(), { type: 'SET_UNIT', unit: 'lb' });
    const r = buildResult(resolveQuiz(lbState)!);
    const draft = stateFromInput(r.input);
    expect(draft.unit).toBe('lb');
    expect(draft.bodyweight).toBe('185.2');
  });

  it('the draft survives a reload', () => {
    const s = filled({ step: 1 });
    persist(s);
    expect(loadPersisted()).toEqual(s);
  });

  it('a corrupt saved draft is ignored', () => {
    (globalThis as unknown as { window: { sessionStorage: Storage } }).window.sessionStorage.setItem('caliber_quiz_v2', '{bad');
    expect(loadPersisted()).toBeNull();
  });
});
