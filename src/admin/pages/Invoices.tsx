import { useState } from 'react';
import { BellRing, Download, Plus } from 'lucide-react';
import type { Payment } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { dayKey, formatDate, formatINR, waLink } from '@/lib/utils';
import { invoiceDue, invoicePaid, invoiceStatus, totalsOf } from '@/lib/quote';
import { paymentReminderText } from '@/lib/messages';
import { downloadDocPdf } from '@/lib/pdf';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState } from '@/components/ui/Feedback';
import { Drawer, Modal } from '@/components/ui/Overlay';
import { Field, Input, Select } from '@/components/ui/Field';
import { DataTable, INVOICE_TONE, KV, NumberInput, PageHeader, StatCard } from '../ui';
import { sendsWhatsApp } from '@/store/sync';

export default function Invoices() {
  useTitle('Invoices');
  const state = useDB();
  const s = state.settings;
  const [openId, setOpenId] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const [pay, setPay] = useState<{ amount: number; mode: Payment['mode']; at: string; note: string }>({ amount: 0, mode: 'UPI', at: dayKey(), note: '' });
  const inv = state.invoices.find((i) => i.id === openId);
  const due = state.invoices.reduce((a, i) => a + invoiceDue(i), 0);
  const collected = state.invoices.reduce((a, i) => a + invoicePaid(i), 0);
  const overdue = state.invoices.filter((i) => invoiceStatus(i) === 'overdue');
  const ready = state.quotes.filter((q) => q.status === 'accepted' && !state.invoices.some((i) => i.quoteId === q.id));

  const pdf = (id: string) => {
    const i = state.invoices.find((x) => x.id === id);
    if (!i) return;
    return downloadDocPdf({ kind: 'Tax invoice', number: i.number, date: i.date, dueDate: i.dueDate, customer: i.customer, lines: i.lines, discount: i.discount, gstIncluded: i.gstIncluded, payments: i.payments, payAmount: invoiceDue(i), settings: s });
  };

  return (
    <>
      <PageHeader title="Invoices and payments" description="GST invoices made from accepted quotations, with advances and balances tracked." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setPick(true)}>New invoice</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="To collect" value={formatINR(due)} sub={`${state.invoices.filter((i) => invoiceDue(i) > 0).length} invoices with a balance`} />
        <StatCard label="Overdue" value={overdue.length} sub={overdue.length ? formatINR(overdue.reduce((a, i) => a + invoiceDue(i), 0)) : 'Nothing overdue'} />
        <StatCard label="Collected" value={formatINR(collected)} sub="All recorded payments" />
      </div>
      <DataTable
        rows={state.invoices}
        rowKey={(i) => i.id}
        onRowClick={(i) => { setOpenId(i.id); setPay({ amount: invoiceDue(i), mode: 'UPI', at: dayKey(), note: '' }); }}
        empty="No invoices yet."
        columns={[
          { key: 'n', header: 'Invoice', cell: (i) => <div><p className="font-semibold">{i.number}</p><p className="text-xs text-mist-500">{formatDate(i.date)}</p></div> },
          { key: 'c', header: 'Customer', cell: (i) => <div><p className="font-medium">{i.customer.name}</p><p className="text-xs text-mist-500">{i.customer.area}</p></div> },
          { key: 't', header: 'Total', align: 'right', cell: (i) => <span className="tabular-nums">{formatINR(totalsOf(i).total)}</span> },
          { key: 'p', header: 'Paid', align: 'right', cell: (i) => <span className="tabular-nums text-emerald-700">{formatINR(invoicePaid(i))}</span> },
          { key: 'd', header: 'Balance', align: 'right', cell: (i) => <span className="font-semibold tabular-nums">{formatINR(invoiceDue(i))}</span> },
          { key: 'due', header: 'Due', cell: (i) => <span className="whitespace-nowrap text-mist-500">{formatDate(i.dueDate)}</span> },
          { key: 's', header: 'Status', cell: (i) => { const st = invoiceStatus(i); return <Badge tone={INVOICE_TONE[st]} dot>{st}</Badge>; } },
        ]}
      />
      <Drawer open={!!inv} onClose={() => setOpenId(null)} title={inv?.number ?? ''} description={inv ? `${inv.customer.name} · ${formatDate(inv.date)}` : ''} size="lg"
        footer={inv && <><Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => pdf(inv.id)}>Invoice PDF</Button>{invoiceDue(inv) > 0 && <Button variant="whatsapp" icon={<BellRing className="h-4 w-4" />} onClick={() => { state.remindPayment(inv.id); if (!sendsWhatsApp()) window.open(waLink(inv.customer.phone, paymentReminderText(inv, s)), '_blank', 'noopener'); }}>Send reminder</Button>}</>}>
        {inv && (() => {
          const t = totalsOf(inv);
          return (
            <div className="space-y-6">
              <div className="divide-y divide-mist-100 rounded-xl border border-mist-200 px-4">
                <KV label="Taxable value">{formatINR(t.taxable)}</KV>
                <KV label={inv.gstIncluded ? 'CGST + SGST (included)' : 'CGST + SGST'}>{formatINR(t.gst)}</KV>
                <KV label="Total">{formatINR(t.total)}</KV>
                <KV label="Paid"><span className="text-emerald-700">{formatINR(invoicePaid(inv))}</span></KV>
                <KV label="Balance"><span className="text-lg font-semibold">{formatINR(invoiceDue(inv))}</span></KV>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Payments</p>
                {inv.payments.length === 0 ? <p className="text-sm text-mist-500">No payments recorded.</p> : (
                  <ul className="divide-y divide-mist-100 rounded-xl border border-mist-200">
                    {inv.payments.map((p) => <li key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm"><span>{formatDate(p.at)} · {p.mode}{p.note ? ` · ${p.note}` : ''}</span><span className="font-semibold tabular-nums">{formatINR(p.amount)}</span></li>)}
                  </ul>
                )}
              </div>
              {invoiceDue(inv) > 0 && (
                <div className="rounded-2xl bg-mist-50 p-4">
                  <p className="mb-3 text-sm font-semibold">Record a payment</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Amount" htmlFor="pay-a"><NumberInput id="pay-a" prefix="₹" value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} /></Field>
                    <Field label="Mode" htmlFor="pay-m"><Select id="pay-m" value={pay.mode} onChange={(e) => setPay({ ...pay, mode: e.target.value as Payment['mode'] })} options={['UPI', 'Cash', 'Bank transfer', 'Card'].map((m) => ({ value: m, label: m }))} /></Field>
                    <Field label="Date" htmlFor="pay-d"><Input id="pay-d" type="date" value={pay.at} onChange={(e) => setPay({ ...pay, at: e.target.value })} /></Field>
                  </div>
                  <Input className="mt-3" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="Note (optional), e.g. UPI ref no." />
                  <Button className="mt-3" variant="dark" disabled={pay.amount <= 0} onClick={() => { state.addPayment(inv.id, { amount: pay.amount, mode: pay.mode, at: new Date(pay.at).toISOString(), note: pay.note || undefined }); toast({ title: `${formatINR(pay.amount)} recorded` }); setPay({ ...pay, amount: Math.max(0, invoiceDue(inv) - pay.amount), note: '' }); }}>Record payment</Button>
                </div>
              )}
            </div>
          );
        })()}
      </Drawer>
      <Modal open={pick} onClose={() => setPick(false)} title="New invoice" description="Made from an accepted quotation.">
        {ready.length === 0 ? <EmptyState title="Every accepted quotation already has an invoice" /> : (
          <ul className="space-y-2">
            {ready.map((q) => (
              <li key={q.id}><button type="button" onClick={() => { const i = state.createInvoice(q.id); setPick(false); if (i) { setOpenId(i.id); setPay({ amount: invoiceDue(i), mode: 'UPI', at: dayKey(), note: '' }); toast({ title: `${i.number} created` }); } }} className="flex w-full items-center justify-between rounded-xl border border-mist-200 px-4 py-3 text-left hover:bg-mist-50"><span><span className="block font-semibold">{q.customer.name}</span><span className="text-xs text-mist-500">{q.number}</span></span><span className="font-semibold tabular-nums">{formatINR(totalsOf(q).total)}</span></button></li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
