import { useState, type FormEvent } from 'react';
import { ACCOUNTS_ENABLED, loadAccount, useAccount } from '../lib/account-lite';
import { trackEvent } from '../lib/analytics';
import { primaryCls, secondaryCls } from './ui';

const fieldCls =
  'w-full rounded-2xl border border-line bg-raised px-5 py-4 text-[17px] text-text outline-none transition-colors ' +
  'placeholder:text-textmut focus:border-text';

const timeFmt = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/**
 * Optional account on My card: email, then a 6-digit code. Signed in, cards and
 * the goal sync to every device. Hidden entirely when accounts are not set up.
 */
export function AccountPanel({ cards }: { cards: number }) {
  const acct = useAccount();
  const [step, setStep] = useState<'closed' | 'email' | 'code'>('closed');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentNote, setSentNote] = useState<string | null>(null);

  if (!ACCOUNTS_ENABLED || acct.status === 'off') return null;

  const open = () => {
    setStep('email');
    setError(null);
    trackEvent('account_open', { cards });
    loadAccount().catch(() => setError('Sign-in is not available right now.'));
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const m = await loadAccount();
      if (!m.EMAIL_RE.test(email.trim())) {
        setError('Enter a valid email.');
        return;
      }
      const { error: err } = await m.sendCode(email);
      if (err) setError(err);
      else {
        setStep('code');
        setCode('');
        setSentNote(`We sent a code to ${email.trim()}.`);
      }
    } catch {
      setError('Sign-in is not available right now.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const m = await loadAccount();
      const { error: err } = await m.verifyCode(email, code);
      if (err) setError(err);
      else setStep('closed');
    } catch {
      setError('Sign-in is not available right now.');
    } finally {
      setBusy(false);
    }
  };

  if (acct.status === 'signed-in') {
    return <SignedIn email={acct.email} syncing={acct.syncing} syncedAt={acct.syncedAt} />;
  }

  if (acct.status === 'unknown') return null;

  return (
    <section id="account" className="rounded-3xl border border-line bg-surface p-5" aria-labelledby="account-h">
      <p className="eyebrow">Account · optional</p>
      <h2 id="account-h" className="font-display mt-1.5 text-[22px] font-semibold leading-[1.1] text-text">
        Keep your cards on every device
      </h2>
      <p className="mt-1.5 text-[14px] leading-snug text-text2">
        {cards > 0
          ? `${cards === 1 ? 'Your card is' : `Your ${cards} cards are`} only on this device right now. Sign in with your email and ${cards === 1 ? 'it follows' : 'they follow'} you everywhere. No password.`
          : 'Sign in with your email and every card you make follows you to any device. No password.'}
      </p>

      {step === 'closed' && (
        <button onClick={open} className={secondaryCls + ' mt-4 h-[48px] w-full'}>
          Sign in with email
        </button>
      )}

      {step === 'email' && (
        <form onSubmit={send} className="mt-4 flex flex-col gap-2.5">
          <label htmlFor="acct-email" className="sr-only">
            Email
          </label>
          <input
            id="acct-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="you@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldCls}
          />
          <button type="submit" disabled={busy || !email.trim()} className={primaryCls + ' h-[52px]'}>
            {busy ? 'Sending…' : 'Send my code'}
          </button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={verify} className="mt-4 flex flex-col gap-2.5">
          {sentNote && <p className="text-[14px] text-text2">{sentNote} Check spam if it is not there in a minute.</p>}
          <label htmlFor="acct-code" className="sr-only">
            Code from the email
          </label>
          <input
            id="acct-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={8}
            placeholder="Code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className={fieldCls + ' tnum font-display text-[26px] tracking-[0.3em]'}
          />
          <button type="submit" disabled={busy || code.length < 6} className={primaryCls + ' h-[52px]'}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
          <div className="flex justify-between text-[13px]">
            <button type="button" onClick={() => setStep('email')} className="text-textmut hover:text-text">
              Use another email
            </button>
            <button type="button" disabled={busy} onClick={() => void send()} className="text-textmut hover:text-text">
              Send a new code
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[14px] text-signal">
          {error}
        </p>
      )}
    </section>
  );
}

function SignedIn({ email, syncing, syncedAt }: { email: string | null; syncing: boolean; syncedAt: number | null }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const out = async () => {
    setBusy(true);
    try {
      await (await loadAccount()).signOut();
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await (await loadAccount()).deleteAccount();
      if (err) setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="account" className="rounded-3xl border border-line bg-surface p-5" aria-labelledby="account-h">
      <p className="eyebrow">Account</p>
      <h2 id="account-h" className="mt-1.5 break-all text-[17px] font-semibold text-text">
        {email ?? 'Signed in'}
      </h2>
      <p className="mt-1 text-[14px] text-text2">
        {syncing ? 'Syncing…' : syncedAt ? `Cards and goal synced at ${timeFmt(syncedAt)}.` : 'Your cards and goal sync to every device you sign in on.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button onClick={() => void out()} disabled={busy} className={secondaryCls + ' h-[44px]'}>
          Sign out
        </button>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="text-[13px] text-textmut underline-offset-4 hover:text-text hover:underline">
            Delete account
          </button>
        ) : (
          <span className="flex items-center gap-3 text-[13px]">
            <span className="text-text2">Delete the account and its synced cards?</span>
            <button onClick={() => void del()} disabled={busy} className="font-semibold text-signal">
              Delete
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-textmut hover:text-text">
              Keep
            </button>
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-signal">
          {error}
        </p>
      )}
    </section>
  );
}
