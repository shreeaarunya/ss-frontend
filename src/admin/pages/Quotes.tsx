import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import type { QuoteStatus } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { addDays, formatDate, formatINR, formatPhone } from '@/lib/utils';
import { totalsOf } from '@/lib/quote';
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
        hint="Final quotations after site visits. Customers accept them from their private link."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => nav(`/admin/quotes/${createQuote().id}`)}>New quotation</Button>}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All', count: quotes.length }, ...(['draft', 'sent', 'accepted', 'declined'] as QuoteStatus[]).map((st) => ({ value: st, label: QUOTE_STATUS[st].label, count: quotes.filter((x) => x.status === st).length }))]} />
        <SearchInput value={q} onChange={setQ} placeholder="Number, customer or phone" />
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(x) => x.id}
        onRowClick={(x) => nav(`/admin/quotes/${x.id}`)}
        columns={[
          { key: 'n', header: 'Quotation', phone: 'note', cell: (x) => <div><p className="font-semibold text-ink-900 max-sm:font-medium max-sm:text-ink-500">{x.number}</p><p className="text-[13px] text-ink-500 max-sm:hidden">Version {x.version}</p></div> },
          { key: 'c', header: 'Customer', phone: 'title', cell: (x) => <div><p className="font-medium max-sm:font-semibold">{x.customer.name || 'No customer yet'}</p><p className="text-[13px] text-ink-500">{x.customer.phone ? formatPhone(x.customer.phone) : 'No phone yet'}</p></div> },
          { key: 't', header: 'Work', phone: 'body', cell: (x) => <span className="block truncate text-ink-800 sm:max-w-[240px]">{x.title}</span> },
          { key: 'v', header: 'Total', align: 'right', cell: (x) => <span className="font-semibold tabular-nums">{formatINR(totalsOf(x).total)}</span> },
          { key: 's', header: 'Status', cell: (x) => <StatusBadge map={QUOTE_STATUS} value={x.status} /> },
          { key: 'd', header: 'Sent', phone: 'hide', cell: (x) => <span className="whitespace-nowrap text-ink-500">{x.sentAt ? formatDate(x.sentAt) : '—'}</span> },
          { key: 'vt', header: 'Valid till', phone: 'meta', cell: (x) => <span className="whitespace-nowrap text-ink-500">{x.sentAt ? formatDate(addDays(x.sentAt, x.validDays)) : '—'}</span> },
        ]}
      />
    </>
  );
}
