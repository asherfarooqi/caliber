import { goToLanding } from '../lib/nav';
import { Wordmark } from './brand';

/** Quiz header: wordmark (home), a segment per step, and a way out. */
export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex h-14 items-center gap-4">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          goToLanding();
        }}
        aria-label="Caliber home"
        className="shrink-0"
      >
        <Wordmark size={20} />
      </a>
      <div className="flex flex-1 gap-1.5" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className="h-[5px] flex-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-text transition-[width] duration-500 ease-out"
              style={{ width: i < step ? '100%' : i === step ? '50%' : '0%' }}
            />
          </div>
        ))}
      </div>
      <span className="tnum shrink-0 text-[13px] font-semibold text-textmut" aria-label={`Step ${step + 1} of ${total}`}>
        {step + 1}/{total}
      </span>
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          goToLanding();
        }}
        aria-label="Close and go home"
        className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-textmut transition-colors hover:text-text"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <path d="M4 4l10 10M14 4 4 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </a>
    </div>
  );
}
