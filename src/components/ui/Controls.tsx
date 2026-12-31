import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { cn, clamp } from '@/lib/utils';

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label, size = 'md' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; size?: 'sm' | 'md' }) {
  const btn = cn(
    'grid place-items-center rounded-full border border-black/[0.1] bg-white text-ink-800 transition hover:border-flame-300 hover:text-flame-600 disabled:opacity-40 disabled:hover:border-mist-200 disabled:hover:text-ink-800',
    size === 'sm' ? 'h-10 w-10 lg:h-8 lg:w-8' : 'h-11 w-11',
  );
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(clamp(value - step, min, max))} disabled={value <= min} aria-label={`Fewer ${label}`}>
        <Minus className="h-4 w-4" />
      </button>
      <output aria-live="polite" className={cn('min-w-[2.25rem] text-center font-semibold tabular-nums text-ink-900', size === 'sm' ? 'text-sm' : 'text-lg')}>
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(clamp(value + step, min, max))} disabled={value >= max} aria-label={`More ${label}`}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/** A range slider with the chosen part filled in. Pair it with the value shown in text nearby. */
export function Slider({ value, onChange, min, max, step = 1, label, valueText, className }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; label: string; valueText?: string; className?: string }) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
      aria-valuetext={valueText}
      className={cn('slider', className)}
      style={{ '--fill': `${((value - min) / Math.max(1, max - min)) * 100}%` } as CSSProperties}
    />
  );
}

export interface SegOption<T> {
  value: T;
  label: ReactNode;
  hint?: ReactNode;
}

export function Segmented<T extends string | number>({ value, onChange, options, size = 'md', full, className, ariaLabel }: { value: T; onChange: (v: T) => void; options: SegOption<T>[]; size?: 'sm' | 'md'; full?: boolean; className?: string; ariaLabel?: string }) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('inline-flex rounded-full bg-ink-900/[0.06] p-1', full && 'flex w-full', className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex-1 rounded-full px-3 font-medium transition sm:px-3.5',
              size === 'sm' ? 'min-h-[38px] py-1 text-[14px] lg:min-h-[32px] lg:text-[13px]' : 'min-h-[42px] py-1.5 text-[15px] sm:text-sm lg:min-h-[36px]',
              active ? 'bg-white text-ink-950 shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'text-ink-600 hover:text-ink-950',
            )}
          >
            <span className={cn('block', !full && 'whitespace-nowrap')}>{o.label}</span>
            {o.hint && <span className="block text-[12px] font-medium text-ink-500">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function OptionCard({ selected, onClick, icon, title, description, badge, className, children }: { selected: boolean; onClick: () => void; icon?: ReactNode; title: ReactNode; description?: ReactNode; badge?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'group relative flex w-full items-start gap-3 rounded-[20px] border bg-white p-4 text-left transition',
        selected ? 'border-flame-500 shadow-[0_0_0_4px_rgb(var(--accent-500)/0.14)]' : 'border-black/[0.09] hover:border-black/20',
        className,
      )}
    >
      {icon && <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl transition', selected ? 'bg-flame-500 text-ink-950' : 'bg-mist-100 text-ink-800 group-hover:bg-mist-200')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-semibold text-ink-900">{title}</span>
          {badge}
        </span>
        {description && <span className="mt-0.5 block text-sm leading-snug text-ink-500">{description}</span>}
        {children}
      </span>
      <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition', selected ? 'border-flame-500 bg-flame-500 text-ink-950' : 'border-mist-300 bg-white text-transparent')}>
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    </button>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  // On phones the row scrolls sideways: the chosen tab is brought into view.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>('[aria-selected=true]');
    if (row.current && chosen) row.current.scrollTo({ left: chosen.offsetLeft - (row.current.clientWidth - chosen.offsetWidth) / 2 });
  }, [value]);
  return (
    <div ref={row} className={cn('scrollbar-none relative mx-[calc(var(--gutter)*-1)] flex gap-1.5 overflow-x-auto px-[var(--gutter)] sm:mx-0 sm:px-0', className)} role="tablist">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn('inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition lg:min-h-[38px] lg:text-sm', active ? 'bg-ink-900 text-white' : 'bg-white text-ink-700 ring-1 ring-inset ring-ink-900/[0.09] hover:text-ink-950 hover:ring-ink-900/25')}
          >
            {it.label}
            {it.count !== undefined && <span className={cn('rounded-full px-1.5 text-[12px] tabular-nums', active ? 'bg-white/20' : 'bg-mist-200 text-ink-700')}>{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[14px] font-medium transition lg:min-h-[34px] lg:px-3 lg:text-[13px]',
        active ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-900/[0.12] bg-white text-ink-700 hover:border-ink-900/30 hover:text-ink-950',
        className,
      )}
    >
      {children}
    </button>
  );
}
