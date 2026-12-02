import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { JobStatus, Quote } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { formatDay, formatINR } from '@/lib/utils';
import { totalsFor } from '@/lib/quote';
import { Tabs } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { EmptyState } from '@/components/ui/Feedback';
import { DataTable, JOB_STATUS, PageHeader, StatusBadge } from '../ui';
import { ScheduleJobModal } from './QuoteBuilder';

export default function Jobs() {
  useTitle('Jobs');
  const jobs = useDB((s) => s.jobs);
  const quotes = useDB((s) => s.quotes);
  const nav = useNavigate();
  const [tab, setTab] = useState<'open' | JobStatus | 'all'>('open');
  const [pick, setPick] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const ready = quotes.filter((q) => q.status === 'accepted' && !jobs.some((j) => j.quoteId === q.id));
  const rows = jobs
    .filter((j) => (tab === 'all' ? true : tab === 'open' ? j.status === 'scheduled' || j.status === 'in-progress' : j.status === tab))
    .sort((a, b) => (tab === 'completed' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));

  return (
    <>
      <PageHeader title="Jobs" description="Installations scheduled from accepted quotations." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setPick(true)}>Schedule a job</Button>} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'open', label: 'Upcoming', count: jobs.filter((j) => j.status === 'scheduled' || j.status === 'in-progress').length }, { value: 'completed', label: 'Completed', count: jobs.filter((j) => j.status === 'completed').length }, { value: 'all', label: 'All', count: jobs.length }]} />
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(j) => j.id}
        onRowClick={(j) => nav(`/admin/jobs/${j.id}`)}
        empty="No jobs here."
        columns={[
          { key: 'n', header: 'Job', cell: (j) => <div><p className="font-semibold">{j.number}</p><p className="max-w-[240px] truncate text-xs text-mist-500">{j.title}</p></div> },
          { key: 'c', header: 'Customer', cell: (j) => <div><p className="font-medium">{j.customer.name}</p><p className="text-xs text-mist-500">{j.customer.area}</p></div> },
          { key: 'd', header: 'When', cell: (j) => <span className="whitespace-nowrap">{formatDay(j.date)} · {j.slot}</span> },
          { key: 't', header: 'Technician', cell: (j) => j.technician },
          { key: 'p', header: 'Checklist', cell: (j) => <span className="tabular-nums text-mist-600">{j.checklist.filter((c) => c.done).length}/{j.checklist.length}</span> },
          { key: 'v', header: 'Value', align: 'right', cell: (j) => <span className="font-semibold tabular-nums">{formatINR(j.value)}</span> },
          { key: 's', header: 'Status', cell: (j) => <StatusBadge map={JOB_STATUS} value={j.status} /> },
        ]}
      />
      <Modal open={pick} onClose={() => setPick(false)} title="Schedule a job" description="Pick an accepted quotation.">
        {ready.length === 0 ? <EmptyState title="No accepted quotations waiting" text="When a customer accepts a quotation it appears here." /> : (
          <ul className="space-y-2">
            {ready.map((q) => (
              <li key={q.id}>
                <button type="button" onClick={() => { setPick(false); setQuote(q); }} className="flex w-full items-center justify-between rounded-xl border border-mist-200 px-4 py-3 text-left hover:bg-mist-50">
                  <span><span className="block font-semibold">{q.customer.name}</span><span className="text-xs text-mist-500">{q.number} · {q.title}</span></span>
                  <span className="font-semibold tabular-nums">{formatINR(totalsFor(q.lines, q.discount).total)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      {quote && <ScheduleJobModal quote={quote} open={!!quote} onClose={() => setQuote(null)} />}
    </>
  );
}
