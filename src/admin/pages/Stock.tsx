import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { formatINR } from '@/lib/utils';
import { Tabs } from '@/components/ui/Controls';
import { Badge } from '@/components/ui/Feedback';
import { DataTable, PageHeader, SearchInput, StatCard } from '../ui';

export default function Stock() {
  useTitle('Stock');
  const items = useDB((s) => s.priceItems);
  const tiers = useDB((s) => s.estimator.tiers);
  const adjust = useDB((s) => s.adjustStock);
  const [tab, setTab] = useState<'all' | 'low'>('all');
  const [q, setQ] = useState('');
  const physical = items.filter((i) => i.category !== 'Labour');
  const low = physical.filter((i) => i.minStock > 0 && i.stock <= i.minStock);
  const value = physical.reduce((a, i) => a + i.stock * i.cost, 0);
  const rows = (tab === 'low' ? low : physical).filter((i) => !q.trim() || i.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Stock" description="What’s in the store, at cost. Adjust counts as material comes in or goes out to jobs." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Items tracked" value={physical.filter((i) => i.stock > 0).length} sub={`${physical.length} items in the price list`} />
        <StatCard label="Running low" value={low.length} sub="At or below the minimum you set" />
        <StatCard label="Stock value at cost" value={formatINR(value)} />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All items', count: physical.length }, { value: 'low', label: 'Running low', count: low.length }]} />
        <SearchInput value={q} onChange={setQ} placeholder="Search items" />
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(i) => i.id}
        columns={[
          { key: 'n', header: 'Item', cell: (i) => <div><p className="font-medium">{i.name}</p><p className="text-xs text-mist-500">{i.category}{i.tier !== 'all' ? ` · ${tiers[i.tier].name}` : ''}</p></div> },
          {
            key: 's', header: 'In stock', align: 'center',
            cell: (i) => (
              <div className="inline-flex items-center gap-1.5">
                <button type="button" onClick={() => adjust(i.id, -1)} className="grid h-7 w-7 place-items-center rounded-lg border border-mist-200 hover:bg-mist-50" aria-label={`One less ${i.name}`}><Minus className="h-3.5 w-3.5" /></button>
                <span className="w-12 text-center font-semibold tabular-nums">{i.stock} <span className="text-xs font-normal text-mist-400">{i.unit}</span></span>
                <button type="button" onClick={() => adjust(i.id, i.unit === 'm' ? 10 : 1)} className="grid h-7 w-7 place-items-center rounded-lg border border-mist-200 hover:bg-mist-50" aria-label={`More ${i.name}`}><Plus className="h-3.5 w-3.5" /></button>
              </div>
            ),
          },
          { key: 'm', header: 'Minimum', align: 'right', cell: (i) => <span className="tabular-nums text-mist-600">{i.minStock || '—'}</span> },
          { key: 'st', header: 'Status', cell: (i) => (i.stock === 0 ? <Badge tone="neutral">None</Badge> : i.minStock > 0 && i.stock <= i.minStock ? <Badge tone="red" dot>Low</Badge> : <Badge tone="green" dot>OK</Badge>) },
          { key: 'v', header: 'Value at cost', align: 'right', cell: (i) => <span className="tabular-nums">{formatINR(i.stock * i.cost)}</span> },
        ]}
      />
    </>
  );
}
