import { StepShell } from '../ui';
import { LiftLibrary } from '../LiftLibrary';

export function Lifts() {
  return (
    <StepShell
      kicker="2 of 2 · Your lifts"
      title="Your best recent sets"
      subtitle="Weight and reps from a recent hard set — we estimate your max. Swap in whatever you actually train; one lift is enough."
    >
      <LiftLibrary />
    </StepShell>
  );
}
