import { useEffect, useRef, useState } from 'react';
import { useQuiz } from '../state/QuizContext';
import { POP_LABEL } from '../data/standards';

const DURATION = 1600;

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** The four bars of a type mark, cycling through shapes until your type lands. */
const SHAPES = [
  [3, 7, 4, 6],
  [8, 4, 6, 3],
  [5, 5, 8, 7],
  [4, 8, 3, 5],
  [7, 6, 7, 6],
];

/** Calibration beat between the last input and the reveal. */
export function Analyzing({ onDone }: { onDone: () => void }) {
  const { state } = useQuiz();
  const pop = state.population ? POP_LABEL[state.population] : 'the field';

  const LINES = ['Estimating your one-rep maxes', 'Adjusting for age and bodyweight', `Ranking you against ${pop}`, 'Found your type'];

  const [line, setLine] = useState(0);
  const [shape, setShape] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (prefersReduced()) {
      const t = setTimeout(() => doneRef.current(), 300);
      return () => clearTimeout(t);
    }
    const lineTimer = setInterval(() => setLine((l) => Math.min(l + 1, LINES.length - 1)), DURATION / LINES.length);
    const shapeTimer = setInterval(() => setShape((s) => s + 1), 180);
    const finish = setTimeout(() => doneRef.current(), DURATION);
    return () => {
      clearInterval(lineTimer);
      clearInterval(shapeTimer);
      clearTimeout(finish);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const last = line === LINES.length - 1;
  const bars = SHAPES[shape % SHAPES.length];

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center text-center" role="status">
      <div className="flex h-[120px] items-end gap-2.5" aria-hidden>
        {bars.map((h, i) => (
          <div
            key={i}
            className="w-7 rounded-[3px] bg-text"
            style={{ height: `${(h / 9) * 120}px`, transition: 'height 170ms ease-out' }}
          />
        ))}
      </div>
      <p className="font-display mt-10 text-[44px] font-extrabold uppercase leading-[0.9] text-text">
        {last ? 'Found your type' : 'Ranking your lifts'}
      </p>
      <div className="mt-3 h-6">
        <p key={line} className="ir-fade-up text-[15px] text-text2">
          {LINES[line]}
          {last ? '' : '…'}
        </p>
      </div>
    </div>
  );
}
