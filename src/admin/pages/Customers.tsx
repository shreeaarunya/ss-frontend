import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { downloadText, formatPhone, timeAgo, toCsv } from '@/lib/utils';
import { customers } from '@/lib/insights';
import { Badge } from '@/components/ui/Feedback';
import { Button } from '@/components/ui/Button';
import { inr, SERVICE_COLORS, SERVICE_LABELS } from '../charts';
import { ContactIcons, DataTable, PageHeader, SearchInput } from '../ui';

export default function Customers() {
  useTitle('Customers');
  const state = useDB();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const all = useMemo(() => customers(state), [state]);
  const rows = all.filter((c) => !q.trim() || [c.name, c.phone, c.area].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <>
      <PageHeader
        title="Customers"
        description={`${all.length} people and organisations, from enquiries, jobs, AMC and service requests.`}
        actions={<Button variant="outline" className="max-sm:hidden" icon={<Download className="h-4 w-4" />} onClick={() => downloadText('customers.csv', toCsv(all.map((c) => ({ name: c.name, phone: c.phone, area: c.area, services: c.services.join(' '), enquiries: c.enquiries, business: c.business, amc: c.hasAmc ? 'yes' : 'no' })), ['name', 'phone', 'area', 'services', 'enquiries', 'business', 'amc']), 'text/csv')}>Export CSV</Button>}
      />
      <SearchInput value={q} onChange={setQ} placeholder="Name, phone or area" />
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(c) => c.phone}
        onRowClick={(c) => { const l = state.leads.find((x) => x.phone === c.phone); if (l) nav(`/admin/enquiries/${l.id}`); }}
        columns={[
          { key: 'n', header: 'Customer', cell: (c) => <div><p className="font-semibold">{c.name}</p><p className="text-[13px] text-ink-500">{formatPhone(c.phone)} · {c.area}</p></div> },
          { key: 's', header: 'Services', cell: (c) => <div className="flex flex-wrap gap-1.5">{c.services.map((sv) => <span key={sv} className="inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-2 py-0.5 text-[13px] font-medium"><span className="h-2 w-2 rounded-full" style={{ background: SERVICE_COLORS[sv] }} />{SERVICE_LABELS[sv]}</span>)}</div> },
          { key: 'e', header: 'Enquiries', align: 'right', phone: 'meta', cell: (c) => <span className="tabular-nums">{c.enquiries}</span> },
          { key: 'b', header: 'Business won', align: 'right', cell: (c) => <span className="font-semibold tabular-nums">{c.business ? inr(c.business) : <span className="max-sm:hidden">—</span>}</span> },
          { key: 'a', header: 'AMC', phone: 'aside', cell: (c) => (c.hasAmc ? <Badge tone="green">AMC</Badge> : <span className="text-ink-300 max-sm:hidden">—</span>) },
          { key: 'l', header: 'Last activity', phone: 'note', cell: (c) => <span className="whitespace-nowrap text-ink-500">{timeAgo(c.lastActivity)}</span> },
          { key: 'x', header: '', align: 'right', cell: (c) => <ContactIcons phone={c.phone} /> },
        ]}
      />
    </>
  );
}
