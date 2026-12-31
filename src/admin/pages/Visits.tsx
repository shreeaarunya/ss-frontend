import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { addDays, cn, dayKey, formatDate, formatDay } from '@/lib/utils';
import { SERVICE_SHORT } from '@/lib/pricing/defaults';
import { Button } from '@/components/ui/Button';
import { DataTable, PageHeader, useIsPhone } from '../ui';

export default function Visits() {
  useTitle('Site visits');
  const leads = useDB((s) => s.leads);
  const jobs = useDB((s) => s.jobs);
  const settings = useDB((s) => s.settings);
  const nav = useNavigate();
  const [offset, setOffset] = useState(0);
  const monday = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
    return d;
  }, [offset]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const today = dayKey();

  type Ev = { id: string; kind: 'visit' | 'job'; date: string; slot: string; title: string; sub: string; to: string; done: boolean };
  const events: Ev[] = [
    ...leads.filter((l) => l.visit && l.visit.status !== 'cancelled').map((l) => ({ id: l.id, kind: 'visit' as const, date: l.visit!.date, slot: l.visit!.slot, title: l.name, sub: `${SERVICE_SHORT[l.service]} · ${l.area}`, to: `/admin/enquiries/${l.id}`, done: l.visit!.status === 'done' })),
    ...jobs.filter((j) => j.status !== 'cancelled').map((j) => ({ id: j.id, kind: 'job' as const, date: j.date, slot: j.slot, title: j.title, sub: `${j.customer.name} · ${j.technician}`, to: `/admin/jobs/${j.id}`, done: j.status === 'completed' })),
  ];
  const phone = useIsPhone();
  // Bookings keep the time they were made for, even after the visit times in Settings change.
  const inWeek = events.filter((e) => e.date >= dayKey(days[0]) && e.date <= dayKey(days[6]));
  const slots = [...new Set([...settings.slots, ...inWeek.map((e) => e.slot)])];
  const upcoming = events.filter((e) => e.date >= today && !e.done).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));

  return (
    <>
      <PageHeader title="Site visits and jobs" hint="Customers pick open slots from their link; booked slots disappear for others." />
      <div className="rounded-2xl border border-ink-900/[0.1] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-ink-900/[0.07] px-4 py-2.5 sm:px-5">
          <p className="font-semibold">{formatDate(days[0], false)} – {formatDate(days[6])}</p>
          <div className="-mr-2 flex items-center sm:gap-1">
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>This week</Button>
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset((o) => o + 1)} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
        {phone ? (
          <ul className="divide-y divide-ink-900/[0.07]">
            {days.map((d) => {
              const k = dayKey(d);
              const here = inWeek.filter((e) => e.date === k).sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot));
              return (
                <li key={k} className={cn('flex gap-4 px-4 py-3', k === today && 'bg-flame-50')}>
                  <div className="w-10 shrink-0 text-center">
                    <p className="text-[13px] font-medium text-ink-500">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</p>
                    <p className={cn('text-[20px] font-semibold leading-tight', k === today ? 'text-flame-700' : 'text-ink-950')}>{d.getDate()}</p>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2 self-center">
                    {here.length === 0 && <p className="text-[15px] text-ink-500">{settings.closedDays.includes(d.getDay()) ? 'Closed' : 'Nothing booked'}</p>}
                    {here.map((e) => (
                      <Link key={e.kind + e.id} to={e.to} className={cn('block rounded-xl px-3.5 py-2.5', e.kind === 'job' ? 'bg-ink-900 text-white' : 'bg-flame-100 text-ink-950', e.done && 'opacity-60')}>
                        <span className="flex items-center gap-1.5 text-[15px] font-semibold">{e.kind === 'job' && <Wrench className="h-3.5 w-3.5 shrink-0 text-flame-300" />}<span className="truncate">{e.title}</span></span>
                        <span className={cn('mt-0.5 block truncate text-[14px]', e.kind === 'job' ? 'text-ink-200' : 'text-ink-700')}>{e.slot} · {e.sub}</span>
                      </Link>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
        <div className="overflow-x-auto">
          <div className="grid min-w-[860px] grid-cols-[90px_repeat(7,minmax(0,1fr))]">
            <div className="border-b border-r border-ink-900/[0.07]" />
            {days.map((d) => (
              <div key={dayKey(d)} className={cn('border-b border-r border-ink-900/[0.07] px-3 py-2.5 text-center last:border-r-0', dayKey(d) === today && 'bg-flame-50')}>
                <p className="text-[13px] font-medium text-ink-500">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</p>
                <p className={cn('text-lg font-bold', dayKey(d) === today ? 'text-flame-700' : 'text-ink-900')}>{d.getDate()}</p>
                {settings.closedDays.includes(d.getDay()) && <p className="text-[12px] text-ink-500">Closed</p>}
              </div>
            ))}
            {slots.map((slot) => (
              <div key={slot} className="contents">
                <div className="border-b border-r border-ink-900/[0.07] px-3 py-3 text-[13px] font-semibold text-ink-500">{slot}</div>
                {days.map((d) => {
                  const k = dayKey(d);
                  const here = events.filter((e) => e.date === k && e.slot === slot);
                  return (
                    <div key={k + slot} className={cn('min-h-[78px] space-y-1.5 border-b border-r border-ink-900/[0.07] p-1.5 last:border-r-0', settings.closedDays.includes(d.getDay()) && 'bg-mist-50')}>
                      {here.map((e) => (
                        <Link key={e.kind + e.id} to={e.to} className={cn('block rounded-lg px-2 py-1.5 text-[13px] transition hover:brightness-95', e.kind === 'job' ? 'bg-ink-900 text-white' : 'bg-flame-100 text-flame-900', e.done && 'opacity-50')}>
                          <span className="flex items-center gap-1 font-semibold">{e.kind === 'job' && <Wrench className="h-3 w-3 text-flame-300" />}<span className="truncate">{e.title}</span></span>
                          <span className={cn('block truncate', e.kind === 'job' ? 'text-ink-300' : 'text-flame-800')}>{e.sub}</span>
                        </Link>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        )}
      </div>
      <div className="mt-3 flex gap-4 text-[13px] text-ink-500">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-flame-100" />Site visit</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-ink-900" />Job</span>
      </div>
      <h2 className="mb-3 mt-8 font-semibold">Coming up</h2>
      <DataTable
        rows={upcoming}
        rowKey={(e) => e.kind + e.id}
        onRowClick={(e) => nav(e.to)}
        empty="Nothing booked yet."
        columns={[
          { key: 'd', header: 'When', phone: 'body', cell: (e) => <span className="whitespace-nowrap font-semibold">{formatDay(e.date)} · {e.slot}</span> },
          { key: 'k', header: 'Type', phone: 'aside', cell: (e) => <span className={cn('rounded-full px-2 py-0.5 text-[13px] font-semibold', e.kind === 'job' ? 'bg-ink-900 text-white' : 'bg-flame-100 text-flame-800')}>{e.kind === 'job' ? 'Job' : 'Site visit'}</span> },
          { key: 't', header: 'For', phone: 'title', cell: (e) => <Link to={e.to} className="font-medium hover:text-flame-700 max-sm:font-semibold">{e.title}</Link> },
          { key: 's', header: 'Details', phone: 'note', cell: (e) => <span className="text-ink-600">{e.sub}</span> },
        ]}
      />
    </>
  );
}
