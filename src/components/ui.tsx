import { useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

/* ------------------------------- Step scaffolding ----------------------------- */

export function StepShell({
  kicker,
  title,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="ir-fade-up flex flex-col">
      <p className="eyebrow">{kicker}</p>
      <h1 className="font-display mt-2 text-[46px] font-extrabold uppercase leading-[0.9] text-text">{title}</h1>
      {subtitle && <p className="mt-3 text-[15px] leading-relaxed text-text2">{subtitle}</p>}
      <div className="mt-7">{children}</div>
    </div>
  );
}

/* --------------------------------- Buttons ----------------------------------- */

export const primaryCls =
  'inline-flex w-full items-center justify-center rounded-full bg-accent px-6 text-[16px] font-semibold text-ink ' +
  'transition-colors hover:bg-accent-dim disabled:cursor-not-allowed disabled:bg-raised disabled:text-textmut';

export const secondaryCls =
  'inline-flex items-center justify-center rounded-full border border-line px-5 text-[15px] font-semibold text-text ' +
  'transition-colors hover:border-textmut disabled:opacity-50';

export function PrimaryButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} className={primaryCls + ' ' + (props.className ?? '')} style={{ minHeight: 54, ...props.style }}>
      {children}
    </button>
  );
}

export function GhostButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} className={secondaryCls + ' h-[54px] ' + (props.className ?? '')}>
      {children}
    </button>
  );
}

/* ----------------------------- Segmented control ------------------------------ */

export interface SegOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** Radio group as buttons. Arrow keys move the selection, like native radios. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  columns,
  ariaLabel,
  compact = false,
}: {
  options: SegOption<T>[];
  value: T | null;
  onChange: (v: T) => void;
  columns?: number;
  ariaLabel: string;
  compact?: boolean;
}) {
  const cols = columns ?? options.length;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIdx = options.findIndex((o) => o.value === value);

  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {options.map((opt, i) => {
        const selected = opt.value === value;
        const focusable = selected || (selectedIdx === -1 && i === 0);
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            aria-checked={selected}
            tabIndex={focusable ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            onClick={() => onChange(opt.value)}
            className={
              (compact
                ? 'flex min-h-[66px] flex-col items-center justify-center rounded-2xl border px-2 '
                : 'flex min-h-[56px] flex-col items-center justify-center rounded-2xl border px-3 py-3 ') +
              'text-center transition-colors ' +
              (selected
                ? 'border-accent bg-accent text-ink'
                : 'border-line bg-raised text-text2 hover:border-textmut hover:text-text')
            }
          >
            <span className="text-[16px] font-semibold leading-tight">{opt.label}</span>
            {opt.hint && (
              <span className={'mt-1 text-[11px] leading-snug ' + (selected ? 'text-ink/70' : 'text-textmut')}>{opt.hint}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Big number input --------------------------- */

export function BigNumberInput({
  value,
  onChange,
  unit,
  placeholder,
  autoFocus,
  ariaLabel,
  invalid = false,
  onBlur,
  inputMode = 'decimal',
  showUnit = true,
}: {
  value: string;
  onChange: (v: string) => void;
  unit?: string;
  placeholder?: string;
  autoFocus?: boolean;
  ariaLabel: string;
  invalid?: boolean;
  onBlur?: () => void;
  inputMode?: 'decimal' | 'numeric';
  showUnit?: boolean;
}) {
  return (
    <div
      className={
        'flex items-center rounded-2xl border bg-raised px-5 transition-colors focus-within:border-text ' +
        (invalid ? 'border-signal' : 'border-line')
      }
    >
      <input
        type="number"
        inputMode={inputMode}
        min={0}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onBlur={onBlur}
        onWheel={(e) => (e.target as HTMLInputElement).blur()}
        onChange={(e) => onChange(e.target.value)}
        className="font-display w-full min-w-0 bg-transparent py-3 text-[44px] font-bold leading-none text-text outline-none placeholder:text-textmut/30"
      />
      {unit && showUnit && <span className="ml-2 shrink-0 text-[15px] font-semibold uppercase text-textmut">{unit}</span>}
    </div>
  );
}

/** Small uppercase field label. */
export function FieldLabel({ children, id, htmlFor }: { children: ReactNode; id?: string; htmlFor?: string }) {
  return (
    <label id={id} htmlFor={htmlFor} className="eyebrow mb-2 block">
      {children}
    </label>
  );
}
