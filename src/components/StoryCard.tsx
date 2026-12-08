import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { APP_NAME, shareHost } from '../config';
import type { IronRankResult } from '../lib/result';
import { ResultCard, CARD_WIDTH } from './ResultCard';
import { HeadToHead } from './HeadToHead';

/* Instagram/TikTok overlay their UI on the top ~250px and bottom ~340px of a
 * 1080×1920 story, so the wordmark and the URL sit inside those margins. */
const W = 1080;
const H = 1920;
const SAFE_TOP = 250;
const SAFE_BOTTOM = 340;
const MAX_CARD_W = 900;
const MAX_CARD_H = H - SAFE_TOP - SAFE_BOTTOM - 260; // room for header + CTA lines

/**
 * 1080×1920 Stories variant (§6.4). One wordmark at the top, one URL at the
 * bottom (the card's own header/footer are dropped so nothing repeats), and the
 * card scaled to fill the frame — measured, not a fixed factor, so a tall
 * solo card and a short head-to-head both use the space.
 */
export const StoryCard = forwardRef<
  HTMLDivElement,
  { result: IronRankResult; opponent?: IronRankResult | null }
>(function StoryCard({ result, opponent }, ref) {
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ scale: 2.2, h: 600 });

  useLayoutEffect(() => {
    const h = inner.current?.offsetHeight;
    if (h) setBox({ scale: Math.min(MAX_CARD_W / CARD_WIDTH, MAX_CARD_H / h), h });
  }, [result, opponent]);
  const { scale } = box;

  return (
    <div
      ref={ref}
      className="app-bg flex flex-col items-center"
      style={{ width: W, height: H, paddingTop: SAFE_TOP - 70, paddingBottom: SAFE_BOTTOM - 40 }}
    >
      <div className="text-center">
        <p className="font-display text-6xl font-black tracking-tight text-text">
          {APP_NAME}
          <span style={{ color: 'var(--color-accent)' }}>.</span>
        </p>
        <p className="font-ui mt-3 text-[30px] text-text2">
          {opponent ? 'Head to head' : result.archetype ? '10 lifter types. This is mine.' : 'How strong am I, really?'}
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div style={{ width: CARD_WIDTH * scale, height: box.h * scale }}>
          <div ref={inner} style={{ width: CARD_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {opponent ? (
              <HeadToHead you={result} them={opponent} />
            ) : (
              <ResultCard result={result} animate={false} bare />
            )}
          </div>
        </div>
      </div>

      <div className="text-center">
        <p className="font-ui text-[34px] font-semibold text-text">
          {opponent ? 'Think you’d win?' : `Beat my ${result.composite.strengthScore}.`}
        </p>
        <p className="font-display mt-2 text-[44px] font-extrabold text-accent">{shareHost()}</p>
      </div>
    </div>
  );
});
