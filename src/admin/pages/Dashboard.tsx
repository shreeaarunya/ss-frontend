import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, ChevronRight, IndianRupee, Inbox, Percent, Plus, Send, TrendingUp, Wrench } from 'lucide-react';
import type { LeadSource, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, cn, dayKey, formatClock, formatDay, formatPhone, greeting, isEmail, normalizePhone, timeAgo } from '@/lib/utils';
import { attentionItems, conversionRate, funnel, leadValue, pipelineValue, summaryNumbers, weeklyEnquiries, wonInDays, SOURCE_LABELS } from '@/lib/insights';
import { dailySummaryNotice } from '@/lib/messages';
import { SERVICE_SHORT } from '@/lib/pricing/defaults';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { PREVIEW } from '@/lib/config';
import { LaunchChecklist } from '../LaunchChecklist';
import { BarChart, Funnel, inr, Sparkline } from '../charts';
import { ContactIcons, DataTable, LEAD_STATUS, PageHeader, Section, StatCard, StatusBadge } from '../ui';

const TONE_DOT = { red: 'bg-red-500', amber: 'bg-amber-500', green: 'bg-emerald-500', blue: 'bg-sky-500' } as const;

export function AddEnquiryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const areas = useDB((s) => s.areas);
  const add = useDB((s) => s.addManualLead);
  const nav = useNavigate();
  const byEmail = emailFirst(useFeatures());
  const [f, setF] = useState({ name: '', phone: '', email: '', area: '', service: 'cctv' as ServiceId, source: 'phone' as LeadSource, message: '' });
  const [err, setErr] = useState('');
  const save = () => {
    const phone = normalizePhone(f.phone);
    if (!f.name.trim() || !phone || !f.area) return setErr('Name, a 10-digit mobile number and area are needed.');
    if (f.email.trim() && !isEmail(f.email)) return setErr('Check the email address.');
    const lead = add({ ...f, phone });
    onClose();
    toast({ title: 'Enquiry added', description: lead.ref });
    nav(`/admin/enquiries/${lead.id}`);
  };
  return (
    <Modal open={open} onClose={onClose} title="Add an enquiry" description="For calls, walk-ins and messages that didn’t come through the website." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save}>Add enquiry</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="ae-n"><Input id="ae-n" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Mobile" htmlFor="ae-p"><Input id="ae-p" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Service" htmlFor="ae-s"><Select id="ae-s" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security' }]} /></Field>
        <Field label="Came from" htmlFor="ae-src"><Select id="ae-src" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as LeadSource })} options={(['phone', 'walk-in', 'whatsapp', 'instagram', 'referral', 'google', 'facebook'] as LeadSource[]).map((s) => ({ value: s, label: SOURCE_LABELS[s] }))} /></Field>
        <Field label="Email" htmlFor="ae-e" optional hint={byEmail ? 'Their quotation and updates go here.' : undefined}><Input id="ae-e" type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Area" htmlFor="ae-a"><AreaPicker id="ae-a" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} /></Field>
        <Field className="sm:col-span-2" label="Notes" htmlFor="ae-m" optional><Textarea id="ae-m" rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
      </div>
      {err && <p className="mt-3 text-[15px] sm:text-sm font-medium text-red-600">{err}</p>}
    </Modal>
  );
}

