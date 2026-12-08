import { forwardRef, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { shareHost } from '../config';
import type { IronRankResult } from '../lib/result';
import { ResultCard, CARD_WIDTH } from './ResultCard';
import { HeadToHead } from './HeadToHead';
import { Wordmark } from './brand';

/* Instagram/TikTok overlay their UI on the top ~250px and bottom ~340px of a
 * 1080×1920 story, so the wordmark and the URL sit inside those margins. */
const W = 1080;
const H = 1920;
const SAFE_TOP = 250;
const SAFE_BOTTOM = 340;
const MAX_CARD_W = 900;
const MAX_CARD_H = H - SAFE_TOP - SAFE_BOTTOM - 280; // room for header + CTA lines

/**
 * The 1080×1920 Stories frame. One wordmark at the top, one URL at the bottom
 * (the card's own header/footer are dropped so nothing repeats), and a
 * CARD_WIDTH card scaled to fill the frame: measured, not a fixed factor.
 */
export const StoryFrame = forwardRef<
  HTMLDivElement,
  { kicker: ReactNode; closer: ReactNode; measureKey: unknown; children: ReactNode }
>(function StoryFrame({ kicker, closer, measureKey, children }, ref) {
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 2.2, h: 600 });

  useLayoutEffect(() => {
    const h = inner.current?.offsetHeight;
    if (!h) return;
    const scale = Math.min(MAX_CARD_W / CARD_WIDTH, MAX_CARD_H / h);
    setBox((b) => (b.h === h && b.scale === scale ? b : { scale, h }));
  }, [measureKey]);
  const { scale } = box;

  return (
    <div
      ref={ref}
      className="flex flex-col items-center"
      style={{ width: W, height: H, paddingTop: SAFE_TOP - 70, paddingBottom: SAFE_BOTTOM - 40, background: 'radial-gradient(80% 50% at 50% 45%, #1a1917 0%, #09090a 70%)' }}
    >
      <div className="text-center">
        <Wordmark size={84} />
        <p className="mt-4 text-[32px] font-medium text-text2">{kicker}</p>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div style={{ width: CARD_WIDTH * scale, height: box.h * scale }}>
          <div ref={inner} style={{ width: CARD_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {children}
          </div>
        </div>
      </div>

      <div className="text-center">
        <p className="font-display text-[68px] font-semibold leading-none text-text">{closer}</p>
        <p className="mt-4 text-[36px] font-medium text-text2">{shareHost()}</p>
      </div>
    </div>
  );
});

/** The result (or head-to-head) as a Story. */
export const StoryCard = forwardRef<HTMLDivElement, { result: IronRankResult; opponent?: IronRankResult | null }>(
  function StoryCard({ result, opponent }, ref) {
    const key = useMemo(() => ({}), [result, opponent]);
    return (
      <StoryFrame
        ref={ref}
        measureKey={key}
        kicker={opponent ? 'Head to head' : result.archetype ? 'Ten lifter types. This is mine.' : 'How strong am I, really?'}
        closer={opponent ? 'Think you’d win?' : `Beat my ${result.composite.strengthScore}`}
      >
        {opponent ? <HeadToHead you={result} them={opponent} /> : <ResultCard result={result} animate={false} bare />}
      </StoryFrame>
    );
  },
);
