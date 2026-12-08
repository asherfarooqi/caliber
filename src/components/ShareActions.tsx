import { useEffect, useRef, useState, type RefObject } from 'react';
import { toBlob } from 'html-to-image';
import type { IronRankResult } from '../lib/result';
import { topPercent } from '../lib/result';
import { compareResults } from '../lib/compare';
import { challengeLink, newShareId, shareLink, tagShareUrl } from '../lib/share';
import { shareOrigin } from '../config';
import { ARCHETYPES, withArticle } from '../data/archetypes';
import { trackEvent } from '../lib/analytics';
import { shareEventProps } from '../lib/analytics-result';
import { StoryCard } from './StoryCard';

type Kind = 'card' | 'story';

async function nodeToBlob(node: HTMLElement, pixelRatio: number): Promise<Blob> {
  // Fonts must be loaded or the PNG falls back to system fonts (§6.1).
  await document.fonts.ready;
  // No cacheBust: it appends ?t=… to font URLs and re-downloads every webfont.
  const blob = await toBlob(node, { pixelRatio, backgroundColor: '#0B0B0C' });
  if (!blob) throw new Error('empty export');
  return blob;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Can this browser hand an image file to the OS share sheet (→ Instagram, etc.)? */
function canShareFiles(): boolean {
  try {
    const probe = new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' });
    return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [probe] });
  } catch {
    return false;
  }
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The dare that rides on the challenge link. */
function challengeText(result: IronRankResult): string {
  const arch = result.archetype ? ARCHETYPES[result.archetype.id].name : null;
  const top = cap(topPercent(result.composite.overallPct));
  return arch
    ? `I'm ${withArticle(arch)}, ${top} on Caliber. Think you can beat me?`
    : `${top} on Caliber. Think you can beat me?`;
}

/** The message that goes back to the person who challenged you. */
function verdictText(you: IronRankResult, them: IronRankResult): string {
  const c = compareResults(you, them);
  if (c.outcome === 'win') return `Took your Caliber challenge. ${c.youScore} vs your ${c.themScore}. I win.`;
  if (c.outcome === 'lose') return `Took your Caliber challenge. ${c.youScore} vs your ${c.themScore}. You got me. For now.`;
  return `Took your Caliber challenge. ${c.youScore} vs ${c.themScore}. Dead even.`;
}

/**
 * Share actions. One obvious primary action (dare a friend — or, after a
 * challenge, send the verdict back), then the image exports. Images are
 * rendered ahead of time so the tap goes straight to the share sheet: iOS only
 * allows navigator.share() right after a tap, and a slow render can lose it.
 */
