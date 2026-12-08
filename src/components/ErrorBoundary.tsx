import { Component, type ReactNode } from 'react';
import { trackEvent } from '../lib/analytics';
import { Wordmark } from './brand';
import { primaryCls } from './ui';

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
        <Wordmark size={40} />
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
          className={primaryCls + ' max-w-[240px]'}
          style={{ minHeight: 52 }}
        >
          Start again
        </button>
      </div>
    );
  }
}
