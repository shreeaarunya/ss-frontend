import { Fragment, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Search } from 'lucide-react';
import type { JobStatus, LeadStatus, QuoteStatus, TicketStatus } from '@/types';
import { useFeatures } from '@/store/features';
import { Badge, type BadgeTone } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { Input, inputBase } from '@/components/ui/Field';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { useMediaQuery } from '@/lib/hooks';
import { cn, formatINR, isEmail, telHref, waLink } from '@/lib/utils';
import { sendsBy } from './send';

/** Below this width tables are shown as cards, and line editors stack their fields. */
export const useIsPhone = () => !useMediaQuery('(min-width: 640px)');

/**
 * `description` says something about what is on the page and always shows. `hint` explains what the
 * page is for, and is left out on phones to keep the list near the top.
 * `stack` puts the buttons in a full-width grid on phones; the default for pages with a back link.
 */
export function PageHeader({ title, description, hint, actions, back, stack = !!back }: { title: ReactNode; description?: ReactNode; hint?: ReactNode; actions?: ReactNode; back?: { to: string; label: string }; stack?: boolean }) {
  return (
    <div className="mb-5 sm:mb-6">
      {back && (
        <Link to={back.to} className="-ml-1 mb-1 inline-flex h-10 items-center gap-1.5 pr-3 text-[15px] font-medium text-ink-500 hover:text-ink-950 sm:mb-2 sm:h-auto sm:text-sm">
          <ArrowLeft className="h-4 w-4" />{back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3.5 sm:items-end">
        <div className="min-w-0 sm:min-w-[min(100%,20rem)] sm:flex-1">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-ink-950 sm:text-[28px]">{title}</h1>
          {description && <p className="mt-1 text-[15px] leading-snug text-ink-500">{description}</p>}
          {hint && <p className="mt-1 hidden text-[15px] leading-snug text-ink-500 sm:block">{hint}</p>}
        </div>
        {actions && <div className={cn('flex flex-wrap items-center gap-2', stack && 'max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2')}>{actions}</div>}
      </div>
    </div>
  );
}

/** "You have unsaved changes", above the tab bar on phones. */
export function SaveBar({ show, onSave, onDiscard, label = 'Save' }: { show: boolean; onSave: () => void; onDiscard: () => void; label?: string }) {
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-ink-900/[0.08] bg-white/95 backdrop-blur-xl lg:bottom-0 lg:left-64">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <p className="text-[15px] font-medium text-ink-900 sm:text-sm">Unsaved changes</p>
        <div className="flex gap-1.5">
          <Button variant="ghost" onClick={onDiscard}>Discard</Button>
          <Button onClick={onSave}>{label}</Button>
        </div>
      </div>
    </div>
  );
}

/** A titled panel. `bodyClass` replaces the padding around the content, e.g. for a list that runs edge to edge. */
export function Section({ id, title, description, actions, children, className, bodyClass = 'p-4 sm:p-5' }: { id?: string; title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-32 rounded-2xl border border-ink-900/[0.08] bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-ink-900/[0.06] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[16px] font-semibold leading-snug text-ink-950">{title}</h2>}
            {description && <p className="mt-0.5 text-[14px] leading-snug text-ink-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

/** Stat cards: two to a row on phones, with the last one full width when the number is odd. */
export function Stats({ children, cols = 'lg:grid-cols-3' }: { children: ReactNode; cols?: string }) {
  return <div className={cn('mb-5 grid grid-cols-2 gap-3 sm:mb-6 sm:gap-4 max-lg:[&>*:last-child:nth-child(odd)]:col-span-2', cols)}>{children}</div>;
}

export function StatCard({ label, value, sub, icon, children, tone = 'neutral', className }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; children?: ReactNode; tone?: 'neutral' | 'flame'; className?: string }) {
  const dark = tone === 'flame';
  return (
    <div className={cn('flex min-w-0 flex-col rounded-2xl p-4 sm:p-5', dark ? 'bg-ink-900 text-white' : 'border border-ink-900/[0.08] bg-white', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-[14px] font-medium leading-snug', dark ? 'text-ink-200' : 'text-ink-500')}>{label}</p>
        {icon && <span className={cn('hidden h-8 w-8 shrink-0 place-items-center rounded-lg sm:grid', dark ? 'bg-white/10 text-flame-300' : 'bg-mist-100 text-ink-700')}>{icon}</span>}
      </div>
      <p className="mt-2 text-[25px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:mt-3 sm:text-[30px]">{value}</p>
      {sub && <p className={cn('mt-2 text-[13px] leading-snug', dark ? 'text-ink-200' : 'text-ink-500')}>{sub}</p>}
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
  /**
   * Where the column goes on a phone, where every row is a card. `title` and `body` fill the left,
   * `aside` the top right, `meta` (with its header) and `note` (without) the last line, `actions`
   * the bottom right. `hide` is for what only a wide screen has room for.
   */
  phone?: 'title' | 'body' | 'aside' | 'meta' | 'note' | 'actions' | 'hide';
}

function placeOf<T>(c: Column<T>, i: number): NonNullable<Column<T>['phone']> {
  if (c.phone) return c.phone;
  if (i === 0) return 'title';
  if (c.header === '') return 'actions';
  if (c.header === 'Status' || c.align === 'right') return 'aside';
  return i === 1 ? 'body' : 'meta';
}

/** Opens a row with a click, a tap or the Enter key. */
function openable<T>(row: T, onRowClick?: (r: T) => void) {
  if (!onRowClick) return {};
  return {
    tabIndex: 0,
    onClick: () => onRowClick(row),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.target === e.currentTarget) onRowClick(row);
    },
  };
}

function PhoneRows<T>({ columns, rows, rowKey, onRowClick }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void }) {
  const places = columns.map((c, i) => ({ c, place: placeOf(c, i) }));
  const at = (...which: string[]) => places.filter((x) => which.includes(x.place));
  const [title, body, aside, foot, actions] = [at('title'), at('body'), at('aside'), at('meta', 'note'), at('actions')];
  const cells = (list: typeof places, r: T) => list.map(({ c }) => <Fragment key={c.key}>{c.cell(r)}</Fragment>);
  return (
    <ul className="divide-y divide-ink-900/[0.07]">
      {rows.map((r) => (
        <li key={rowKey(r)} {...openable(r, onRowClick)} className={cn('px-4 py-4 text-[15px] leading-snug', onRowClick && 'cursor-pointer active:bg-mist-50')}>
          <div className="flex items-start justify-between gap-3">
            {/* Links in the title get a finger-sized area without taking more room. */}
            <div className="min-w-0 flex-1 [&_a]:-my-2.5 [&_a]:inline-block [&_a]:py-2.5">{cells(title, r)}</div>
            {aside.length > 0 && <div className="flex shrink-0 flex-col items-end gap-1.5">{cells(aside, r)}</div>}
          </div>
          {body.length > 0 && <div className="mt-2">{cells(body, r)}</div>}
          {(foot.length > 0 || actions.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
              {foot.length > 0 && (
                <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-ink-500">
                  {foot.map(({ c, place }) => <div key={c.key} className="flex items-center gap-1.5">{place === 'meta' && <span>{c.header}</span>}<div className={place === 'meta' ? 'text-ink-800' : undefined}>{c.cell(r)}</div></div>)}
                </div>
              )}
              {actions.length > 0 && <div className="ml-auto flex items-center gap-2">{cells(actions, r)}</div>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Rows as a table, or as cards on phones. Long lists open a part at a time, so the page stays quick. */
export function DataTable<T>({ columns, rows, rowKey, onRowClick, empty = 'Nothing here yet.', className }: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; empty?: ReactNode; className?: string }) {
  const phone = useIsPhone();
  const step = phone ? 25 : 100;
  const [parts, setParts] = useState(1);
  const shown = rows.slice(0, parts * step);
  const left = rows.length - shown.length;
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-ink-900/[0.08] bg-white', className)}>
      {phone ? (
        <PhoneRows columns={columns} rows={shown} rowKey={rowKey} onRowClick={onRowClick} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[15px] sm:text-sm">
            <thead className="bg-mist-50/80">
              <tr className="border-b border-ink-900/[0.08]">
                {columns.map((c) => (
                  <th key={c.key} className={cn('whitespace-nowrap px-4 py-3 text-[13px] font-medium text-ink-500', c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-900/[0.06]">
              {shown.map((r) => (
                <tr key={rowKey(r)} {...openable(r, onRowClick)} className={cn('transition', onRowClick && 'cursor-pointer hover:bg-mist-50')}>
                  {columns.map((c, i) => (
                    <td key={c.key} className={cn('px-4 py-3 align-middle', i === 0 && 'min-w-[10.5rem]', c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left', c.className)}>
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {left > 0 && (
        <button type="button" onClick={() => setParts((n) => n + 1)} className="block h-12 w-full border-t border-ink-900/[0.08] text-[15px] font-semibold text-ink-900 hover:bg-mist-50 sm:text-sm">
          Show {Math.min(left, step)} more <span className="font-normal text-ink-500">of {left}</span>
        </button>
      )}
      {rows.length === 0 && <div className="px-6 py-12 text-center text-[15px] text-ink-500 sm:text-sm">{empty}</div>}
    </div>
  );
}

/** The lines of an estimate: a table on wide screens, name and amount with quantity × rate on phones. */
export function PriceLines({ lines }: { lines: { name: string; detail?: string; qty: number; unit: string; rate: number; amount: number }[] }) {
  if (useIsPhone()) {
    return (
      <ul className="divide-y divide-ink-900/[0.07]">
        {lines.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-4 py-3 text-[15px] leading-snug">
            <span className="min-w-0">
              <span className="block text-ink-900">{l.name}</span>
              {l.detail && <span className="mt-0.5 block text-[13px] text-ink-500">{l.detail}</span>}
              <span className="mt-0.5 block text-[13px] tabular-nums text-ink-500">{l.qty} {l.unit} × {formatINR(l.rate)}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatINR(l.amount)}</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <table className="w-full text-[15px] sm:text-sm">
      <thead>
        <tr className="border-b border-ink-900/10 text-left text-[13px] text-ink-500">
          <th className="py-2 font-medium">Item</th>
          <th className="py-2 text-right font-medium">Qty</th>
          <th className="py-2 text-right font-medium">Rate</th>
          <th className="py-2 text-right font-medium">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-ink-900/[0.06]">
        {lines.map((l, i) => (
          <tr key={i}>
            <td className="py-2 pr-3">{l.name}{l.detail && <span className="block text-[13px] text-ink-500">{l.detail}</span>}</td>
            <td className="whitespace-nowrap py-2 text-right tabular-nums">{l.qty} {l.unit}</td>
            <td className="py-2 pl-3 text-right tabular-nums">{formatINR(l.rate)}</td>
            <td className="py-2 pl-3 text-right font-semibold tabular-nums">{formatINR(l.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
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
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
      <input type="search" enterKeyHint="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={cn(inputBase, 'h-12 pl-10 lg:h-10 lg:text-sm')} />
    </div>
  );
}

export function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-[15px] leading-snug sm:py-2 sm:text-sm">
      <span className="shrink-0 text-ink-500">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-ink-900">{children}</span>
    </div>
  );
}

/** Shows the customer's email address and lets the owner add or correct it. */
export function EmailRow({ value, onSave }: { value?: string; onSave: (email: string | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const wrong = !!draft?.trim() && !isEmail(draft);
  if (draft !== null) {
    return (
      <form className="py-2.5" onSubmit={(e) => { e.preventDefault(); if (wrong) return; onSave(draft.trim() || undefined); setDraft(null); }}>
        <label className="mb-1.5 block text-[15px] text-ink-500 sm:text-sm" htmlFor="customer-email">Email</label>
        <span className="flex gap-2">
          <Input id="customer-email" type="email" autoComplete="off" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} invalid={wrong} placeholder="name@example.com" className="min-w-0" />
          <Button type="submit" size="lg" variant="outline" disabled={wrong}>Save</Button>
        </span>
      </form>
    );
  }
  return (
    <KV label="Email">
      {value && <a href={`mailto:${value}`} className="break-all hover:text-flame-700">{value}</a>}
      <button type="button" onClick={() => setDraft(value ?? '')} className={cn('-my-3 inline-flex h-11 items-center font-semibold text-flame-700 hover:underline', value && 'ml-3')}>{value ? 'Change' : 'Add an address'}</button>
    </KV>
  );
}

/** Sends a message. Green with the WhatsApp mark, or an envelope while email does WhatsApp's work. */
export function SendButton({ address, ...props }: Omit<ComponentProps<typeof Button>, 'variant' | 'icon'> & { address?: string }) {
  const byEmail = sendsBy(useFeatures(), address) === 'email';
  return <Button variant={byEmail ? 'primary' : 'whatsapp'} icon={byEmail ? <Mail className="h-4 w-4" /> : <WhatsAppIcon className="h-4 w-4" />} {...props} />;
}

/** Call and WhatsApp icon buttons; `onContact` lets the page log the action. */
export function ContactIcons({ phone, text, onContact }: { phone: string; text?: string; onContact?: (how: 'call' | 'whatsapp') => void }) {
  return (
    <span className="inline-flex gap-2 sm:gap-1" onClick={(e) => e.stopPropagation()}>
      <a href={telHref(phone)} onClick={() => onContact?.('call')} className="grid h-11 w-11 place-items-center rounded-full bg-mist-100 text-ink-800 hover:bg-mist-200 sm:h-9 sm:w-9 sm:bg-transparent sm:text-ink-500 sm:hover:bg-mist-100 sm:hover:text-ink-950" aria-label="Call" title="Call">
        <Phone className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
      </a>
      <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" onClick={() => onContact?.('whatsapp')} className="grid h-11 w-11 place-items-center rounded-full bg-emerald-50 text-[#15803d] hover:bg-emerald-100 sm:h-9 sm:w-9 sm:bg-transparent sm:hover:bg-emerald-50" aria-label="WhatsApp" title="WhatsApp">
        <WhatsAppIcon className="h-[19px] w-[19px] sm:h-4 sm:w-4" />
      </a>
    </span>
  );
}

/** A number field. Tapping it selects what is there, so the new number replaces the old one. */
export function NumberInput({ value, onChange, min, step = 1, className, suffix, prefix, small, ...rest }: { value: number; onChange: (v: number) => void; min?: number; step?: number; className?: string; suffix?: string; prefix?: string; small?: boolean; 'aria-label'?: string; id?: string }) {
  return (
    <div className={cn('relative', className)}>
      {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-ink-500">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        step={step}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        className={cn(inputBase, 'tabular-nums', small ? 'h-11 lg:h-10 lg:text-sm' : 'h-12', prefix && 'pl-8', suffix && (suffix.length > 2 ? 'pr-14' : 'pr-10'))}
        {...rest}
      />
      {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[15px] text-ink-500">{suffix}</span>}
    </div>
  );
}
