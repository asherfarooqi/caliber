import { Component, type ReactNode } from 'react';
import { trackEvent } from '../lib/analytics';

/** Last line of defence: a crash shows a way back instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    trackEvent('app_error', { message: String(error?.message ?? error).slice(0, 200) });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app-bg flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="font-display text-3xl font-black text-text">
          CALIBER<span className="text-accent">.</span>
        </p>
        <p className="text-text2">Something broke on our side.</p>
        <button
          onClick={() => {
            try {
              window.sessionStorage.clear();
            } catch {
              /* ignore */
            }
            window.location.href = '/';
          }}
          className="rounded-xl bg-accent px-5 py-3 font-bold text-[#0E0F12]"
        >
          Start again
        </button>
      </div>
    );
  }
}
