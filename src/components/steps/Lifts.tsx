import { StepShell } from '../ui';
import { LiftLibrary } from '../LiftLibrary';

export function Lifts() {
  return (
    <StepShell
      kicker="Step 2 of 2"
      title="Your lifts"
      subtitle="Weight and reps from a recent hard set. We estimate your max. Swap in whatever you actually train; one lift is enough."
    >
      <LiftLibrary />
    </StepShell>
  );
}
