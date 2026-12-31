import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import type { LeadSource, LeadStatus, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { downloadText, formatPhone, timeAgo, toCsv } from '@/lib/utils';
import { leadValue, SOURCE_LABELS } from '@/lib/insights';
import { followUpText } from '@/lib/messages';
import { SERVICE_SHORT } from '@/lib/pricing/defaults';
import { Tabs } from '@/components/ui/Controls';
import { Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { inr } from '../charts';
import { ContactIcons, DataTable, LEAD_STATUS, PageHeader, SearchInput, StatusBadge } from '../ui';
import { AddEnquiryModal } from './Dashboard';

export default function Enquiries() {
  useTitle('Enquiries');
  const state = useDB();
  const nav = useNavigate();
  const [tab, setTab] = useState<'all' | LeadStatus>('all');
  const [service, setService] = useState<'all' | ServiceId>('all');
  const [source, setSource] = useState<'all' | LeadSource>('all');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return state.leads.filter(
      (l) =>
        (tab === 'all' || l.status === tab) &&
        (service === 'all' || l.service === service) &&
        (source === 'all' || l.source === source) &&
        (!t || [l.name, l.phone, l.ref, l.area, l.company, l.estimate?.summary].some((x) => x?.toLowerCase().includes(t))),
    );
  }, [state.leads, tab, service, source, q]);

  const count = (st: LeadStatus) => state.leads.filter((l) => l.status === st).length;

  const exportCsv = () => {
    const csv = toCsv(
      rows.map((l) => ({ ref: l.ref, date: l.createdAt.slice(0, 10), name: l.name, phone: l.phone, email: l.email ?? '', area: l.area, service: SERVICE_SHORT[l.service], requirement: l.estimate?.summary ?? l.message ?? '', low: l.estimate?.low ?? '', high: l.estimate?.high ?? '', source: SOURCE_LABELS[l.source], status: LEAD_STATUS[l.status].label })),
      ['ref', 'date', 'name', 'phone', 'email', 'area', 'service', 'requirement', 'low', 'high', 'source', 'status'],
    );
    downloadText(`enquiries-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
  };

  return (
    <>
      <PageHeader
        title="Enquiries"
        hint="Every estimate, urgent request and message from the website, plus calls you add yourself."
        actions={
          <>
            <Button variant="outline" className="max-sm:hidden" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export CSV</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add enquiry</Button>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'all', label: 'All', count: state.leads.length },
          ...(['new', 'contacted', 'visit', 'quoted', 'won', 'lost'] as LeadStatus[]).map((st) => ({ value: st, label: LEAD_STATUS[st].label, count: count(st) })),
        ]}
      />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Name, phone, ref or area" />
        <div className="grid grid-cols-2 gap-3 sm:w-[380px]">
          <Select aria-label="Service" value={service} onChange={(e) => setService(e.target.value as typeof service)} options={[{ value: 'all', label: 'All services' }, { value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security' }]} />
          <Select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value as typeof source)} options={[{ value: 'all', label: 'All sources' }, ...(Object.keys(SOURCE_LABELS) as LeadSource[]).map((k) => ({ value: k, label: SOURCE_LABELS[k] }))]} />
        </div>
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(l) => l.id}
        onRowClick={(l) => nav(`/admin/enquiries/${l.id}`)}
        empty="No enquiries match these filters."
        columns={[
          {
            key: 'who', header: 'Customer',
            cell: (l) => (
              <div>
                <p className="font-semibold text-ink-900">
                  {l.name}
                  {l.urgent && <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-[12px] font-semibold text-red-700">Urgent</span>}
                  {l.kind === 'business' && <span className="ml-2 rounded bg-ink-50 px-1.5 py-0.5 text-[12px] font-semibold text-ink-700">Business</span>}
                </p>
                <p className="text-[13px] text-ink-500">{l.company ? `${l.company} · ` : ''}{formatPhone(l.phone)}</p>
              </div>
            ),
          },
          { key: 'req', header: 'Requirement', cell: (l) => <div className="sm:max-w-[260px]"><p className="truncate text-ink-800">{l.estimate?.summary ?? l.message ?? SERVICE_SHORT[l.service]}</p><p className="text-[13px] text-ink-500">{l.ref} · {SERVICE_SHORT[l.service]} · {l.area}</p></div> },
          { key: 'value', header: 'Value', align: 'right', cell: (l) => <span className="whitespace-nowrap font-semibold tabular-nums">{leadValue(state, l) ? inr(leadValue(state, l)) : <span className="max-sm:hidden">—</span>}</span> },
          { key: 'src', header: 'Source', phone: 'hide', cell: (l) => <span className="whitespace-nowrap text-ink-600">{SOURCE_LABELS[l.source]}</span> },
          { key: 'status', header: 'Status', cell: (l) => <StatusBadge map={LEAD_STATUS} value={l.status} /> },
          { key: 'when', header: 'Received', phone: 'note', cell: (l) => <span className="whitespace-nowrap text-ink-500">{timeAgo(l.createdAt)}</span> },
          { key: 'act', header: '', align: 'right', cell: (l) => <ContactIcons phone={l.phone} text={followUpText(l, state.settings)} onContact={(how) => state.markContacted(l.id, how === 'call' ? 'Called the customer' : 'Sent a WhatsApp follow-up')} /> },
        ]}
      />
      <AddEnquiryModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
