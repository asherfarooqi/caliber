import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Scales a fixed-width child (the 392px share card) down to fit narrow phones
 * without reflowing it. The card keeps its exact export geometry — the PNG is
 * rendered from the unscaled node — while a 360px screen sees the whole thing
 * instead of a clipped right edge.
 */
export function FitWidth({ width, children }: { width: number; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const s = Math.min(1, o.clientWidth / width);
      setScale(s);
      setHeight(i.offsetHeight * s);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [width]);

  return (
    <div ref={outer} className="flex w-full items-start justify-center" style={{ height }}>
      <div
        ref={inner}
        style={{
          width,
          flexShrink: 0,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: 'top center',
        }}
      >
        {children}
      </div>
    </div>
  );
}
