import type { CSSProperties } from 'react';
import { APP_NAME } from '../config';

/** The five competition plate colours, heaviest first (IWF 25 · 20 · 15 · 10 · 5). */
export const PLATES = ['#D7262E', '#1D4FC4', '#F0C02F', '#1E8A4C', '#E9E8E3'] as const;

/**
 * The plate mark: five bumper plates side-on, heaviest first, in their
 * competition colours. Caliber's logo mark.
 */
export function PlateMark({ size = 20, mono }: { size?: number; mono?: string }) {
  const hs = [1, 1, 0.78, 0.6, 0.44];
  const w = Math.max(3, Math.round(size * 0.2));
  return (
    <span aria-hidden="true" className="inline-flex items-center" style={{ gap: Math.max(1, Math.round(size / 10)), height: size }}>
      {PLATES.map((c, i) => (
        <i key={c} style={{ display: 'block', width: w, height: Math.round(size * hs[i]), background: mono ?? c, borderRadius: 1 }} />
      ))}
    </span>
  );
}

/**
 * The wordmark: the plate mark and CALIBER in condensed caps.
 * `size` is the cap height-ish font size, as before.
 */
export function Wordmark({ size = 22, className = '', ink, mark = true }: { size?: number; className?: string; ink?: string; mark?: boolean }) {
  return (
    <span
      className={'inline-flex items-center leading-none ' + className}
      style={{ gap: Math.round(size * 0.38), color: ink ?? 'var(--color-text)' }}
    >
      {mark && <PlateMark size={Math.round(size * 0.82)} mono={ink && ink !== 'var(--color-text)' ? ink : undefined} />}
      <span style={{ fontSize: size, fontStretch: '72%', fontWeight: 850, letterSpacing: '0.01em', textTransform: 'uppercase' }}>
        {APP_NAME}
      </span>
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

/** Default text colour on a dark plate. */
export const ON_COLOR = '#FFFFFF';
const INK = '#0C0C0C';

/** Ink or white, whichever reads on this plate colour. */
export function onColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // Contrast against white vs against ink: pick the larger.
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0545 ? ON_COLOR : INK;
}

/** The colour block: flat plate colour, nothing else. `_deep` kept for call sites. */
export function typeBlock(color: string, _deep?: string): CSSProperties {
  return { background: color, color: onColor(color) };
}

/** #RRGGBB + alpha → rgba() string. */
export function hexA(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
