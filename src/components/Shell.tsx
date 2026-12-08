import type { ReactNode } from 'react';

/** The focused frame for the quiz: no site nav, one centred column. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="app-bg min-h-dvh w-full">
      <div className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col px-5">
        {children}
      </div>
    </div>
  );
}
