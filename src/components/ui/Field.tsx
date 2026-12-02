import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Field({ label, hint, error, optional, htmlFor, children, className }: { label: ReactNode; hint?: ReactNode; error?: string; optional?: boolean; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2 text-sm font-medium text-ink-900">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-mist-500">Optional</span>}
      </label>
      {children}
      {error ? <p className="text-[13px] font-medium text-red-600">{error}</p> : hint ? <p className="text-[13px] text-mist-500">{hint}</p> : null}
    </div>
  );
}

export const inputBase =
  'block w-full rounded-xl border border-black/[0.12] bg-white px-3.5 text-[15px] text-ink-900 placeholder:text-mist-400 shadow-[0_1px_0_rgba(0,0,0,0.02)] transition focus:border-flame-500 focus:outline-none focus:ring-4 focus:ring-flame-500/15 disabled:bg-mist-50 disabled:text-mist-500';

export function Input({ className, invalid, ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input className={cn(inputBase, 'h-12', invalid && 'border-red-400 focus:border-red-500 focus:ring-red-500/15', className)} aria-invalid={invalid || undefined} {...props} />;
}

export function Textarea({ className, invalid, rows = 4, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea rows={rows} className={cn(inputBase, 'py-2.5 leading-relaxed', invalid && 'border-red-400', className)} aria-invalid={invalid || undefined} {...props} />;
}

export function Select({ options, className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  return (
    <div className="relative">
      <select className={cn(inputBase, 'h-12 appearance-none pr-10', className)} {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" aria-hidden />
    </div>
  );
}

export function Checkbox({ checked, onChange, label, description, id, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; id?: string; className?: string }) {
  return (
    <label htmlFor={id} className={cn('flex cursor-pointer items-start gap-3', className)}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded border-mist-300 accent-flame-500" />
      <span className="text-sm leading-snug">
        <span className="font-medium text-ink-900">{label}</span>
        {description && <span className="mt-0.5 block text-mist-500">{description}</span>}
      </span>
    </label>
  );
}

export function Switch({ checked, onChange, label, description, className }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; description?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      {(label || description) && (
        <div className="text-sm leading-snug">
          {label && <div className="font-medium text-ink-900">{label}</div>}
          {description && <div className="mt-0.5 text-mist-500">{description}</div>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition', checked ? 'bg-flame-500' : 'bg-mist-300')}
      >
        <span className={cn('inline-block h-5 w-5 transform rounded-full bg-white shadow transition', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
        <span className="sr-only">{typeof label === 'string' ? label : 'Toggle'}</span>
      </button>
    </div>
  );
}
