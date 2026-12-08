import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ARCHETYPES } from '../data/archetypes';
import { strongerPct, topLabel } from '../lib/result';
import { headline, scoreSentence, signed, type Season, type ThenNow } from '../lib/wrapped';
import { ON_COLOR, TypeMark, Wordmark, typeBlock } from './brand';
import { ToGlyph } from './ThenNowCard';

const SLIDE_MS = 4800;

export interface Outro {
  label: string;
  onClick: () => void;
}

interface Slide {
  id: string;
  /** Background for the whole slide. */
  bg: CSSProperties;
  body: ReactNode;
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Staggered entrance for one line of a slide. */
function In({ i = 0, children, className = '', style }: { i?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={'wr-in ' + className} style={{ animationDelay: `${120 + i * 140}ms`, ...style }}>
      {children}
    </div>
  );
}

const BLACK: CSSProperties = { background: 'radial-gradient(90% 60% at 50% 35%, #1b1a18 0%, #09090a 72%)', color: 'var(--color-text)' };

function buildSlides(tn: ThenNow, s: Season, outro: Outro, onReplay: () => void): Slide[] {
  const thenA = tn.thenType ? ARCHETYPES[tn.thenType] : null;
  const nowA = tn.nowType ? ARCHETYPES[tn.nowType] : null;
  const slides: Slide[] = [];

  slides.push({
    id: 'intro',
    bg: BLACK,
    body: (
      <div className="flex h-full flex-col justify-between">
        <In>
          <Wordmark size={22} />
        </In>
        <div>
          <In i={1}>
            <p className="font-display font-semibold leading-[0.9]" style={{ fontSize: '19cqw', letterSpacing: '-0.05em' }}>
              {s.year ? 'Wrapped' : 'Then'}
            </p>
          </In>
          <In i={2}>
            <p className="font-display font-semibold leading-[0.9]" style={{ fontSize: '19cqw', letterSpacing: '-0.05em', color: 'var(--color-gold)' }}>
              {s.year ?? 'vs Now'}
            </p>
          </In>
          <In i={3}>
            <p className="mt-5 text-text2" style={{ fontSize: '5cqw' }}>
              {s.year ? 'Your year under the bar.' : 'How far you’ve come.'}
            </p>
          </In>
        </div>
        <In i={4}>
          <p className="text-textmut" style={{ fontSize: '3.6cqw' }}>
            Tap to keep going
          </p>
        </In>
      </div>
    ),
  });

  slides.push({
    id: 'then',
    bg: thenA ? typeBlock(thenA.color, thenA.deep) : { background: 'linear-gradient(150deg,#3a3833,#1d1c1a)', color: ON_COLOR },
    body: (
      <div className="flex h-full flex-col justify-between">
        <In>
          <p className="font-semibold uppercase tracking-[0.1em] opacity-75" style={{ fontSize: '3.4cqw' }}>
            {s.year ? `January ${s.year}` : 'Then'}
          </p>
        </In>
        <div>
          <In i={1}>
            <p style={{ fontSize: '6cqw' }} className="opacity-85">
              {s.year ? 'In January you were' : 'You started as'}
            </p>
          </In>
          <In i={2}>
            <p className="font-display mt-2 font-semibold leading-[0.92]" style={{ fontSize: '15cqw', letterSpacing: '-0.05em' }}>
              {thenA ? thenA.name : 'Just getting started'}
            </p>
          </In>
          {thenA && (
            <In i={3}>
              <p className="mt-3 opacity-85" style={{ fontSize: '5cqw' }}>
                {thenA.tagline}
              </p>
            </In>
          )}
        </div>
        <In i={4} className="flex items-end justify-between">
          <span className="font-display font-semibold leading-none" style={{ fontSize: '8cqw' }}>
            {topLabel(tn.then.composite.overallPct)}
          </span>
          {thenA && <TypeMark signature={thenA.signature} size={44} color={ON_COLOR} style={{ opacity: 0.9 }} />}
        </In>
      </div>
    ),
  });

  if (tn.biggest) {
    const b = tn.biggest;
    slides.push({
      id: 'jump',
      bg: BLACK,
      body: (
        <div className="flex h-full flex-col justify-between">
          <In>
            <p className="eyebrow" style={{ fontSize: '3.4cqw' }}>
              Biggest jump
            </p>
          </In>
          <div>
            <In i={1}>
              <p className="font-display font-semibold leading-none text-text2" style={{ fontSize: '9cqw', letterSpacing: '-0.04em' }}>
                {b.name}
              </p>
            </In>
            <In i={2}>
              <p className="font-display mt-2 font-semibold leading-[0.85]" style={{ fontSize: '30cqw', letterSpacing: '-0.06em' }}>
                {signed(b.delta)}
              </p>
            </In>
            <In i={3}>
              <p className="font-display font-semibold" style={{ fontSize: '9cqw', color: 'var(--color-gold)' }}>
                {tn.unit}
              </p>
            </In>
          </div>
          <In i={4}>
            <p className="tnum text-text2" style={{ fontSize: '5cqw' }}>
              {b.thenMax} <ToGlyph size={14} /> {b.nowMax} {tn.unit} estimated max
            </p>
            <p className="tnum mt-1 text-textmut" style={{ fontSize: '4cqw' }}>
              Up {Math.round(b.pctChange * 100)}% {s.year ? 'on January' : 'since then'}
            </p>
          </In>
        </div>
      ),
    });
  }

  const nowPct = strongerPct(tn.now.composite.overallPct);
  const thenPct = strongerPct(tn.then.composite.overallPct);
  slides.push({
    id: 'score',
    bg: BLACK,
    body: (
      <div className="flex h-full flex-col justify-between">
        <In>
          <p className="eyebrow" style={{ fontSize: '3.4cqw' }}>
            Strength Score
          </p>
        </In>
        <div>
          <In i={1}>
            <p className="font-display font-semibold leading-[0.85]" style={{ fontSize: tn.direction === 'flat' ? '22cqw' : '30cqw', letterSpacing: '-0.06em' }}>
              {tn.direction === 'flat' ? tn.now.composite.strengthScore : signed(tn.scoreDelta)}
            </p>
          </In>
          <In i={2}>
            <p className="mt-4 text-text2" style={{ fontSize: '5.4cqw' }}>
              {scoreSentence(tn)}
            </p>
          </In>
        </div>
        <In i={3}>
          <p className="text-text2" style={{ fontSize: '5cqw' }}>
            {nowPct > thenPct
              ? `Stronger than ${nowPct}% of lifters now, up from ${thenPct}%.`
              : `Stronger than ${nowPct}% of lifters.`}
          </p>
          <p className="mt-1 text-textmut" style={{ fontSize: '3.6cqw' }}>
            Adjusted for age and bodyweight
          </p>
        </In>
      </div>
    ),
  });

  if (tn.newClubs.length > 0) {
    slides.push({
      id: 'clubs',
      bg: BLACK,
      body: (
        <div className="flex h-full flex-col justify-between">
          <In>
            <p className="eyebrow" style={{ fontSize: '3.4cqw' }}>
              New this year
            </p>
          </In>
          <div className="flex flex-col items-start gap-3">
            {tn.newClubs.slice(0, 4).map((c, i) => (
              <In key={c} i={i + 1}>
                <span
                  className="font-display inline-block rounded-full font-semibold"
                  style={{ fontSize: '7.4cqw', padding: '1.6cqw 4.4cqw', border: '1px solid rgba(200,169,106,0.6)', color: 'var(--color-gold)', letterSpacing: '-0.03em' }}
                >
                  {c}
                </span>
              </In>
            ))}
          </div>
          <In i={5}>
            <p className="text-text2" style={{ fontSize: '5cqw' }}>
              {tn.newClubs.length === 1 ? 'One club' : `${tn.newClubs.length} clubs`} joined since {s.year ? 'January' : 'then'}.
            </p>
          </In>
        </div>
      ),
    });
  }

  slides.push({
    id: 'now',
    bg: nowA ? typeBlock(nowA.color, nowA.deep) : { background: 'linear-gradient(150deg,#3a3833,#1d1c1a)', color: ON_COLOR },
    body: (
      <div className="flex h-full flex-col justify-between">
        <In>
          <p className="font-semibold uppercase tracking-[0.1em] opacity-75" style={{ fontSize: '3.4cqw' }}>
            Now
          </p>
        </In>
        <div>
          <In i={1}>
            <p style={{ fontSize: '6cqw' }} className="opacity-85">
              {nowA && !tn.typeChanged ? 'You’re still' : 'Now you’re'}
            </p>
          </In>
          <In i={2}>
            <p className="font-display ir-stamp mt-2 font-semibold leading-[0.92]" style={{ fontSize: '15cqw', letterSpacing: '-0.05em', animationDelay: '420ms' }}>
              {nowA ? nowA.name : topLabel(tn.now.composite.overallPct)}
            </p>
          </In>
          {nowA && (
            <In i={3}>
              <p className="mt-3 opacity-85" style={{ fontSize: '5cqw' }}>
                {nowA.tagline}
              </p>
            </In>
          )}
        </div>
        <In i={4} className="flex items-end justify-between">
          <span className="font-display font-semibold leading-none" style={{ fontSize: '8cqw' }}>
            {topLabel(tn.now.composite.overallPct)}
          </span>
          {nowA && <TypeMark signature={nowA.signature} size={44} color={ON_COLOR} style={{ opacity: 0.9 }} />}
        </In>
      </div>
    ),
  });

  slides.push({
    id: 'outro',
    bg: BLACK,
    body: (
      <div className="flex h-full flex-col justify-between">
        <In>
          <Wordmark size={22} />
        </In>
        <div>
          <In i={1}>
            <p className="eyebrow" style={{ fontSize: '3.4cqw', color: 'var(--color-gold)' }}>
              {s.title}
            </p>
          </In>
          <In i={2}>
            <p className="font-display mt-3 font-semibold leading-[0.95]" style={{ fontSize: '12cqw', letterSpacing: '-0.05em' }}>
              {headline(tn)}
            </p>
          </In>
          <In i={3}>
            <p className="mt-4 text-text2" style={{ fontSize: '5cqw' }}>
              {topLabel(tn.now.composite.overallPct)} for your age and bodyweight.
              {tn.direction === 'up' ? ` ${signed(tn.scoreDelta)} Strength Score ${s.year ? 'on the year' : 'since then'}.` : ''}
            </p>
          </In>
        </div>
        <In i={4} className="relative z-20 flex flex-col gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              outro.onClick();
            }}
            className="btn-gold flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-semibold"
          >
            {outro.label}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onReplay();
            }}
            className="h-11 w-full rounded-full text-[15px] font-semibold text-text2 hover:text-text"
          >
            Replay
          </button>
        </In>
      </div>
    ),
  });

  return slides;
}

