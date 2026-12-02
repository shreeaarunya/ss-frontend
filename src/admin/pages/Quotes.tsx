import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { QuoteStatus } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { addDays, formatDate, formatINR, formatPhone } from '@/lib/utils';
import { totalsFor } from '@/lib/quote';
import { Tabs } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { DataTable, PageHeader, QUOTE_STATUS, SearchInput, StatusBadge } from '../ui';

export default function Quotes() {
  useTitle('Quotations');
  const quotes = useDB((s) => s.quotes);
  const createQuote = useDB((s) => s.createQuote);
  const nav = useNavigate();
  const [tab, setTab] = useState<'all' | QuoteStatus>('all');
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return quotes.filter((x) => (tab === 'all' || x.status === tab) && (!t || [x.number, x.customer.name, x.customer.phone, x.title].some((v) => v.toLowerCase().includes(t))));
  }, [quotes, tab, q]);

  return (
    <>
      <PageHeader
        title="Quotations"
        description="Final quotations after site visits. Customers accept them from their private link."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => nav(`/admin/quotes/${createQuote().id}`)}>New quotation</Button>}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All', count: quotes.length }, ...(['draft', 'sent', 'accepted', 'declined'] as QuoteStatus[]).map((st) => ({ value: st, label: QUOTE_STATUS[st].label, count: quotes.filter((x) => x.status === st).length }))]} />
        <SearchInput value={q} onChange={setQ} placeholder="Number, customer or phone" />
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(x) => x.id}
        onRowClick={(x) => nav(`/admin/quotes/${x.id}`)}
        columns={[
          { key: 'n', header: 'Quotation', cell: (x) => <div><p className="font-semibold text-ink-900">{x.number}</p><p className="text-xs text-mist-500">Version {x.version}</p></div> },
          { key: 'c', header: 'Customer', cell: (x) => <div><p className="font-medium">{x.customer.name || '—'}</p><p className="text-xs text-mist-500">{x.customer.phone ? formatPhone(x.customer.phone) : 'No phone yet'}</p></div> },
          { key: 't', header: 'Work', cell: (x) => <span className="block max-w-[240px] truncate text-ink-800">{x.title}</span> },
          { key: 'v', header: 'Total', align: 'right', cell: (x) => <span className="font-semibold tabular-nums">{formatINR(totalsFor(x.lines, x.discount).total)}</span> },
          { key: 's', header: 'Status', cell: (x) => <StatusBadge map={QUOTE_STATUS} value={x.status} /> },
          { key: 'd', header: 'Sent', cell: (x) => <span className="whitespace-nowrap text-mist-500">{x.sentAt ? formatDate(x.sentAt) : '—'}</span> },
          { key: 'vt', header: 'Valid till', cell: (x) => <span className="whitespace-nowrap text-mist-500">{x.sentAt ? formatDate(addDays(x.sentAt, x.validDays)) : '—'}</span> },
        ]}
      />
    </>
  );
}
