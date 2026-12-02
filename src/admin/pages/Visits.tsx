import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Wrench } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { addDays, cn, dayKey, formatDate, formatDay } from '@/lib/utils';
import { SERVICE_SHORT } from '@/lib/pricing/defaults';
import { Button } from '@/components/ui/Button';
import { DataTable, PageHeader } from '../ui';

export default function Visits() {
  useTitle('Site visits');
  const leads = useDB((s) => s.leads);
  const jobs = useDB((s) => s.jobs);
  const settings = useDB((s) => s.settings);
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
  const upcoming = events.filter((e) => e.date >= today && !e.done).sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));

  return (
    <>
      <PageHeader title="Site visits and jobs" description="Customers pick open slots from their link; booked slots disappear for others." />
      <div className="rounded-2xl border border-mist-200 bg-white">
        <div className="flex items-center justify-between border-b border-mist-100 px-5 py-3">
          <p className="font-semibold">{formatDate(days[0], false)} – {formatDate(days[6])}</p>
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>This week</Button>
            <Button size="icon-sm" variant="ghost" onClick={() => setOffset((o) => o + 1)} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[860px] grid-cols-[90px_repeat(7,minmax(0,1fr))]">
            <div className="border-b border-r border-mist-100" />
            {days.map((d) => (
              <div key={dayKey(d)} className={cn('border-b border-r border-mist-100 px-3 py-2.5 text-center last:border-r-0', dayKey(d) === today && 'bg-flame-50')}>
                <p className="text-xs font-semibold uppercase text-mist-500">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</p>
                <p className={cn('text-lg font-bold', dayKey(d) === today ? 'text-flame-600' : 'text-ink-900')}>{d.getDate()}</p>
                {settings.closedDays.includes(d.getDay()) && <p className="text-[11px] text-mist-400">Closed</p>}
              </div>
            ))}
            {settings.slots.map((slot) => (
              <div key={slot} className="contents">
                <div className="border-b border-r border-mist-100 px-3 py-3 text-xs font-semibold text-mist-500">{slot}</div>
                {days.map((d) => {
                  const k = dayKey(d);
                  const here = events.filter((e) => e.date === k && e.slot === slot);
                  return (
                    <div key={k + slot} className={cn('min-h-[78px] space-y-1.5 border-b border-r border-mist-100 p-1.5 last:border-r-0', settings.closedDays.includes(d.getDay()) && 'bg-mist-50')}>
                      {here.map((e) => (
                        <Link key={e.kind + e.id} to={e.to} className={cn('block rounded-lg px-2 py-1.5 text-xs transition hover:brightness-95', e.kind === 'job' ? 'bg-ink-950 text-white' : 'bg-flame-100 text-flame-900', e.done && 'opacity-50')}>
                          <span className="flex items-center gap-1 font-semibold">{e.kind === 'job' && <Wrench className="h-3 w-3 text-spark" />}<span className="truncate">{e.title}</span></span>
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
      </div>
      <div className="mt-3 flex gap-4 text-xs text-mist-500">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-flame-100" />Site visit</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-ink-950" />Job</span>
      </div>
      <h2 className="mb-3 mt-8 font-semibold">Coming up</h2>
      <DataTable
        rows={upcoming}
        rowKey={(e) => e.kind + e.id}
        empty="Nothing booked yet."
        columns={[
          { key: 'd', header: 'When', cell: (e) => <span className="whitespace-nowrap font-semibold">{formatDay(e.date)} · {e.slot}</span> },
          { key: 'k', header: 'Type', cell: (e) => <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', e.kind === 'job' ? 'bg-ink-950 text-white' : 'bg-flame-100 text-flame-800')}>{e.kind === 'job' ? 'Job' : 'Site visit'}</span> },
          { key: 't', header: 'For', cell: (e) => <Link to={e.to} className="font-medium hover:text-flame-600">{e.title}</Link> },
          { key: 's', header: 'Details', cell: (e) => <span className="text-mist-600">{e.sub}</span> },
        ]}
      />
    </>
  );
}
