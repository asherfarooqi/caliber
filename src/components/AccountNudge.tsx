import { ACCOUNTS_ENABLED, useAccount } from '../lib/account-lite';
import { trackEvent } from '../lib/analytics';
import { Link } from './Link';

/** One quiet line under your own result: your card is device-only until you sign in. */
export function AccountNudge() {
  const acct = useAccount();
  if (!ACCOUNTS_ENABLED || acct.status !== 'signed-out') return null;
  return (
    <Link
      to="/me"
      onClick={() => trackEvent('account_nudge_clicked', { from: 'result' })}
      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left transition-colors hover:border-textmut"
    >
      <span className="text-[14px] leading-snug text-text2">
        This card is saved on this phone only. <span className="font-semibold text-text">Keep it on every device</span>
      </span>
      <span aria-hidden className="text-textmut">
        →
      </span>
    </Link>
  );
}
