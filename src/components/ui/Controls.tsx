import type { CSSProperties, ReactNode } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { cn, clamp } from '@/lib/utils';

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label, size = 'md' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; size?: 'sm' | 'md' }) {
  const btn = cn(
    'grid place-items-center rounded-full border border-black/[0.1] bg-white text-ink-800 transition hover:border-flame-300 hover:text-flame-600 disabled:opacity-40 disabled:hover:border-mist-200 disabled:hover:text-ink-800',
    size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
  );
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(clamp(value - step, min, max))} disabled={value <= min} aria-label={`Fewer ${label}`}>
        <Minus className="h-4 w-4" />
      </button>
      <output aria-live="polite" className={cn('min-w-[2.5rem] text-center font-semibold tabular-nums text-ink-900', size === 'sm' ? 'text-sm' : 'text-lg')}>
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
              'flex-1 rounded-full px-3.5 font-medium transition',
              size === 'sm' ? 'py-1.5 text-[13px]' : 'py-2 text-sm',
              active ? 'bg-white text-ink-950 shadow-[0_1px_3px_rgba(0,0,0,0.12)]' : 'text-mist-600 hover:text-ink-900',
            )}
          >
            <span className={cn('block', !full && 'whitespace-nowrap')}>{o.label}</span>
            {o.hint && <span className="block text-[11px] font-medium text-mist-500">{o.hint}</span>}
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
      {icon && <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl transition', selected ? 'bg-flame-500 text-white' : 'bg-mist-100 text-ink-800 group-hover:bg-mist-200')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-semibold text-ink-900">{title}</span>
          {badge}
        </span>
        {description && <span className="mt-0.5 block text-sm leading-snug text-mist-500">{description}</span>}
        {children}
      </span>
      <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition', selected ? 'border-flame-500 bg-flame-500 text-white' : 'border-mist-300 bg-white text-transparent')}>
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    </button>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={cn('-mx-1 flex gap-1 overflow-x-auto px-1 pb-1', className)} role="tablist">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn('inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition', active ? 'bg-ink-950 text-white' : 'text-mist-600 hover:bg-ink-900/[0.06] hover:text-ink-900')}
          >
            {it.label}
            {it.count !== undefined && <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', active ? 'bg-white/20' : 'bg-mist-200 text-mist-700')}>{it.count}</span>}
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
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition',
        active ? 'border-ink-950 bg-ink-950 text-white' : 'border-black/[0.1] bg-white text-mist-700 hover:border-black/25 hover:text-ink-900',
        className,
      )}
    >
      {children}
    </button>
  );
}
