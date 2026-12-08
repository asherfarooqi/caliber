import type { CSSProperties } from 'react';
import { APP_NAME } from '../config';

/**
 * The wordmark: lowercase, tight, bone, with a champagne full stop.
 */
export function Wordmark({ size = 22, className = '', ink }: { size?: number; className?: string; ink?: string }) {
  return (
    <span
      className={'font-display inline-block font-bold leading-none ' + className}
      style={{ fontSize: size, letterSpacing: '-0.045em', color: ink ?? 'var(--color-text)' }}
    >
      {APP_NAME.toLowerCase()}
      <span style={{ color: 'var(--color-gold)' }}>.</span>
    </span>
  );
}

/**
 * A lifter type's mark: four bars for press · bench · squat · deadlift, at the
 * type's signature heights. The icon is the shape of the type, so the set
 * reads as one system instead of ten arbitrary glyphs.
 */
export function TypeMark({
  signature,
  size = 28,
  color = 'currentColor',
  style,
  title,
}: {
  signature: readonly number[];
  size?: number;
  color?: string;
  style?: CSSProperties;
  title?: string;
}) {
  const bars = signature.length;
  const gap = 2;
  const w = (24 - gap * (bars - 1)) / bars;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={style}
    >
      {signature.map((v, i) => {
        const h = Math.max(2, (Math.min(9, v) / 9) * 24);
        return <rect key={i} x={i * (w + gap)} y={24 - h} width={w} height={h} rx={1} fill={color} />;
      })}
    </svg>
  );
}

/** Text colour on a type colour block (all type colours are deep jewel tones). */
export const ON_COLOR = '#F4F0E8';

/** The colour block: a jewel-tone gradient with a soft top highlight. */
export function typeBlock(color: string, deep: string): CSSProperties {
  return {
    background: `linear-gradient(150deg, ${color} 0%, ${deep} 100%)`,
    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
    color: ON_COLOR,
  };
}

/** #RRGGBB + alpha → rgba() string. */
export function hexA(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
