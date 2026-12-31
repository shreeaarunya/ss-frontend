import { useState } from 'react';
import { Download, Plus, X } from 'lucide-react';
import type { TestReport } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { dayKey, formatDate, normalizePhone } from '@/lib/utils';
import { downloadTestReportPdf } from '@/lib/pdf';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Controls';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { DataTable, NumberInput, PageHeader } from '../ui';

type Draft = Omit<TestReport, 'id' | 'number'> & { id?: string; number?: string };

const blank = (tech: string): Draft => ({
  date: dayKey(), customer: { name: '', phone: '', area: '' }, property: 'Flat, 2 BHK', supply: 'single', earthResistance: 0, insulation: [{ circuit: 'Lighting', value: 0 }, { circuit: 'Power sockets', value: 0 }],
  rccbTripCurrent: 30, rccbTripTime: 25, polarityOk: true, observations: '', recommendations: '', technician: tech, result: 'pass',
});

const RESULT_TONE = { pass: 'green', attention: 'amber', fail: 'red' } as const;

export default function TestReports() {
  useTitle('Test reports');
  const state = useDB();
  const s = state.settings;
  const [draft, setDraft] = useState<Draft | null>(null);
  const set = (p: Partial<Draft>) => draft && setDraft({ ...draft, ...p });

  const save = () => {
    if (!draft) return;
    if (!draft.customer.name.trim() || !normalizePhone(draft.customer.phone) || !draft.customer.area) return toast({ tone: 'warning', title: 'Customer name, mobile and area are needed' });
    const r = state.saveTestReport({ ...draft, customer: { ...draft.customer, phone: normalizePhone(draft.customer.phone)! } });
    setDraft(null);
    toast({ title: `${r.number} saved` });
    void downloadTestReportPdf(r, s);
  };

  return (
    <>
      <PageHeader title="Test reports" hint="Fill in the electrical readings on site and hand the customer a branded report." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setDraft(blank(s.team[1]?.name ?? s.ownerName))}>New report</Button>} />
      <DataTable
        rows={state.testReports}
        rowKey={(r) => r.id}
        onRowClick={(r) => setDraft({ ...r })}
        empty="No reports yet."
        columns={[
          { key: 'n', header: 'Report', phone: 'note', cell: (r) => <div><p className="font-semibold max-sm:font-medium">{r.number}</p><p className="text-[13px] text-ink-500">{formatDate(r.date)}</p></div> },
          { key: 'c', header: 'Customer', phone: 'title', cell: (r) => <div><p className="font-medium max-sm:font-semibold">{r.customer.name}</p><p className="text-[13px] text-ink-500">{r.customer.area}</p></div> },
          { key: 'p', header: 'Property', phone: 'body', cell: (r) => <span className="text-ink-800">{r.property}</span> },
          { key: 'e', header: 'Earth', align: 'right', phone: 'hide', cell: (r) => <span className="tabular-nums">{r.earthResistance} Ω</span> },
          { key: 'res', header: 'Result', phone: 'aside', cell: (r) => <Badge tone={RESULT_TONE[r.result]} dot>{r.result === 'pass' ? 'Pass' : r.result === 'attention' ? 'Needs attention' : 'Fail'}</Badge> },
          { key: 'd', header: '', align: 'right', cell: (r) => <Button size="sm" variant="ghost" className="max-sm:ring-1 max-sm:ring-inset max-sm:ring-ink-900/15" icon={<Download className="h-3.5 w-3.5" />} onClick={(e) => { e.stopPropagation(); void downloadTestReportPdf(r, s); }}>PDF</Button> },
        ]}
      />
      <Drawer open={!!draft} onClose={() => setDraft(null)} title={draft?.number ? `Edit ${draft.number}` : 'New test report'} size="lg" footer={<><Button variant="ghost" onClick={() => setDraft(null)}>Cancel</Button><Button icon={<Download className="h-4 w-4" />} onClick={save}>Save and download PDF</Button></>}>
        {draft && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" htmlFor="tr-n"><Input id="tr-n" value={draft.customer.name} onChange={(e) => set({ customer: { ...draft.customer, name: e.target.value } })} /></Field>
              <Field label="Mobile" htmlFor="tr-p"><Input id="tr-p" inputMode="tel" value={draft.customer.phone} onChange={(e) => set({ customer: { ...draft.customer, phone: e.target.value } })} /></Field>
              <Field label="Area" htmlFor="tr-a"><AreaPicker id="tr-a" areas={state.areas} value={draft.customer.area} onChange={(v) => set({ customer: { ...draft.customer, area: v } })} /></Field>
              <Field label="Address" htmlFor="tr-ad" optional><Input id="tr-ad" value={draft.customer.address ?? ''} onChange={(e) => set({ customer: { ...draft.customer, address: e.target.value } })} /></Field>
              <Field label="Property" htmlFor="tr-pr"><Input id="tr-pr" value={draft.property} onChange={(e) => set({ property: e.target.value })} /></Field>
              <Field label="Date" htmlFor="tr-d"><Input id="tr-d" type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} /></Field>
            </div>
            <Field label="Supply"><Segmented value={draft.supply} onChange={(v) => set({ supply: v })} options={[{ value: 'single', label: 'Single phase' }, { value: 'three', label: 'Three phase' }]} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Earth resistance" htmlFor="tr-e"><NumberInput id="tr-e" step={0.1} suffix="Ω" value={draft.earthResistance} onChange={(v) => set({ earthResistance: v })} /></Field>
              <Field label="RCCB trip current" htmlFor="tr-rc"><NumberInput id="tr-rc" suffix="mA" value={draft.rccbTripCurrent} onChange={(v) => set({ rccbTripCurrent: v })} /></Field>
              <Field label="RCCB trip time" htmlFor="tr-rt"><NumberInput id="tr-rt" suffix="ms" value={draft.rccbTripTime} onChange={(v) => set({ rccbTripTime: v })} /></Field>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between"><p className="text-[15px] sm:text-sm font-medium">Insulation resistance by circuit (MΩ)</p><Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ insulation: [...draft.insulation, { circuit: 'Circuit', value: 0 }] })}>Add circuit</Button></div>
              <div className="space-y-2">
                {draft.insulation.map((c, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={c.circuit} onChange={(e) => set({ insulation: draft.insulation.map((x, k) => (k === i ? { ...x, circuit: e.target.value } : x)) })} />
                    <NumberInput className="w-32 shrink-0" step={0.5} suffix="MΩ" value={c.value} onChange={(v) => set({ insulation: draft.insulation.map((x, k) => (k === i ? { ...x, value: v } : x)) })} />
                    <button type="button" onClick={() => set({ insulation: draft.insulation.filter((_, k) => k !== i) })} className="grid w-10 shrink-0 place-items-center rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove circuit"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
            <Switch checked={draft.polarityOk} onChange={(v) => set({ polarityOk: v })} label="Polarity correct on all points checked" />
            <Field label="Observations" htmlFor="tr-o"><Textarea id="tr-o" rows={3} value={draft.observations} onChange={(e) => set({ observations: e.target.value })} /></Field>
            <Field label="Recommendations" htmlFor="tr-r"><Textarea id="tr-r" rows={3} value={draft.recommendations} onChange={(e) => set({ recommendations: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tested by" htmlFor="tr-t"><Select id="tr-t" value={draft.technician} onChange={(e) => set({ technician: e.target.value })} options={s.team.map((m) => ({ value: m.name, label: m.name }))} /></Field>
              <Field label="Overall result"><Segmented full value={draft.result} onChange={(v) => set({ result: v })} options={[{ value: 'pass', label: 'Pass' }, { value: 'attention', label: 'Attention' }, { value: 'fail', label: 'Fail' }]} /></Field>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
