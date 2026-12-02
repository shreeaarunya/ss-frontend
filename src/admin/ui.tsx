import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Phone, Search } from 'lucide-react';
import type { JobStatus, LeadStatus, QuoteStatus, TicketStatus } from '@/types';
import { Badge, type BadgeTone } from '@/components/ui/Feedback';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { cn, telHref, waLink } from '@/lib/utils';

export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-mist-500 hover:text-ink-900">
            <ArrowLeft className="h-4 w-4" />{back.label}
          </Link>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight text-ink-950 sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 text-[15px] text-mist-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Section({ title, description, actions, children, className, bodyClass }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cn('rounded-2xl border border-mist-200 bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-mist-100 px-5 py-4">
          <div>
            {title && <h2 className="font-semibold text-ink-950">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-mist-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn('p-5', bodyClass)}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, sub, icon, children, tone = 'neutral', className }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; children?: ReactNode; tone?: 'neutral' | 'flame'; className?: string }) {
  return (
    <div className={cn('flex flex-col rounded-2xl border p-4 sm:p-5', tone === 'flame' ? 'border-ink-900 bg-ink-950 text-white' : 'border-mist-200 bg-white', className)}>
      <div className="flex items-center justify-between">
        <p className={cn('text-sm font-medium', tone === 'flame' ? 'text-ink-200' : 'text-mist-500')}>{label}</p>
        {icon && <span className={cn('hidden h-8 w-8 shrink-0 place-items-center rounded-lg sm:grid', tone === 'flame' ? 'bg-white/10 text-spark' : 'bg-mist-100 text-ink-700')}>{icon}</span>}
      </div>
      <p className="mt-3 text-[1.6rem] font-semibold leading-none tracking-tight tabular-nums sm:text-[1.85rem]">{value}</p>
      {sub && <p className={cn('mt-2 text-[13px]', tone === 'flame' ? 'text-ink-300' : 'text-mist-500')}>{sub}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: 'left' | 'right' | 'center';
}

export function DataTable<T>({ columns, rows, rowKey, onRowClick, empty = 'Nothing here yet.', className }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; empty?: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-mist-200 bg-white', className)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-mist-50/80">
            <tr className="border-b border-mist-200">
              {columns.map((c) => (
                <th key={c.key} className={cn('whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-mist-500', c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-mist-100">
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn('transition', onRowClick && 'cursor-pointer hover:bg-mist-50')}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3 align-middle', c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <div className="px-6 py-12 text-center text-sm text-mist-500">{empty}</div>}
    </div>
  );
}

export const LEAD_STATUS: Record<LeadStatus, { label: string; tone: BadgeTone }> = {
  new: { label: 'New', tone: 'flame' },
  contacted: { label: 'Contacted', tone: 'blue' },
  visit: { label: 'Site visit', tone: 'violet' },
  quoted: { label: 'Quoted', tone: 'amber' },
  won: { label: 'Won', tone: 'green' },
  lost: { label: 'Lost', tone: 'neutral' },
};

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'amber' },
  accepted: { label: 'Accepted', tone: 'green' },
  declined: { label: 'Declined', tone: 'red' },
};

export const JOB_STATUS: Record<JobStatus, { label: string; tone: BadgeTone }> = {
  scheduled: { label: 'Scheduled', tone: 'blue' },
  'in-progress': { label: 'In progress', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: BadgeTone }> = {
  open: { label: 'Open', tone: 'red' },
  assigned: { label: 'Assigned', tone: 'blue' },
  resolved: { label: 'Resolved', tone: 'green' },
};

export const INVOICE_TONE: Record<string, BadgeTone> = { paid: 'green', 'partly paid': 'amber', unpaid: 'neutral', overdue: 'red' };

export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: BadgeTone }>; value: string }) {
  const m = map[value] ?? { label: value, tone: 'neutral' as BadgeTone };
  return <Badge tone={m.tone} dot>{m.label}</Badge>;
}

export function SearchInput({ value, onChange, placeholder = 'Search' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 w-full rounded-xl border border-mist-200 bg-white pl-9 pr-3 text-sm placeholder:text-mist-400 focus:border-flame-500 focus:outline-none focus:ring-4 focus:ring-flame-500/15" />
    </div>
  );
}

export function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="shrink-0 text-mist-500">{label}</span>
      <span className="min-w-0 text-right font-medium text-ink-900">{children}</span>
    </div>
  );
}

/** Call and WhatsApp icon buttons; `onContact` lets the page log the action. */
export function ContactIcons({ phone, text, onContact }: { phone: string; text?: string; onContact?: (how: 'call' | 'whatsapp') => void }) {
  return (
    <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
      <a href={telHref(phone)} onClick={() => onContact?.('call')} className="grid h-8 w-8 place-items-center rounded-lg text-mist-500 hover:bg-mist-100 hover:text-ink-900" aria-label="Call" title="Call">
        <Phone className="h-4 w-4" />
      </a>
      <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" onClick={() => onContact?.('whatsapp')} className="grid h-8 w-8 place-items-center rounded-lg text-[#15803d] hover:bg-emerald-50" aria-label="WhatsApp" title="WhatsApp">
        <WhatsAppIcon className="h-4 w-4" />
      </a>
    </span>
  );
}

export function NumberInput({ value, onChange, min, step = 1, className, suffix, prefix, ...rest }: { value: number; onChange: (v: number) => void; min?: number; step?: number; className?: string; suffix?: string; prefix?: string; 'aria-label'?: string; id?: string }) {
  return (
    <div className={cn('relative', className)}>
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-mist-400">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        step={step}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        className={cn('h-10 w-full rounded-xl border border-mist-200 bg-white px-3 text-sm tabular-nums focus:border-flame-500 focus:outline-none focus:ring-4 focus:ring-flame-500/15', prefix && 'pl-7', suffix && 'pr-10')}
        {...rest}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-mist-400">{suffix}</span>}
    </div>
  );
}
