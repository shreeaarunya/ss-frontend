import { useMemo, useState } from 'react';
import { Download, TrendingDown, TrendingUp } from 'lucide-react';
import type { LeadSource, ServiceId, Tier } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { dayKey, downloadText, formatINR, formatPhone, sum, toCsv } from '@/lib/utils';
import { totalsOf } from '@/lib/quote';
import { SOURCE_LABELS, acceptedQuotes, conversionRate, countBy, funnel, leadValue, revenueByMonth, weeklyEnquiries } from '@/lib/insights';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Controls';
import { PageHeader, Section, StatCard, Stats } from '../ui';
import { BarChart, Funnel, HBars, SERVICE_COLORS, SERVICE_LABELS, StackedServiceBars, inr } from '../charts';

const PERIODS = [
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 180, label: '6 months' },
];

function Change({ now, before }: { now: number; before: number }) {
  if (!before) return <span>No earlier data to compare</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <span className="inline-flex items-center gap-1">
      {up ? <TrendingUp className="h-3.5 w-3.5 text-emerald-600" /> : <TrendingDown className="h-3.5 w-3.5 text-red-600" />}
      <span className={up ? 'font-semibold text-emerald-700' : 'font-semibold text-red-700'}>{up ? '+' : ''}{pct}%</span> vs the {before} before
    </span>
  );
}

