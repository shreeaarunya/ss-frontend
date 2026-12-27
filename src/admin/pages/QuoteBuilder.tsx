import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Copy, Download, FileCheck, Plus, ReceiptIndianRupee, Save, Search, Send, Trash, Wrench, X } from 'lucide-react';
import type { Quote, QuoteLine } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, amountInWords, cn, copyText, dayKey, formatDate, formatDateTime, formatINR, formatINR2, normalizePhone, plural, sum, uid, waLink } from '@/lib/utils';
import { lineAmount, totalsOf } from '@/lib/quote';
import { availableCredits } from '@/lib/referrals';
import { customerLink, quoteCustomerText } from '@/lib/messages';
import { downloadDocPdf } from '@/lib/pdf';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Overlay';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { NumberInput, PageHeader, QUOTE_STATUS, Section, StatusBadge } from '../ui';
import { sendsWhatsApp } from '@/store/sync';

export function ScheduleJobModal({ quote, open, onClose }: { quote: Quote; open: boolean; onClose: () => void }) {
  const settings = useDB((s) => s.settings);
  const createJob = useDB((s) => s.createJob);
  const nav = useNavigate();
  const techs = settings.team.filter((t) => t.role !== 'Owner');
  const [date, setDate] = useState(dayKey(addDays(new Date(), 2)));
  const [slot, setSlot] = useState(settings.slots[0] ?? '10:00 AM');
  const [tech, setTech] = useState(techs[0]?.name ?? settings.ownerName);
  return (
    <Modal open={open} onClose={onClose} title="Schedule the job" description={`${quote.number} · ${quote.customer.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button icon={<Wrench className="h-4 w-4" />} onClick={() => { const j = createJob(quote.id, date, slot, tech); onClose(); if (j) { toast({ title: `Job ${j.number} scheduled`, description: `${formatDate(date)} at ${slot} with ${tech}` }); nav(`/admin/jobs/${j.id}`); } }}>Schedule</Button></>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" htmlFor="sj-d"><Input id="sj-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Time" htmlFor="sj-s"><Select id="sj-s" value={slot} onChange={(e) => setSlot(e.target.value)} options={settings.slots.map((x) => ({ value: x, label: x }))} /></Field>
        <Field label="Technician" htmlFor="sj-t"><Select id="sj-t" value={tech} onChange={(e) => setTech(e.target.value)} options={settings.team.map((t) => ({ value: t.name, label: t.name }))} /></Field>
      </div>
    </Modal>
  );
}

function ItemPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (l: QuoteLine) => void }) {
  const items = useDB((s) => s.priceItems);
  const tiers = useDB((s) => s.estimator.tiers);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => i.active && (!t || [i.name, i.key, i.category, i.brand].some((v) => v.toLowerCase().includes(t)))).slice(0, 60);
  }, [items, q]);
  return (
    <Modal open={open} onClose={onClose} title="Add from price list" size="lg">
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
        <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cameras, cable, labour…" autoFocus />
      </div>
      <ul className="max-h-[52vh] divide-y divide-mist-100 overflow-y-auto rounded-xl border border-mist-200">
        {list.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => onPick({ id: uid('ql_'), key: i.key, name: i.name, hsn: i.hsn, qty: 1, unit: i.unit, rate: i.rate, gst: i.gst, cost: i.cost, category: i.category === 'Labour' ? 'labour' : i.category === 'Cabling' ? 'cabling' : i.category === 'Accessories' ? 'accessories' : 'equipment' })} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-mist-50">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{i.name}</span>
                <span className="text-xs text-mist-500">{i.category}{i.tier !== 'all' ? ` · ${tiers[i.tier].name}` : ''} · per {i.unit}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{formatINR(i.rate)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export default function QuoteBuilder() {
  const { id } = useParams();
  const state = useDB();
  const nav = useNavigate();
  const saved = state.quotes.find((x) => x.id === id);
  const [draft, setDraft] = useState<Quote | undefined>(saved);
  const [picker, setPicker] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  useTitle(saved ? `${saved.number}` : 'Quotation');

  useEffect(() => {
    if (saved && (!draft || draft.id !== saved.id)) setDraft(saved);
    // keep local edits; only reset when switching quotations
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved?.id]);

  useEffect(() => {
    if (saved && draft && saved.status !== draft.status) setDraft({ ...draft, status: saved.status, acceptedAt: saved.acceptedAt, sentAt: saved.sentAt, version: saved.version, versions: saved.versions });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved?.status, saved?.version]);

  if (!saved || !draft) {
    return <div className="py-20 text-center"><p className="text-lg font-semibold">Quotation not found.</p><Link to="/admin/quotes" className="link mt-2 inline-block">Back to quotations</Link></div>;
  }

  const s = state.settings;
  const t = totalsOf(draft);
  const dirty = JSON.stringify({ ...draft, updatedAt: '' }) !== JSON.stringify({ ...saved, updatedAt: '' });
  const set = (patch: Partial<Quote>) => setDraft({ ...draft, ...patch });
  const setLine = (lid: string, patch: Partial<QuoteLine>) => set({ lines: draft.lines.map((l) => (l.id === lid ? { ...l, ...patch } : l)) });
  const job = state.jobs.find((j) => j.quoteId === saved.id);
  const invoice = state.invoices.find((i) => i.quoteId === saved.id);
  const margin = t.taxable > 0 ? Math.round((t.margin / t.taxable) * 100) : 0;
  const phoneOk = !!normalizePhone(draft.customer.phone);

  const save = () => {
    state.saveQuote(draft);
    toast({ title: 'Saved', description: saved.status === 'sent' && t.total !== totalsOf(saved).total ? 'A new version was created because the total changed.' : undefined });
  };
  const send = () => {
    if (!phoneOk) return toast({ tone: 'warning', title: 'Add the customer’s mobile number first' });
    if (!draft.lines.length) return toast({ tone: 'warning', title: 'Add at least one item' });
    state.saveQuote(draft);
    const q = state.sendQuote(draft.id);
    const auto = sendsWhatsApp();
    if (q && !auto) window.open(waLink(q.customer.phone, quoteCustomerText(q, s)), '_blank', 'noopener');
    toast({ title: `${draft.number} sent`, description: auto ? 'The message with the customer’s link went out on WhatsApp.' : 'WhatsApp opened with the message and the customer’s link.' });
  };
  // Referral credit: the customer's unused rewards for friends they brought.
  const credits = draft.referralCredit ? [] : availableCredits(state.referrals, draft.customer.phone, s.referral);
  const creditTotal = sum(credits.map((r) => r.reward));
  const canCredit = draft.status !== 'accepted' && draft.status !== 'declined';
  const changeCredit = (apply: boolean) => {
    state.saveQuote(draft);
    if (apply) {
      const amount = state.applyReferralCredit(draft.id);
      toast({ title: `${formatINR(amount)} referral credit applied`, description: 'It is included in the discount.' });
    } else {
      state.removeReferralCredit(draft.id);
      toast({ title: 'Referral credit removed', description: 'The customer can use it on another job.' });
    }
    const latest = useDB.getState().quotes.find((x) => x.id === draft.id);
    if (latest) setDraft(latest);
  };
  const pdf = () => downloadDocPdf({ kind: 'Quotation', number: draft.number, date: draft.sentAt ?? draft.createdAt, validTill: addDays(draft.sentAt ?? draft.createdAt, draft.validDays).toISOString(), title: draft.title, customer: draft.customer, lines: draft.lines, discount: draft.discount, gstIncluded: draft.gstIncluded, notes: draft.notes ? [draft.notes] : [], payAmount: Math.round((t.total * s.advancePercent) / 100), settings: s });

  return (
    <>
      <PageHeader
        back={{ to: '/admin/quotes', label: 'Quotations' }}
        title={<span className="flex flex-wrap items-center gap-3">{draft.number}<StatusBadge map={QUOTE_STATUS} value={draft.status} /><span className="text-base font-normal text-mist-400">v{draft.version}</span></span>}
        description={draft.leadId ? <Link to={`/admin/enquiries/${draft.leadId}`} className="hover:underline">From enquiry · {draft.customer.name}</Link> : 'Created in the admin panel'}
        actions={
          <>
            <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={pdf}>PDF</Button>
            <Button variant="outline" icon={<Save className="h-4 w-4" />} onClick={save} disabled={!dirty}>{dirty ? 'Save' : 'Saved'}</Button>
            {draft.status !== 'accepted' && <Button variant="whatsapp" icon={<WhatsAppIcon className="h-4 w-4" />} onClick={send}>{draft.status === 'sent' ? 'Send again' : 'Send on WhatsApp'}</Button>}
          </>
        }
      />

      {draft.status === 'accepted' && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><Check className="h-4 w-4" />Accepted {saved.acceptedAt ? formatDateTime(saved.acceptedAt) : ''}{saved.paymentClaimedAt ? ' · customer says the advance is paid' : ''}</p>
          <div className="flex flex-wrap gap-2">
            {job ? <Button size="sm" variant="dark" onClick={() => nav(`/admin/jobs/${job.id}`)} icon={<Wrench className="h-3.5 w-3.5" />}>Open job {job.number}</Button> : <Button size="sm" variant="dark" icon={<Wrench className="h-3.5 w-3.5" />} onClick={() => setScheduling(true)}>Schedule job</Button>}
            {invoice ? <Button size="sm" variant="outline" onClick={() => nav('/admin/invoices')} icon={<ReceiptIndianRupee className="h-3.5 w-3.5" />}>{invoice.number}</Button> : <Button size="sm" variant="outline" icon={<ReceiptIndianRupee className="h-3.5 w-3.5" />} onClick={() => { const inv = state.createInvoice(saved.id); if (inv) { toast({ title: `Invoice ${inv.number} created` }); nav('/admin/invoices'); } }}>Create invoice</Button>}
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Section title="Customer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="q-n"><Input id="q-n" value={draft.customer.name} onChange={(e) => set({ customer: { ...draft.customer, name: e.target.value } })} /></Field>
              <Field label="Mobile" htmlFor="q-p" error={draft.customer.phone && !phoneOk ? 'Enter a 10-digit mobile number' : undefined}><Input id="q-p" inputMode="tel" value={draft.customer.phone} onChange={(e) => set({ customer: { ...draft.customer, phone: e.target.value } })} /></Field>
              <Field label="Email" htmlFor="q-e" optional><Input id="q-e" value={draft.customer.email ?? ''} onChange={(e) => set({ customer: { ...draft.customer, email: e.target.value } })} /></Field>
              <Field label="Area" htmlFor="q-a"><AreaPicker id="q-a" areas={state.areas} value={draft.customer.area} onChange={(v) => set({ customer: { ...draft.customer, area: v } })} /></Field>
              <Field className="sm:col-span-2" label="Address" htmlFor="q-ad" optional><Input id="q-ad" value={draft.customer.address ?? ''} onChange={(e) => set({ customer: { ...draft.customer, address: e.target.value } })} /></Field>
            </div>
          </Section>

          <Section title="Items" description="Rates come from your price list; change any of them for this customer." actions={<><Button size="sm" variant="outline" icon={<Search className="h-3.5 w-3.5" />} onClick={() => setPicker(true)}>From price list</Button><Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ lines: [...draft.lines, { id: uid('ql_'), name: '', hsn: '9954', qty: 1, unit: 'job', rate: 0, gst: 18, cost: 0 }] })}>Custom line</Button></>} bodyClass="p-0">
            <Field className="px-5 pt-5" label="Title on the quotation" htmlFor="q-title"><Input id="q-title" value={draft.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-mist-50/80">
                  <tr className="border-y border-mist-200 text-left text-xs uppercase tracking-wider text-mist-500">
                    <th className="py-2.5 pl-5 pr-2 font-semibold">Item</th>
                    <th className="w-[76px] px-1.5 py-2.5 font-semibold">HSN</th>
                    <th className="w-[76px] px-1.5 py-2.5 text-right font-semibold">Qty</th>
                    <th className="w-[60px] px-1.5 py-2.5 font-semibold">Unit</th>
                    <th className="w-[96px] px-1.5 py-2.5 text-right font-semibold">Rate ₹</th>
                    <th className="w-[64px] px-1.5 py-2.5 text-right font-semibold">GST %</th>
                    <th className="w-[96px] px-1.5 py-2.5 text-right font-semibold">Amount</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist-100">
                  {draft.lines.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="py-2 pl-3 pr-2">
                        <input value={l.name} onChange={(e) => setLine(l.id, { name: e.target.value })} placeholder="Item name" className="w-full rounded-lg border border-transparent px-2 py-1.5 font-medium hover:border-mist-200 focus:border-flame-500 focus:outline-none" />
                        <input value={l.detail ?? ''} onChange={(e) => setLine(l.id, { detail: e.target.value })} placeholder="Detail (optional)" className="w-full rounded-lg border border-transparent px-2 py-1 text-xs text-mist-500 hover:border-mist-200 focus:border-flame-500 focus:outline-none" />
                      </td>
                      <td className="px-1.5 py-2"><input value={l.hsn} onChange={(e) => setLine(l.id, { hsn: e.target.value })} className="w-full rounded-lg border border-mist-200 px-2 py-1.5 text-xs" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.qty} min={0} step="any" onChange={(e) => setLine(l.id, { qty: Number(e.target.value) })} className="w-full rounded-lg border border-mist-200 px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-2"><input value={l.unit} onChange={(e) => setLine(l.id, { unit: e.target.value })} className="w-full rounded-lg border border-mist-200 px-2 py-1.5 text-xs" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.rate} min={0} onChange={(e) => setLine(l.id, { rate: Number(e.target.value) })} className="w-full rounded-lg border border-mist-200 px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.gst} min={0} onChange={(e) => setLine(l.id, { gst: Number(e.target.value) })} className="w-full rounded-lg border border-mist-200 px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-3 text-right font-semibold tabular-nums">{formatINR(lineAmount(l))}</td>
                      <td className="py-2 pr-3"><button type="button" onClick={() => set({ lines: draft.lines.filter((x) => x.id !== l.id) })} className="rounded-lg p-1.5 text-mist-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove line"><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {draft.lines.length === 0 && <p className="px-5 py-10 text-center text-sm text-mist-500">No items yet. Add them from the price list.</p>}
            </div>
          </Section>

          <Section title="Notes for the customer">
            <Textarea rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Includes two camera positions agreed at the site visit. Cable through the false ceiling." />
            <p className="mt-2 text-xs text-mist-500">Your standard terms from Settings are added to every quotation.</p>
          </Section>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          {(draft.referralCredit || (creditTotal > 0 && canCredit)) && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
              {draft.referralCredit ? (
                <>
                  <p className="font-semibold text-emerald-800">{formatINR(draft.referralCredit.amount)} referral credit is in the discount</p>
                  <p className="mt-1 text-emerald-700">For {plural(draft.referralCredit.ids.length, 'friend')} this customer referred. Taken off automatically.</p>
                  {canCredit && <button type="button" onClick={() => changeCredit(false)} className="mt-2 font-medium text-emerald-800 underline underline-offset-2">Remove it</button>}
                </>
              ) : (
                <>
                  <p className="font-semibold text-emerald-800">{formatINR(creditTotal)} referral credit to use</p>
                  <p className="mt-1 text-emerald-700">This customer referred {plural(credits.length, 'friend')} whose work is done.</p>
                  <Button size="sm" className="mt-3" onClick={() => changeCredit(true)}>Take it off this quotation</Button>
                </>
              )}
            </div>
          )}
          <Section title="Totals">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-mist-500">Subtotal</span><span className="tabular-nums">{formatINR(t.subtotal)}</span></div>
              <div className="flex items-center justify-between gap-3"><span className="text-mist-500">Discount</span><NumberInput className="w-32" prefix="₹" value={draft.discount} onChange={(v) => set({ discount: Math.max(0, v) })} aria-label="Discount" /></div>
              <div className="flex justify-between"><span className="text-mist-500">Taxable value</span><span className="tabular-nums">{formatINR(t.taxable)}</span></div>
              <div className="flex justify-between"><span className="text-mist-500">CGST{draft.gstIncluded ? ' (included)' : ''}</span><span className="tabular-nums">{formatINR2(t.cgst)}</span></div>
              <div className="flex justify-between"><span className="text-mist-500">SGST{draft.gstIncluded ? ' (included)' : ''}</span><span className="tabular-nums">{formatINR2(t.sgst)}</span></div>
              {t.roundOff !== 0 && <div className="flex justify-between"><span className="text-mist-500">Round off</span><span className="tabular-nums">{t.roundOff > 0 ? '+' : '-'}{formatINR2(Math.abs(t.roundOff))}</span></div>}
            </div>
            <div className="mt-4 rounded-xl bg-ink-950 p-4 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-300">Total, incl. GST</p>
              <p className="text-4xl font-semibold tracking-[-0.035em] tabular-nums">{formatINR(t.total)}</p>
              <p className="mt-1 text-xs text-ink-300">{amountInWords(t.total)}</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-mist-50 p-3"><p className="text-xs text-mist-500">Advance ({s.advancePercent}%)</p><p className="font-semibold tabular-nums">{formatINR(Math.round((t.total * s.advancePercent) / 100))}</p></div>
              <div className={cn('rounded-xl p-3', margin < 15 ? 'bg-red-50' : 'bg-emerald-50')}><p className="text-xs text-mist-500">Your margin</p><p className={cn('font-semibold tabular-nums', margin < 15 ? 'text-red-700' : 'text-emerald-800')}>{formatINR(t.margin)} · {margin}%</p></div>
            </div>
            <Switch className="mt-4" checked={!!draft.gstIncluded} onChange={(v) => set({ gstIncluded: v || undefined })} label="Rates include GST" description={draft.gstIncluded ? 'The tax is part of the rates above.' : 'The tax is added on top of the rates.'} />
            <Field className="mt-4" label="Valid for (days)" htmlFor="q-vd"><NumberInput id="q-vd" value={draft.validDays} onChange={(v) => set({ validDays: Math.max(1, Math.round(v)) })} /></Field>
            {dirty && <Button className="mt-4" full icon={<Save className="h-4 w-4" />} onClick={save}>Save changes</Button>}
          </Section>

          <Section title="Customer link">
            <p className="break-all rounded-lg bg-mist-50 p-2.5 font-mono text-xs text-mist-600">{customerLink(s, draft.token)}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={async () => toast({ title: (await copyText(customerLink(s, draft.token))) ? 'Link copied' : 'Could not copy' })}>Copy</Button>
              <a href={`/q/${draft.token}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center justify-center rounded-xl border border-mist-300 text-sm font-semibold hover:bg-mist-50">Preview</a>
            </div>
          </Section>

          <Section title="Status and history">
            <div className="flex flex-wrap gap-2">
              {draft.status === 'sent' && <Button size="sm" variant="soft" icon={<FileCheck className="h-3.5 w-3.5" />} onClick={() => { state.setQuoteStatus(draft.id, 'accepted'); toast({ title: 'Marked accepted' }); }}>Mark accepted</Button>}
              {draft.status === 'sent' && <Button size="sm" variant="ghost" onClick={() => state.setQuoteStatus(draft.id, 'declined')}>Mark declined</Button>}
              {draft.status === 'draft' && <Button size="sm" variant="ghost" icon={<Send className="h-3.5 w-3.5" />} onClick={send}>Send</Button>}
            </div>
            {saved.versions.length > 0 ? (
              <ol className="mt-4 space-y-2 text-sm">
                {[...saved.versions].reverse().map((v) => (
                  <li key={v.version} className="flex justify-between"><span>Version {v.version} · {formatDate(v.at)}</span><span className="font-semibold tabular-nums">{formatINR(v.total)}</span></li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-mist-500">Not sent yet.</p>}
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Badge tone="neutral">Created {formatDate(saved.createdAt)}</Badge>
              {saved.sentAt && <Badge tone="amber">Sent {formatDate(saved.sentAt)}</Badge>}
            </div>
            <button type="button" onClick={() => { if (window.confirm(`Delete ${saved.number}?`)) { state.deleteQuote(saved.id); nav('/admin/quotes'); } }} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-mist-400 hover:text-red-600"><Trash className="h-4 w-4" />Delete quotation</button>
          </Section>
        </div>
      </div>
      <ItemPicker open={picker} onClose={() => setPicker(false)} onPick={(l) => { set({ lines: [...draft.lines, l] }); setPicker(false); }} />
      {saved.status === 'accepted' && <ScheduleJobModal quote={saved} open={scheduling} onClose={() => setScheduling(false)} />}
    </>
  );
}
