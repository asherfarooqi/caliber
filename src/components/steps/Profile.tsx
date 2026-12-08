import { useState } from 'react';
import { useQuiz } from '../../state/QuizContext';
import { BigNumberInput, Segmented, StepShell, type SegOption } from '../ui';
import {
  AGE_MAX,
  AGE_MIN,
  ageValid,
  bodyweightRange,
  bodyweightValid,
} from '../../state/quizReducer';
import type { Sex } from '../../data/standards';
import type { Unit } from '../../lib/units';

const SEX_OPTIONS: SegOption<Sex>[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

const UNIT_OPTIONS: SegOption<Unit>[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];

/**
 * Step 1 of 2 — everything the math needs about you, on one screen. (Was two
 * screens; sex/units alone didn't justify a page turn.) Errors show only after
 * a field is left, so nobody gets scolded mid-keystroke.
 */
export function Profile() {
  const { state, dispatch } = useQuiz();
  const [touched, setTouched] = useState<{ age?: boolean; bw?: boolean }>({});

  const ageBad = touched.age && state.age !== '' && !ageValid(state.age);
  const bwBad = touched.bw && state.bodyweight !== '' && !bodyweightValid(state.bodyweight, state.unit);

  return (
    <StepShell
      kicker="1 of 2 · You"
      title="The basics"
      subtitle="Strength is ranked relative to bodyweight, sex and age — so a 60 kg lifter and a 110 kg lifter are judged fairly."
    >
      <div className="flex flex-col gap-5">
        <div>
          <Label id="sex-label">Sex</Label>
          <Segmented
            ariaLabel="Sex"
            options={SEX_OPTIONS}
            value={state.sex}
            onChange={(v) => dispatch({ type: 'SET_SEX', sex: v })}
          />
        </div>

        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div>
            <Label>Bodyweight</Label>
            <BigNumberInput
              ariaLabel={`Bodyweight in ${state.unit}`}
              value={state.bodyweight}
              unit={state.unit}
              placeholder={state.unit === 'kg' ? '84' : '185'}
              showUnit={false}
              invalid={!!bwBad}
              onBlur={() => setTouched((t) => ({ ...t, bw: true }))}
              onChange={(v) => dispatch({ type: 'SET_BODYWEIGHT', bodyweight: v })}
            />
          </div>
          <div className="w-[116px] [&_button]:min-h-[74px]">
            <Segmented
              ariaLabel="Weight units"
              options={UNIT_OPTIONS}
              value={state.unit}
              compact
              onChange={(v) => dispatch({ type: 'SET_UNIT', unit: v })}
            />
          </div>
        </div>
        {bwBad && (
          <p role="alert" className="-mt-3 text-sm text-accent">
            Enter a bodyweight between {bodyweightRange(state.unit)}.
          </p>
        )}

        <div>
          <Label>Age</Label>
          <BigNumberInput
            ariaLabel="Age in years"
            value={state.age}
            unit="yrs"
            placeholder="28"
            inputMode="numeric"
            invalid={!!ageBad}
            onBlur={() => setTouched((t) => ({ ...t, age: true }))}
            onChange={(v) => dispatch({ type: 'SET_AGE', age: v })}
          />
          {ageBad ? (
            <p role="alert" className="mt-2 text-sm text-accent">
              Enter an age between {AGE_MIN} and {AGE_MAX}.
            </p>
          ) : (
            <p className="mt-2 text-[13px] leading-snug text-textmut">
              Teens and masters lifters get an age adjustment.
            </p>
          )}
        </div>
      </div>
    </StepShell>
  );
}

function Label({ children, id }: { children: string; id?: string }) {
  return (
    <p id={id} className="font-mono mb-2 text-xs uppercase tracking-wide text-textmut">
      {children}
    </p>
  );
}