/**
 * The Wrapped story: one idea per slide, tap to move on, hold to pause, like
 * the stories people already watch. Slides advance on their own (the progress
 * bar's animation drives it) except under reduced motion, where only taps and
 * arrow keys move it.
 */
export function WrappedStory({
  tn,
  season,
  outro,
  onSlide,
}: {
  tn: ThenNow;
  season: Season;
  /** The last slide's one action (share yours, or make your own). */
  outro: Outro;
  onSlide?: (index: number, id: string, total: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0); // bumps on replay so slide 0 re-animates
  const [still] = useState(reducedMotion);
  const slides = useMemo(
    () => buildSlides(tn, season, outro, () => {
      setIdx(0);
      setRun((r) => r + 1);
    }),
    [tn, season, outro],
  );
  const last = slides.length - 1;
  const held = useRef<{ t: number; timer?: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onSlide?.(idx, slides[idx].id, slides.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, run]);

  // Off screen (scrolled past, tab hidden): pause, so nobody misses the reveal.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setPaused(!e.isIntersecting || e.intersectionRatio < 0.5), { threshold: [0, 0.5, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const go = (d: number) => setIdx((i) => Math.max(0, Math.min(last, i + d)));

  const onDown = () => {
    held.current = { t: Date.now() };
    held.current.timer = window.setTimeout(() => setPaused(true), 220);
  };
  const onUp = (dir: number) => {
    const h = held.current;
    held.current = null;
    if (h?.timer) window.clearTimeout(h.timer);
    if (h && Date.now() - h.t < 220) go(dir);
    setPaused(false);
  };

  const slide = slides[idx];

  return (
    <div
      ref={box}
      role="region"
      aria-roledescription="story"
      aria-label={season.title}
      tabIndex={0}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          go(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          go(-1);
        }
      }}
      className="relative mx-auto w-full select-none lg:mx-0 overflow-hidden rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-text"
      style={{
        aspectRatio: '9 / 16',
        maxHeight: 'calc(100svh - 200px)',
        maxWidth: 'min(100%, calc((100svh - 200px) * 9 / 16))',
        containerType: 'inline-size',
        WebkitTouchCallout: 'none',
        boxShadow: '0 0 0 1px #262421, 0 30px 80px -40px rgba(0,0,0,0.8)',
      }}
    >
      <div key={`${slide.id}-${run}`} className="absolute inset-0 flex flex-col" style={{ ...slide.bg, padding: '15cqw 7cqw 8cqw' }} aria-live="polite">
        {slide.body}
      </div>

      {/* Progress: one segment per slide. The running segment's animation ends the slide. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex gap-1 px-3 pt-3">
        {slides.map((s, i) => (
          <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            {i < idx || (i === idx && (still || i === last)) ? (
              <div className="h-full w-full rounded-full bg-white/90" />
            ) : i === idx ? (
              <div
                key={`${idx}-${run}`}
                className="wr-progress h-full rounded-full bg-white/90"
                style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
                onAnimationEnd={() => go(1)}
              />
            ) : null}
          </div>
        ))}
      </div>

      {/* Tap zones: back a third, forward two thirds. Hidden on the last slide so its buttons work. */}
      {idx < last && (
        <div className="absolute inset-0 z-[5] flex">
          <button
            aria-label="Previous slide"
            className="h-full w-1/3 cursor-default"
            onPointerDown={onDown}
            onPointerUp={() => onUp(-1)}
            onPointerLeave={() => held.current && onUp(0)}
            onClick={(e) => e.detail === 0 && go(-1)}
          />
          <button
            aria-label="Next slide"
            className="h-full w-2/3 cursor-default"
            onPointerDown={onDown}
            onPointerUp={() => onUp(1)}
            onPointerLeave={() => held.current && onUp(0)}
            onClick={(e) => e.detail === 0 && go(1)}
          />
        </div>
      )}
      {idx === last && (
        <button aria-label="Previous slide" className="absolute left-0 top-0 z-[5] h-[55%] w-1/3 cursor-default" onClick={() => go(-1)} />
      )}
    </div>
  );
}