export function ShareActions({
  result,
  cardRef,
  opponent,
  ready,
}: {
  result: IronRankResult;
  cardRef: RefObject<HTMLDivElement | null>;
  opponent?: IronRankResult | null;
  /** Resolves when the on-screen card has finished its reveal animation. */
  ready?: Promise<void>;
}) {
  const [busy, setBusy] = useState<Kind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const cache = useRef<Partial<Record<Kind, Promise<Blob>>>>({});
  const [nativeFiles] = useState(canShareFiles);
  const origin = shareOrigin() || window.location.origin;

  const toastTimer = useRef<number | undefined>(undefined);
  const flash = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  };

  const render = (kind: Kind): Promise<Blob> => {
    const hit = cache.current[kind];
    if (hit) return hit;
    const p = (kind === 'card' ? (ready ?? Promise.resolve()) : Promise.resolve()).then(() => {
      const node = kind === 'card' ? cardRef.current : storyRef.current;
      if (!node) throw new Error('no node');
      return nodeToBlob(node, kind === 'card' ? 3 : 1);
    });
    p.catch(() => {
      delete cache.current[kind];
    });
    cache.current[kind] = p;
    return p;
  };

  // Pre-render once the reveal animation has settled; invalidate on any change.
  useEffect(() => {
    cache.current = {};
    let cancelled = false;
    // One after the other: parallel renders each refetch the fonts.
    const t = window.setTimeout(() => {
      render('card')
        .catch(() => {})
        .then(() => {
          if (!cancelled) render('story').catch(() => {});
        });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, opponent]);

  const shareText = async (text: string, rawUrl: string, event: string) => {
    const canNative = typeof navigator !== 'undefined' && !!navigator.share;
    const sid = newShareId();
    const url = tagShareUrl(rawUrl, event === 'verdict_shared' ? 'verdict' : 'challenge', sid);
    trackEvent(event, { ...shareEventProps(result), method: canNative ? 'native' : 'clipboard', has_opponent: !!opponent, share_id: sid });
    if (canNative) {
      try {
        await navigator.share({ title: 'CALIBER', text, url });
        trackEvent('share_completed', { ...shareEventProps(result), via: event, method: 'native', share_id: sid });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return; // user closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      trackEvent('share_completed', { ...shareEventProps(result), via: event, method: 'clipboard', share_id: sid });
      flash('Link copied. Paste it in your group chat.');
    } catch {
      flash('Couldn’t copy. Long-press the address bar to share.');
    }
  };

  const challenge = () => shareText(challengeText(result), challengeLink(result, origin), 'challenge_clicked');
  const sendVerdict = () =>
    opponent && shareText(verdictText(result, opponent), shareLink(result, origin, opponent), 'verdict_shared');

  const exportImage = async (kind: Kind) => {
    trackEvent(kind === 'card' ? 'save_card_clicked' : 'story_clicked', {
      ...shareEventProps(result),
      has_opponent: !!opponent,
      method: nativeFiles ? 'native' : 'download',
    });
    setBusy(kind);
    const name = kind === 'story' ? 'caliber-story.png' : opponent ? 'caliber-vs.png' : 'caliber-card.png';
    try {
      const blob = await render(kind);
      if (nativeFiles) {
        const file = new File([blob], name, { type: 'image/png' });
        try {
          await navigator.share({ files: [file] });
          trackEvent('share_completed', { ...shareEventProps(result), via: kind, method: 'native' });
          return;
        } catch (e) {
          if ((e as DOMException)?.name === 'AbortError') return;
          // NotAllowedError etc. → fall through to a plain download
        }
      }
      download(blob, name);
      trackEvent('share_completed', { ...shareEventProps(result), via: kind, method: 'download' });
      flash(kind === 'story' ? 'Story saved. Post it from your photos.' : 'Image saved');
    } catch {
      trackEvent('export_failed', { kind });
      flash('Export failed. Screenshot the card instead.');
    } finally {
      setBusy(null);
    }
  };

  const secondary =
    'flex h-12 items-center justify-center gap-1.5 rounded-full border border-line px-3 text-[15px] font-semibold text-text transition-colors hover:border-textmut disabled:opacity-50';

  return (
    <div className="w-full">
      <button
        onClick={opponent ? sendVerdict : challenge}
        className="flex w-full items-center justify-center rounded-full bg-accent px-5 text-[16px] font-semibold text-ink transition-colors hover:bg-accent-dim"
        style={{ minHeight: 56 }}
      >
        {opponent ? 'Send them the verdict' : 'Challenge a friend'}
      </button>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <button onClick={() => exportImage('card')} disabled={busy !== null} className={secondary}>
          {busy === 'card' ? 'Rendering…' : nativeFiles ? 'Share image' : 'Save image'}
        </button>
        <button onClick={() => exportImage('story')} disabled={busy !== null} className={secondary}>
          {busy === 'story' ? 'Rendering…' : nativeFiles ? 'Share to Story' : 'Story 9:16'}
        </button>
      </div>

      {opponent && (
        <button
          onClick={challenge}
          className="mt-3 w-full text-center text-[14px] font-semibold text-text2 underline-offset-4 hover:text-text hover:underline"
        >
          Challenge someone else
        </button>
      )}

      <div className="h-5 pt-1.5 text-center" aria-live="polite">
        {toast && <span className="text-[13px] font-semibold text-text">{toast}</span>}
      </div>

      {/* Off-screen 1080×1920 node used only for the story export. */}
      <div aria-hidden style={{ position: 'fixed', left: -99999, top: 0, pointerEvents: 'none' }}>
        <StoryCard ref={storyRef} result={result} opponent={opponent} />
      </div>
    </div>
  );
}
