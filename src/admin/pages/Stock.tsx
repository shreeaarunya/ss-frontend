import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { formatINR } from '@/lib/utils';
import { Tabs } from '@/components/ui/Controls';
import { Badge } from '@/components/ui/Feedback';
import { DataTable, PageHeader, SearchInput, StatCard, Stats } from '../ui';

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
      <PageHeader title="Stock" hint="What’s in the store, at cost. Adjust counts as material comes in or goes out to jobs." />
      <Stats>
        <StatCard label="Items tracked" value={physical.filter((i) => i.stock > 0).length} sub={`${physical.length} items in the price list`} />
        <StatCard label="Running low" value={low.length} sub="At or below the minimum you set" />
        <StatCard label="Stock value at cost" value={formatINR(value)} />
      </Stats>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All items', count: physical.length }, { value: 'low', label: 'Running low', count: low.length }]} />
        <SearchInput value={q} onChange={setQ} placeholder="Search items" />
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(i) => i.id}
        columns={[
          { key: 'n', header: 'Item', cell: (i) => <div><p className="font-medium">{i.name}</p><p className="text-[13px] text-ink-500">{i.category}{i.tier !== 'all' ? ` · ${tiers[i.tier].name}` : ''}</p></div> },
          {
            key: 's', header: 'In stock', align: 'center', phone: 'actions',
            cell: (i) => (
              <div className="inline-flex items-center gap-1.5">
                <button type="button" onClick={() => adjust(i.id, -1)} className="grid h-11 w-11 place-items-center rounded-full border border-ink-900/[0.12] bg-white text-ink-800 hover:bg-mist-50 sm:h-8 sm:w-8" aria-label={`One less ${i.name}`}><Minus className="h-4 w-4" /></button>
                <span className="min-w-[3.5rem] text-center font-semibold tabular-nums">{i.stock} <span className="text-[13px] font-normal text-ink-500">{i.unit}</span></span>
                <button type="button" onClick={() => adjust(i.id, i.unit === 'm' ? 10 : 1)} className="grid h-11 w-11 place-items-center rounded-full border border-ink-900/[0.12] bg-white text-ink-800 hover:bg-mist-50 sm:h-8 sm:w-8" aria-label={`More ${i.name}`}><Plus className="h-4 w-4" /></button>
              </div>
            ),
          },
          { key: 'm', header: 'Minimum', align: 'right', phone: 'meta', cell: (i) => <span className="tabular-nums text-ink-600">{i.minStock || '—'}</span> },
          { key: 'st', header: 'Status', cell: (i) => (i.stock === 0 ? <Badge tone="neutral">None</Badge> : i.minStock > 0 && i.stock <= i.minStock ? <Badge tone="red" dot>Low</Badge> : <Badge tone="green" dot>OK</Badge>) },
          { key: 'v', header: 'Value at cost', align: 'right', phone: 'hide', cell: (i) => <span className="tabular-nums">{formatINR(i.stock * i.cost)}</span> },
        ]}
      />
    </>
  );
}