function formatHours(h: number): string {
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h * 10) / 10} h`;
  return `${Math.round(h / 24)} days`;
}

export default function Reports() {
  useTitle('Reports');
  const state = useDB();
  const [days, setDays] = useState(90);
  const [view, setView] = useState<'chart' | 'table'>('chart');

  const r = useMemo(() => {
    const now = Date.now();
    const from = now - days * 86400000;
    const prevFrom = from - days * 86400000;
    const inPeriod = state.leads.filter((l) => new Date(l.createdAt).getTime() >= from);
    const before = state.leads.filter((l) => { const t = new Date(l.createdAt).getTime(); return t >= prevFrom && t < from; });
    const won = acceptedQuotes(state).filter((q) => new Date(q.acceptedAt!).getTime() >= from);
    const wonValue = sum(won.map((q) => totalsOf(q).total));
    const replies = inPeriod.filter((l) => l.contactedAt).map((l) => (new Date(l.contactedAt!).getTime() - new Date(l.createdAt).getTime()) / 3600000).sort((a, b) => a - b);
    const median = replies.length ? replies[Math.floor(replies.length / 2)] : null;
    const weeks = Math.ceil(days / 7);
    return {
      inPeriod,
      before,
      won,
      wonValue,
      median,
      replies: replies.length,
      weeks: weeklyEnquiries(state.leads, weeks),
      labelEvery: weeks > 14 ? 2 : 1,
      conversion: conversionRate(state, days),
      months: revenueByMonth(state, 6),
      sources: countBy(inPeriod, (l) => l.source).map((x) => ({ label: SOURCE_LABELS[x.key as LeadSource], value: x.count })),
      areas: countBy(inPeriod, (l) => l.area).slice(0, 8).map((x) => ({ label: x.key, value: x.count })),
      services: (['cctv', 'electrical', 'security'] as ServiceId[]).map((sv) => ({ label: SERVICE_LABELS[sv], value: inPeriod.filter((l) => l.service === sv).length, color: SERVICE_COLORS[sv] })),
      tiers: (['good', 'better', 'best'] as Tier[]).map((t) => ({ label: state.estimator.tiers[t].name, value: inPeriod.filter((l) => l.estimate?.tier === t && !l.estimate.custom).length })).concat({ label: 'Built part by part', value: inPeriod.filter((l) => l.estimate?.custom).length }),
      lost: countBy(inPeriod.filter((l) => l.status === 'lost'), (l) => l.lostReason || 'No reason noted').map((x) => ({ label: x.key, value: x.count })),
      funnel: funnel(state, days),
    };
  }, [state, days]);

  const exportCsv = () => {
    const rows = r.inPeriod.map((l) => ({
      ref: l.ref, date: dayKey(l.createdAt), name: l.name, phone: formatPhone(l.phone), area: l.area, service: SERVICE_LABELS[l.service],
      source: SOURCE_LABELS[l.source], status: l.status, urgent: l.urgent ? 'yes' : '', value: leadValue(state, l), lostReason: l.lostReason ?? '',
    }));
    downloadText(`enquiries-last-${days}-days.csv`, toCsv(rows, ['ref', 'date', 'name', 'phone', 'area', 'service', 'source', 'status', 'urgent', 'value', 'lostReason']), 'text/csv');
  };

  return (
    <>
      <PageHeader
        title="Reports"
        hint="Where enquiries come from, how many turn into work, and what that work is worth."
        actions={
          <>
            <Segmented value={days} onChange={setDays} options={PERIODS} ariaLabel="Period" />
            <Button variant="outline" className="max-sm:hidden" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export enquiries</Button>
          </>
        }
      />

      <Stats cols="xl:grid-cols-4">
        <StatCard label="Enquiries" value={r.inPeriod.length} sub={<Change now={r.inPeriod.length} before={r.before.length} />} />
        <StatCard label="Conversion" value={`${Math.round(r.conversion * 100)}%`} sub="Of enquiries that closed, won or lost" />
        <StatCard label="Work won" value={inr(r.wonValue)} sub={r.won.length ? `${r.won.length} accepted quotations, average ${formatINR(Math.round(r.wonValue / r.won.length))}` : 'No accepted quotations yet'} tone="flame" />
        <StatCard label="Typical first reply" value={r.median === null ? '—' : formatHours(r.median)} sub={r.replies ? `To the first call or WhatsApp, over ${r.replies} enquiries` : 'Shown once enquiries are marked contacted'} />
      </Stats>

      <div className="grid gap-6 xl:grid-cols-3">
        <Section
          className="xl:col-span-2"
          title="Enquiries per week, by service"
          description={`Last ${r.weeks.length} weeks. Tap or point at a bar for the numbers.`}
          actions={<Segmented size="sm" value={view} onChange={setView} options={[{ value: 'chart', label: 'Chart' }, { value: 'table', label: 'Table' }]} ariaLabel="Show as" />}
        >
          {view === 'chart' ? (
            <StackedServiceBars data={r.weeks} labelEvery={r.labelEvery} />
          ) : (
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-[15px] sm:text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-ink-900/[0.1] text-left text-[13px] text-ink-500">
                    <th className="py-2 font-semibold">Week of</th>
                    {(['cctv', 'electrical', 'security'] as ServiceId[]).map((sv) => <th key={sv} className="py-2 text-right font-semibold">{SERVICE_LABELS[sv]}</th>)}
                    <th className="py-2 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.07] tabular-nums">
                  {[...r.weeks].reverse().map((w) => (
                    <tr key={w.start}>
                      <td className="py-2">{w.label}</td>
                      <td className="py-2 text-right">{w.cctv}</td>
                      <td className="py-2 text-right">{w.electrical}</td>
                      <td className="py-2 text-right">{w.security}</td>
                      <td className="py-2 text-right font-semibold">{w.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section title="From enquiry to work" description={`Enquiries from the last ${days} days, by the furthest stage reached`}>
          <Funnel stages={r.funnel} />
        </Section>

        <Section className="xl:col-span-2" title="Work won by month" description="Accepted quotations, including GST. The current month is highlighted.">
          <BarChart data={r.months.map((m) => ({ label: m.label, value: m.total }))} format={inr} height={220} />
        </Section>

        <Section title="Where enquiries come from" description="Tagged automatically from links, Google and referral codes">
          {r.sources.length ? <HBars data={r.sources} /> : <p className="text-[15px] sm:text-sm text-ink-500">No enquiries in this period.</p>}
        </Section>

        <Section title="Services asked for">
          <HBars data={r.services} />
        </Section>

        <Section title="Top areas">
          {r.areas.length ? <HBars data={r.areas} /> : <p className="text-[15px] sm:text-sm text-ink-500">No enquiries in this period.</p>}
        </Section>

        <Section title="Option chosen in the estimator" description="Which of the three options customers picked">
          <HBars data={r.tiers} />
        </Section>

        <Section className="xl:col-span-3" title="Why enquiries were lost" description="Noted when an enquiry is marked lost. Useful for pricing and follow-up.">
          {r.lost.length ? <div className="max-w-2xl"><HBars data={r.lost} /></div> : <p className="text-[15px] sm:text-sm text-ink-500">Nothing lost in this period.</p>}
        </Section>
      </div>
    </>
  );
}
