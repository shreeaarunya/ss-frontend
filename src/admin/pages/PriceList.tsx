import { useMemo, useState } from 'react';
import { Check, Download, Pencil, Percent, Plus, Trash, Upload } from 'lucide-react';
import type { PriceCategory, PriceItem, Tier } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { cn, downloadText, formatINR, parseCsv, plural, toCsv, uid } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Drawer, Modal } from '@/components/ui/Overlay';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { DataTable, NumberInput, PageHeader, SearchInput } from '../ui';

const CATEGORIES: PriceCategory[] = ['CCTV', 'Cabling', 'Accessories', 'Electrical', 'Inverter', 'Security', 'Labour'];
const COLS = ['id', 'key', 'tier', 'category', 'name', 'brand', 'unit', 'rate', 'cost', 'gst', 'hsn', 'active', 'stock', 'minStock'];

export default function PriceList() {
  useTitle('Price list');
  const state = useDB();
  const tiers = state.estimator.tiers;
  const [cat, setCat] = useState<'all' | PriceCategory>('all');
  const [q, setQ] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const open = state.priceItems.filter((i) => i.check).length;
  const [edit, setEdit] = useState<PriceItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [bulk, setBulk] = useState<{ open: boolean; cat: string; pct: number }>({ open: false, cat: 'all', pct: 5 });

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return state.priceItems.filter((i) => (cat === 'all' || i.category === cat) && (!onlyOpen || !open || i.check) && (!t || [i.name, i.key, i.brand, i.hsn].some((v) => v.toLowerCase().includes(t))));
  }, [state.priceItems, cat, q, onlyOpen, open]);

  const exportCsv = () => downloadText('price-list.csv', toCsv(state.priceItems as unknown as Record<string, string | number | boolean>[], COLS), 'text/csv');
  const runImport = () => {
    const parsed = parseCsv(csv);
    if (!parsed.length) return toast({ tone: 'warning', title: 'No rows found', description: 'Paste a CSV with a header row, like the export.' });
    // A rate that changed in the file has been checked; one that did not keeps its mark.
    const stillOpen = (r: Record<string, string>) => state.priceItems.some((i) => i.check && (i.id === r.id || (i.key === r.key && i.tier === (r.tier || 'all'))) && i.rate === Number(r.rate));
    const items: PriceItem[] = parsed.map((r) => ({
      check: stillOpen(r) || undefined,
      id: r.id || uid('itm_'), key: r.key || r.name.toLowerCase().replace(/\W+/g, '.'), tier: (['good', 'better', 'best', 'all'].includes(r.tier) ? r.tier : 'all') as PriceItem['tier'],
      category: (CATEGORIES.includes(r.category as PriceCategory) ? r.category : 'Accessories') as PriceCategory, name: r.name, brand: r.brand ?? '', unit: r.unit || 'pc', rate: Number(r.rate) || 0,
      cost: Number(r.cost) || 0, gst: Number(r.gst) || 18, hsn: r.hsn ?? '', active: r.active !== 'false', stock: Number(r.stock) || 0, minStock: Number(r.minStock) || 0,
    }));
    const n = state.importPriceItems(items);
    setImportOpen(false);
    setCsv('');
    toast({ title: `${n} items imported`, description: 'Existing items were updated by id or key and tier.' });
  };

  return (
    <>
      <PageHeader
        title="Price list"
        hint="Every rate the estimator and quotations use. Changes reach the website immediately."
        actions={
          <>
            <Button variant="outline" icon={<Percent className="h-4 w-4 max-sm:hidden" />} onClick={() => setBulk({ ...bulk, open: true })}>Change rates by %</Button>
            <Button variant="outline" className="max-sm:hidden" icon={<Upload className="h-4 w-4" />} onClick={() => setImportOpen(true)}>Import</Button>
            <Button variant="outline" className="max-sm:hidden" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>Export</Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ id: '', key: '', tier: 'all', category: 'CCTV', name: '', brand: '', unit: 'pc', rate: 0, cost: 0, gst: 18, hsn: '', active: true, stock: 0, minStock: 0 })}>Add item</Button>
          </>
        }
      />
      {open > 0 && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-[15px] sm:text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="leading-snug"><span className="font-semibold">{plural(open, 'rate')} to confirm.</span> The CCTV rates from your quotations are in. The marked ones are placeholders: change what is wrong and press Confirm on what is right. Costs and stock are samples until you fill them in.</p>
          <Button size="sm" variant="outline" className="shrink-0" onClick={() => setOnlyOpen((v) => !v)}>{onlyOpen ? 'Show every rate' : 'Show only these'}</Button>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} placeholder="Search items, keys or HSN" />
        <div className="sm:w-56"><Select aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} options={[{ value: 'all', label: `All categories (${state.priceItems.length})` }, ...CATEGORIES.map((c) => ({ value: c, label: `${c} (${state.priceItems.filter((i) => i.category === c).length})` }))]} /></div>
      </div>
      <DataTable
        className="mt-4"
        rows={rows}
        rowKey={(i) => i.id}
        columns={[
          { key: 'n', header: 'Item', cell: (i) => <div className={i.active ? '' : 'opacity-50'}><p className="font-medium sm:max-w-[340px] sm:truncate" title={i.name}>{i.name}</p><p className="text-[13px] text-ink-500">{i.category}{i.tier !== 'all' ? ` · ${tiers[i.tier as Tier].name}` : ''}<span className="max-sm:hidden"> · <span className="font-mono">{i.key}</span></span></p></div> },
          { key: 'u', header: 'Unit', phone: 'hide', cell: (i) => <span className="text-ink-600">{i.unit}</span> },
          { key: 'r', header: 'Rate ₹', align: 'right', phone: 'actions', cell: (i) => <label className="flex items-center gap-2"><span className="text-[15px] text-ink-500 sm:hidden">₹</span><input type="number" inputMode="decimal" value={i.rate} min={0} onFocus={(e) => e.currentTarget.select()} onChange={(e) => state.upsertPriceItem({ ...i, rate: Number(e.target.value), check: undefined })} className={cn('w-24 rounded-lg border px-2 py-1.5 text-right font-semibold tabular-nums focus:border-flame-500 focus:outline-none max-sm:h-11 max-sm:text-[16px]', i.check ? 'border-amber-300 bg-amber-50' : 'border-ink-900/[0.1]')} aria-label={`Rate for ${i.name}`} /><span className="min-w-[2.5rem] text-[14px] text-ink-500 sm:hidden">per {i.unit}</span></label> },
          { key: 'ok', header: '', phone: 'note', cell: (i) => i.check ? <button type="button" onClick={() => state.upsertPriceItem({ ...i, check: undefined })} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3.5 text-[14px] font-semibold text-amber-900 transition hover:bg-amber-200 max-sm:h-11 sm:px-2.5 sm:py-1 sm:text-[13px]" aria-label={`Confirm the rate for ${i.name}`}><Check className="h-3 w-3" strokeWidth={3} />Confirm</button> : null },
          { key: 'c', header: 'Cost ₹', align: 'right', phone: 'hide', cell: (i) => <input type="number" value={i.cost} min={0} onFocus={(e) => e.currentTarget.select()} onChange={(e) => state.upsertPriceItem({ ...i, cost: Number(e.target.value) })} className="w-24 rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-right tabular-nums text-ink-600 focus:border-flame-500 focus:outline-none" aria-label={`Cost for ${i.name}`} /> },
          { key: 'm', header: 'Margin', align: 'right', phone: 'hide', cell: (i) => <span className="tabular-nums text-ink-600">{i.rate > 0 ? `${Math.round(((i.rate - i.cost) / i.rate) * 100)}%` : '—'}</span> },
          { key: 'g', header: 'GST', align: 'right', phone: 'hide', cell: (i) => <span className="tabular-nums">{i.gst}%</span> },
          { key: 'h', header: 'HSN/SAC', phone: 'hide', cell: (i) => <span className="font-mono text-[13px] text-ink-500">{i.hsn}</span> },
          { key: 'a', header: 'Active', phone: 'hide', cell: (i) => <Switch checked={i.active} onChange={(v) => state.upsertPriceItem({ ...i, active: v })} name={`Use ${i.name}`} /> },
          { key: 'e', header: '', align: 'right', phone: 'aside', cell: (i) => <div className="flex justify-end gap-1"><button type="button" onClick={() => setEdit(i)} className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-mist-100 hover:text-ink-900 max-sm:-mr-2 max-sm:-mt-1.5 max-sm:h-11 max-sm:w-11" aria-label={`Edit ${i.name}`}><Pencil className="h-4 w-4" /></button></div> },
        ]}
      />

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit item' : 'Add item'} description="The key links an item to the estimator’s rules. Keep it unless you know what it does."
        footer={edit && <>
          {edit.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { state.deletePriceItem(edit.id); setEdit(null); toast({ title: 'Item deleted' }); }}>Delete</Button>}
          <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
          <Button onClick={() => { if (!edit.name.trim()) return toast({ tone: 'warning', title: 'Give the item a name' }); state.upsertPriceItem({ ...edit, check: edit.check && state.priceItems.find((x) => x.id === edit.id)?.rate === edit.rate ? true : undefined, id: edit.id || uid('itm_'), key: edit.key || edit.name.toLowerCase().replace(/\W+/g, '.') }); setEdit(null); toast({ title: 'Saved', description: 'The estimator uses the new rate now.' }); }}>Save</Button>
        </>}>
        {edit && (
          <div className="grid gap-4">
            <Field label="Name" htmlFor="pi-n"><Textarea id="pi-n" rows={2} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Category" htmlFor="pi-c"><Select id="pi-c" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as PriceCategory })} options={CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
              <Field label="Option" htmlFor="pi-t"><Select id="pi-t" value={edit.tier} onChange={(e) => setEdit({ ...edit, tier: e.target.value as PriceItem['tier'] })} options={[{ value: 'all', label: 'All options' }, ...(['good', 'better', 'best'] as Tier[]).map((t) => ({ value: t, label: tiers[t].name }))]} /></Field>
              <Field label="Brand" htmlFor="pi-b" optional><Input id="pi-b" value={edit.brand} onChange={(e) => setEdit({ ...edit, brand: e.target.value })} /></Field>
              <Field label="Unit" htmlFor="pi-u"><Input id="pi-u" value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} /></Field>
              <Field label="Selling rate" htmlFor="pi-r"><NumberInput id="pi-r" prefix="₹" value={edit.rate} onChange={(v) => setEdit({ ...edit, rate: v })} /></Field>
              <Field label="Your cost" htmlFor="pi-co"><NumberInput id="pi-co" prefix="₹" value={edit.cost} onChange={(v) => setEdit({ ...edit, cost: v })} /></Field>
              <Field label="GST" htmlFor="pi-g"><NumberInput id="pi-g" suffix="%" value={edit.gst} onChange={(v) => setEdit({ ...edit, gst: v })} /></Field>
              <Field label="HSN / SAC" htmlFor="pi-h"><Input id="pi-h" value={edit.hsn} onChange={(e) => setEdit({ ...edit, hsn: e.target.value })} /></Field>
              <Field label="In stock" htmlFor="pi-s"><NumberInput id="pi-s" value={edit.stock} onChange={(v) => setEdit({ ...edit, stock: v })} /></Field>
              <Field label="Minimum stock" htmlFor="pi-ms"><NumberInput id="pi-ms" value={edit.minStock} onChange={(v) => setEdit({ ...edit, minStock: v })} /></Field>
            </div>
            <Field label="Estimator key" htmlFor="pi-k" hint="For example cam.dome or lab.camera. Items without a matching rule can still be added to quotations by hand."><Input id="pi-k" className="font-mono" value={edit.key} onChange={(e) => setEdit({ ...edit, key: e.target.value })} /></Field>
            <Switch checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Active" description="Inactive items are left out of estimates." />
          </div>
        )}
      </Drawer>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import a price list" description="Paste CSV from Excel or Google Sheets, or pick a file. Use the export as a template." size="lg" footer={<><Button variant="ghost" onClick={() => setImportOpen(false)}>Cancel</Button><Button onClick={runImport}>Import</Button></>}>
        <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} className="mb-3 block text-[15px] sm:text-sm" />
        <Textarea rows={10} className="font-mono text-[13px]" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={COLS.join(',')} />
      </Modal>

      <Modal open={bulk.open} onClose={() => setBulk({ ...bulk, open: false })} title="Change rates by a percentage" description="Useful when a supplier changes prices." footer={<><Button variant="ghost" onClick={() => setBulk({ ...bulk, open: false })}>Cancel</Button><Button onClick={() => { const n = state.bulkAdjustRates(bulk.cat, bulk.pct); setBulk({ ...bulk, open: false }); toast({ title: `${n} rates changed by ${bulk.pct > 0 ? '+' : ''}${bulk.pct}%` }); }}>Apply</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="bk-c"><Select id="bk-c" value={bulk.cat} onChange={(e) => setBulk({ ...bulk, cat: e.target.value })} options={[{ value: 'all', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} /></Field>
          <Field label="Change" htmlFor="bk-p" hint="Use a minus sign to lower rates."><NumberInput id="bk-p" suffix="%" value={bulk.pct} onChange={(v) => setBulk({ ...bulk, pct: v })} /></Field>
        </div>
        <p className="mt-4 text-[15px] sm:text-sm text-ink-600">Example: a {formatINR(1000)} item becomes {formatINR(Math.round(1000 * (1 + bulk.pct / 100)))}.</p>
      </Modal>
    </>
  );
}