export default function Dashboard() {
  useTitle('Dashboard');
  const state = useDB();
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  const s = state.settings;
  const now = new Date();

  const items = useMemo(() => attentionItems(state), [state]);
  const weeks = useMemo(() => weeklyEnquiries(state.leads, 12), [state.leads]);
  const daily = useMemo(() => {
    const days: number[] = [];
    for (let i = 13; i >= 0; i--) {
      const k = dayKey(addDays(now, -i));
      days.push(state.leads.filter((l) => dayKey(l.createdAt) === k).length);
    }
    return days;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.leads]);
  const last7 = state.leads.filter((l) => Date.now() - new Date(l.createdAt).getTime() < 7 * 86400000).length;
  const prev7 = state.leads.filter((l) => { const d = Date.now() - new Date(l.createdAt).getTime(); return d >= 7 * 86400000 && d < 14 * 86400000; }).length;
  const pipeline = pipelineValue(state);
  const won = wonInDays(state, 30, now);
  const conv = conversionRate(state, 90, now);
  const stages = funnel(state, 90, now);
  const summary = dailySummaryNotice(summaryNumbers(state, now), s, now).body;

  const today = dayKey(now);
  const tomorrow = dayKey(addDays(now, 1));
  const schedule = [
    ...state.leads.filter((l) => l.visit?.status === 'booked' && (l.visit.date === today || l.visit.date === tomorrow)).map((l) => ({ id: l.id, kind: 'Site visit', date: l.visit!.date, slot: l.visit!.slot, title: l.name, sub: `${l.area} · ${SERVICE_SHORT[l.service]}`, to: `/admin/enquiries/${l.id}` })),
    ...state.jobs.filter((j) => (j.date === today || j.date === tomorrow) && j.status !== 'completed' && j.status !== 'cancelled').map((j) => ({ id: j.id, kind: 'Job', date: j.date, slot: j.slot, title: j.title, sub: `${j.customer.name} · ${j.technician}`, to: `/admin/jobs/${j.id}` })),
  ].sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));

  return (
    <>
      <PageHeader
        stack
        title={`${greeting(now)}, ${s.ownerName.split(' ')[0]}`}
        description={`${formatDay(now)} · ${items.length ? `${items.length} things need your attention` : 'Nothing urgent right now'}`}
        actions={
          <>
            <Button variant="outline" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add enquiry</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => { const q = state.createQuote(); nav(`/admin/quotes/${q.id}`); }}>New quotation</Button>
          </>
        }
      />

      {!PREVIEW && <LaunchChecklist />}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard className="col-span-2 sm:col-span-1" tone="flame" label="Enquiries, last 7 days" value={last7} icon={<Inbox className="h-4 w-4" />} sub={prev7 ? `${last7 >= prev7 ? '+' : ''}${last7 - prev7} vs the week before` : 'Daily, last 14 days'}>
          <Sparkline values={daily} light />
        </StatCard>
        <StatCard label="Open pipeline" value={inr(pipeline)} icon={<TrendingUp className="h-4 w-4" />} sub="Estimates and quotes still in play" />
        <StatCard label="Won, last 30 days" value={inr(won)} icon={<IndianRupee className="h-4 w-4" />} sub="Accepted quotations, incl. GST" />
        <StatCard className="max-sm:col-span-2" label="Win rate, 90 days" value={`${Math.round(conv * 100)}%`} icon={<Percent className="h-4 w-4" />} sub="Of enquiries that closed, won or lost" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Section title="Needs your attention" description="Calls to make, visits, follow-ups and payments." bodyClass="p-0">
          {items.length === 0 ? (
            <p className="px-5 py-10 text-center text-[15px] sm:text-sm text-ink-500">All caught up.</p>
          ) : (
            <ul className="divide-y divide-ink-900/[0.07]">
              {items.slice(0, 8).map((it) => (
                <li key={it.id}>
                  <Link to={it.to} className="flex min-h-[64px] items-center gap-3 px-4 py-3 transition hover:bg-mist-50 sm:px-5">
                    <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', TONE_DOT[it.tone])} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-snug text-ink-900 sm:truncate sm:text-sm">{it.title}</span>
                      <span className="mt-0.5 block truncate text-[14px] text-ink-500 sm:text-[13px]">{it.detail}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <div className="space-y-6">
          <Section title="Today and tomorrow" bodyClass="p-0" actions={<Link to="/admin/visits" className="-my-2 inline-flex h-10 items-center text-[15px] sm:text-sm font-semibold text-flame-700 hover:underline">Calendar</Link>}>
            {schedule.length === 0 ? (
              <p className="px-5 py-8 text-center text-[15px] sm:text-sm text-ink-500">No visits or jobs booked.</p>
            ) : (
              <ul className="divide-y divide-ink-900/[0.07]">
                {schedule.map((x) => (
                  <li key={x.kind + x.id}>
                    <Link to={x.to} className="flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-mist-50 sm:px-5">
                      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', x.kind === 'Job' ? 'bg-ink-900 text-white' : 'bg-flame-100 text-flame-800')}>
                        {x.kind === 'Job' ? <Wrench className="h-4 w-4" /> : <CalendarCheck className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] sm:text-sm font-semibold">{x.title}</span>
                        <span className="block truncate text-[13px] text-ink-500">{x.kind} · {x.date === today ? 'Today' : 'Tomorrow'} {x.slot} · {x.sub}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Your plan for the day" description={`Sent to you every day at ${formatClock(s.dailySummaryTime)}.`} actions={<Button size="sm" variant="outline" icon={<Send className="h-3.5 w-3.5" />} onClick={() => { state.sendDailySummary(); toast({ title: 'On its way to you', description: 'You can see it under Alerts → Messages.' }); }}>Send now</Button>}>
            <div className="rounded-2xl bg-[#e7f0e6] p-3">
              <div className="ml-auto max-w-[92%] whitespace-pre-line rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-[13px] leading-relaxed text-[#111b21] shadow-sm">{summary}</div>
            </div>
          </Section>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Section title={`${weeks.at(-1)?.total ?? 0} enquiries so far this week`} description="Enquiries per week, last 12 weeks. This week is darker.">
          <BarChart data={weeks.map((w) => ({ label: w.label, value: w.total }))} />
        </Section>
        <Section title="Where enquiries drop off" description="Last 90 days, from enquiry to won.">
          <Funnel stages={stages} />
        </Section>
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-ink-950">Latest enquiries</h2>
          <Link to="/admin/enquiries" className="inline-flex h-10 items-center gap-1 text-[15px] sm:text-sm font-semibold text-flame-700 hover:underline">All enquiries <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <DataTable
          rows={state.leads.slice(0, 6)}
          rowKey={(l) => l.id}
          onRowClick={(l) => nav(`/admin/enquiries/${l.id}`)}
          columns={[
            { key: 'who', header: 'Customer', cell: (l) => <div><p className="font-semibold text-ink-900">{l.name}{l.urgent && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[12px] font-semibold text-red-700">Urgent</span>}</p><p className="text-[13px] text-ink-500">{formatPhone(l.phone)}</p></div> },
            { key: 'what', header: 'Requirement', cell: (l) => <div><p className="line-clamp-2 text-ink-800">{l.estimate?.summary ?? (l.message ? l.message.slice(0, 48) : SERVICE_SHORT[l.service])}</p><p className="text-[13px] text-ink-500">{l.ref} · {l.area}</p></div> },
            { key: 'value', header: 'Value', align: 'right', cell: (l) => <span className="font-semibold tabular-nums">{leadValue(state, l) ? inr(leadValue(state, l)) : <span className="max-sm:hidden">—</span>}</span> },
            { key: 'status', header: 'Status', cell: (l) => <StatusBadge map={LEAD_STATUS} value={l.status} /> },
            { key: 'when', header: 'Received', phone: 'note', cell: (l) => <span className="whitespace-nowrap text-ink-500">{timeAgo(l.createdAt)}</span> },
            { key: 'act', header: '', align: 'right', cell: (l) => <ContactIcons phone={l.phone} /> },
          ]}
        />
      </div>
      <AddEnquiryModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
