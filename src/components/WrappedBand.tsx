import { trackEvent } from '../lib/analytics';
import { lastWrapped, season, seasonYear } from '../lib/season';
import { Link } from './Link';

/**
 * The way into Wrapped from the result page and My card: a metal panel with
 * one gold action. Links back to your Wrapped once you've made one from this card.
 */
export function WrappedBand({ from, nowQ }: { from: 'result' | 'me'; /** encodeResult() of the card on screen */ nowQ: string }) {
  const s = season(seasonYear());
  // Only "yours" if it was made from this exact card; a retest starts a new one.
  const last = lastWrapped();
  const mine = last && last.startsWith(`/wrapped?${nowQ}&then=`) ? last : null;
  return (
    <Link
      to={mine ?? '/wrapped'}
      onClick={() => trackEvent('wrapped_cta_clicked', { from, has_wrapped: !!mine })}
      className="metal group block w-full rounded-3xl"
    >
      <div
        className="flex items-center gap-4 rounded-[23px] p-5"
        style={{ background: 'radial-gradient(90% 120% at 100% 0%, rgba(200,169,106,0.16), transparent 60%), linear-gradient(165deg, #151514, #0c0c0c)' }}
      >
        <div className="min-w-0 flex-1">
          <p className="eyebrow" style={{ color: 'var(--color-gold)' }}>
            {s.title}
          </p>
          <p className="font-display mt-1.5 text-[22px] font-semibold leading-[1.05] text-text">
            {mine ? 'Your before and after is ready.' : s.year ? 'How far did you come this year?' : 'How far have you come?'}
          </p>
          <p className="mt-1.5 text-[14px] leading-snug text-text2">
            {mine
              ? 'Watch it again or share it.'
              : s.year
                ? 'Add your January numbers and get a before-and-after card.'
                : 'Add where you started and get a before-and-after card.'}
          </p>
        </div>
        <span className="inline-flex h-11 shrink-0 items-center rounded-full border border-[#4a453d] px-5 text-[15px] font-semibold text-text transition-colors group-hover:border-textmut">
          {mine ? 'Open' : 'Make mine'}
        </span>
      </div>
    </Link>
  );
}
