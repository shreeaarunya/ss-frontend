import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, Copy, Download, FileCheck, Plus, ReceiptIndianRupee, Save, Search, Send, Trash, Wrench, X } from 'lucide-react';
import type { Quote, QuoteLine } from '@/types';
import { emailOf, useDB } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, amountInWords, cn, copyText, dayKey, formatDate, formatDateTime, formatINR, formatINR2, isEmail, normalizePhone, plural, sum, uid } from '@/lib/utils';
import { advanceFor, lineAmount, totalsOf } from '@/lib/quote';
import { availableCredits } from '@/lib/referrals';
import { customerLink } from '@/lib/messages';
import { downloadDocPdf } from '@/lib/pdf';
import { Button, buttonClass } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Field, Input, inputBase, Select, Switch, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Overlay';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { NumberInput, PageHeader, QUOTE_STATUS, SaveBar, Section, SendButton, StatusBadge, useIsPhone } from '../ui';
import { sendOrOpen, sendsBy } from '../send';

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

/** The price list to add from. It stays open, so several items can be added in one go. */
function ItemPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (l: QuoteLine) => void }) {
  const items = useDB((s) => s.priceItems);
  const tiers = useDB((s) => s.estimator.tiers);
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  useEffect(() => {
    if (open) setAdded([]);
  }, [open]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => i.active && (!t || [i.name, i.key, i.category, i.brand].some((v) => v.toLowerCase().includes(t)))).slice(0, 60);
  }, [items, q]);
  return (
    <Modal open={open} onClose={onClose} title="Add from price list" size="lg" footer={<Button onClick={onClose}>{added.length ? `Done, ${plural(added.length, 'item')} added` : 'Done'}</Button>}>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <Input type="search" className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cameras, cable, labour…" aria-label="Search the price list" />
      </div>
      <ul className="max-h-[52dvh] divide-y divide-ink-900/[0.07] overflow-y-auto overscroll-contain rounded-xl border border-ink-900/[0.1]">
        {list.length === 0 && <li className="px-4 py-8 text-center text-[15px] text-ink-500">Nothing in the price list matches.</li>}
        {list.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => { setAdded((a) => [...a, i.id]); onPick({ id: uid('ql_'), key: i.key, name: i.name, hsn: i.hsn, qty: 1, unit: i.unit, rate: i.rate, gst: i.gst, cost: i.cost, category: i.category === 'Labour' ? 'labour' : i.category === 'Cabling' ? 'cabling' : i.category === 'Accessories' ? 'accessories' : 'equipment' }); }} className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-mist-50">
              <span className="min-w-0">
                <span className="block text-[15px] font-medium leading-snug text-ink-900 sm:text-sm">{i.name}</span>
                <span className="mt-0.5 block text-[13px] text-ink-500">{i.category}{i.tier !== 'all' ? ` · ${tiers[i.tier].name}` : ''} · per {i.unit}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[15px] font-semibold tabular-nums sm:text-sm">
                {added.includes(i.id) && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[13px] font-medium text-emerald-700"><Check className="h-3.5 w-3.5" strokeWidth={3} />{added.filter((x) => x === i.id).length}</span>}
                {formatINR(i.rate)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** A line of the quotation on a phone: what it is, then quantity × rate. The rest opens with a tap. */
function LineCard({ line: l, onChange, onRemove }: { line: QuoteLine; onChange: (patch: Partial<QuoteLine>) => void; onRemove: () => void }) {
  const label = (text: string) => <span className="mb-1 block text-[13px] text-ink-500">{text}</span>;
  return (
    <li className="px-4 py-4">
      <div className="flex items-start gap-1">
        <textarea value={l.name} rows={Math.max(1, Math.ceil(l.name.length / 28))} onChange={(e) => onChange({ name: e.target.value.replace(/\n/g, ' ') })} placeholder="Item name" aria-label="Item name" className={cn(inputBase, 'resize-none py-2.5 font-medium leading-snug')} />
        <button type="button" onClick={onRemove} className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-500 active:bg-red-50 active:text-red-600" aria-label={`Remove ${l.name || 'this line'}`}><X className="h-5 w-5" /></button>
      </div>
      <div className="mt-2.5 grid grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_minmax(0,0.9fr)] items-end gap-2.5">
        <label>{label(`Qty, ${l.unit}`)}<input type="number" inputMode="decimal" min={0} step="any" value={l.qty} onFocus={(e) => e.currentTarget.select()} onChange={(e) => onChange({ qty: Number(e.target.value) })} className={cn(inputBase, 'h-12 tabular-nums')} /></label>
        <label>{label('Rate, ₹')}<input type="number" inputMode="decimal" min={0} step="any" value={l.rate} onFocus={(e) => e.currentTarget.select()} onChange={(e) => onChange({ rate: Number(e.target.value) })} className={cn(inputBase, 'h-12 tabular-nums')} /></label>
        <p className="flex h-12 items-center justify-end text-[17px] font-semibold tabular-nums text-ink-950">{formatINR(lineAmount(l))}</p>
      </div>
      <details className="group mt-1">
        <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-1 text-[14px] font-medium text-ink-500 [&::-webkit-details-marker]:hidden">Detail, unit, GST and HSN<ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
        <div className="grid grid-cols-3 gap-2.5 pb-1">
          <label className="col-span-3">{label('Detail for the customer')}<input value={l.detail ?? ''} onChange={(e) => onChange({ detail: e.target.value })} className={cn(inputBase, 'h-12')} /></label>
          <label>{label('Unit')}<input value={l.unit} onChange={(e) => onChange({ unit: e.target.value })} className={cn(inputBase, 'h-12')} /></label>
          <label>{label('GST %')}<input type="number" inputMode="decimal" min={0} value={l.gst} onFocus={(e) => e.currentTarget.select()} onChange={(e) => onChange({ gst: Number(e.target.value) })} className={cn(inputBase, 'h-12 tabular-nums')} /></label>
          <label>{label('HSN')}<input value={l.hsn} onChange={(e) => onChange({ hsn: e.target.value })} className={cn(inputBase, 'h-12')} /></label>
        </div>
      </details>
    </li>
  );
}

export default function QuoteBuilder() {
  const { id } = useParams();
  const state = useDB();
  const nav = useNavigate();
  const saved = state.quotes.find((x) => x.id === id);
  const [draft, setDraft] = useState<Quote | undefined>(saved);
  const phone = useIsPhone();
  const features = useFeatures();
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
  const address = emailOf(state, draft.customer);
  const byEmail = sendsBy(features, address) === 'email';

  const save = () => {
    state.saveQuote(draft);
    toast({ title: 'Saved', description: saved.status === 'sent' && t.total !== totalsOf(saved).total ? 'A new version was created because the total changed.' : undefined });
  };
  const send = () => {
    if (!phoneOk) return toast({ tone: 'warning', title: 'Add the customer’s mobile number first' });
    if (draft.customer.email && !isEmail(draft.customer.email)) return toast({ tone: 'warning', title: 'Check the customer’s email address' });
    if (!draft.lines.length) return toast({ tone: 'warning', title: 'Add at least one item' });
    state.saveQuote(draft);
    sendOrOpen(state.sendQuote(draft.id), draft.number, draft.customer.phone);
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
        title={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{draft.number}<StatusBadge map={QUOTE_STATUS} value={draft.status} />{draft.version > 1 && <span className="text-[15px] font-normal text-ink-500">Version {draft.version}</span>}</span>}
        description={draft.leadId ? <Link to={`/admin/enquiries/${draft.leadId}`} className="hover:underline">From enquiry · {draft.customer.name}</Link> : 'Created in the admin panel'}
        actions={
          <>
            <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={pdf}>PDF</Button>
            <Button variant="outline" icon={<Save className="h-4 w-4" />} onClick={save} disabled={!dirty}>{dirty ? 'Save' : 'Saved'}</Button>
            {draft.status !== 'accepted' && <SendButton address={address} onClick={send}>{draft.status === 'sent' ? 'Send again' : byEmail ? 'Send by email' : 'Send on WhatsApp'}</SendButton>}
          </>
        }
      />

      {draft.status === 'accepted' && (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-[15px] sm:text-sm font-semibold text-emerald-900"><Check className="h-4 w-4" />Accepted {saved.acceptedAt ? formatDateTime(saved.acceptedAt) : ''}{saved.paymentClaimedAt ? ' · customer says the advance is paid' : ''}</p>
          <div className="flex flex-wrap gap-2">
            {job ? <Button size="sm" variant="dark" onClick={() => nav(`/admin/jobs/${job.id}`)} icon={<Wrench className="h-3.5 w-3.5" />}>Open job {job.number}</Button> : <Button size="sm" variant="dark" icon={<Wrench className="h-3.5 w-3.5" />} onClick={() => setScheduling(true)}>Schedule job</Button>}
            {invoice ? <Button size="sm" variant="outline" onClick={() => nav('/admin/invoices')} icon={<ReceiptIndianRupee className="h-3.5 w-3.5" />}>{invoice.number}</Button> : <Button size="sm" variant="outline" icon={<ReceiptIndianRupee className="h-3.5 w-3.5" />} onClick={() => { const inv = state.createInvoice(saved.id); if (inv) { toast({ title: `Invoice ${inv.number} created` }); nav('/admin/invoices'); } }}>Create invoice</Button>}
          </div>
        </div>
      )}

      <div className="grid gap-5 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5 sm:space-y-6">
          <Section title="Customer">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="q-n"><Input id="q-n" value={draft.customer.name} onChange={(e) => set({ customer: { ...draft.customer, name: e.target.value } })} /></Field>
              <Field label="Mobile" htmlFor="q-p" error={draft.customer.phone && !phoneOk ? 'Enter a 10-digit mobile number' : undefined}><Input id="q-p" inputMode="tel" value={draft.customer.phone} onChange={(e) => set({ customer: { ...draft.customer, phone: e.target.value } })} /></Field>
              <Field label="Email" htmlFor="q-e" optional error={draft.customer.email && !isEmail(draft.customer.email) ? 'Check the email address' : undefined} hint={!draft.customer.email && address ? `Goes to ${address}, from the enquiry.` : emailFirst(features) ? 'The quotation goes here until WhatsApp is connected.' : undefined}><Input id="q-e" type="email" autoComplete="off" value={draft.customer.email ?? ''} onChange={(e) => set({ customer: { ...draft.customer, email: e.target.value } })} /></Field>
              <Field label="Area" htmlFor="q-a"><AreaPicker id="q-a" areas={state.areas} value={draft.customer.area} onChange={(v) => set({ customer: { ...draft.customer, area: v } })} /></Field>
              <Field className="sm:col-span-2" label="Address" htmlFor="q-ad" optional><Input id="q-ad" value={draft.customer.address ?? ''} onChange={(e) => set({ customer: { ...draft.customer, address: e.target.value } })} /></Field>
            </div>
          </Section>

          <Section title="Items" description="Rates come from your price list; change any of them for this customer." actions={<><Button size="sm" variant="outline" icon={<Search className="h-3.5 w-3.5" />} onClick={() => setPicker(true)}>From price list</Button><Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ lines: [...draft.lines, { id: uid('ql_'), name: '', hsn: '9954', qty: 1, unit: 'job', rate: 0, gst: 18, cost: 0 }] })}>Custom line</Button></>} bodyClass="p-0">
            <Field className="px-4 pt-4 sm:px-5 sm:pt-5" label="Title on the quotation" htmlFor="q-title"><Input id="q-title" value={draft.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            {phone && (
              <ul className="mt-4 divide-y divide-ink-900/[0.08] border-t border-ink-900/[0.08]">
                {draft.lines.map((l) => <LineCard key={l.id} line={l} onChange={(patch) => setLine(l.id, patch)} onRemove={() => set({ lines: draft.lines.filter((x) => x.id !== l.id) })} />)}
              </ul>
            )}
            <div className="overflow-x-auto sm:mt-4">
              {!phone && <table className="w-full min-w-[700px] text-[15px] sm:text-sm">
                <thead className="bg-mist-50/80">
                  <tr className="border-y border-ink-900/[0.1] text-left text-[13px] text-ink-500">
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
                <tbody className="divide-y divide-ink-900/[0.07]">
                  {draft.lines.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="py-2 pl-3 pr-2">
                        <input value={l.name} onChange={(e) => setLine(l.id, { name: e.target.value })} placeholder="Item name" className="w-full rounded-lg border border-transparent px-2 py-1.5 font-medium hover:border-ink-900/[0.1] focus:border-flame-500 focus:outline-none" />
                        <input value={l.detail ?? ''} onChange={(e) => setLine(l.id, { detail: e.target.value })} placeholder="Detail (optional)" className="w-full rounded-lg border border-transparent px-2 py-1 text-[13px] text-ink-500 hover:border-ink-900/[0.1] focus:border-flame-500 focus:outline-none" />
                      </td>
                      <td className="px-1.5 py-2"><input value={l.hsn} onChange={(e) => setLine(l.id, { hsn: e.target.value })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-[13px]" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.qty} min={0} step="any" onChange={(e) => setLine(l.id, { qty: Number(e.target.value) })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-2"><input value={l.unit} onChange={(e) => setLine(l.id, { unit: e.target.value })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-[13px]" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.rate} min={0} onChange={(e) => setLine(l.id, { rate: Number(e.target.value) })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-2"><input type="number" value={l.gst} min={0} onChange={(e) => setLine(l.id, { gst: Number(e.target.value) })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="px-1.5 py-3 text-right font-semibold tabular-nums">{formatINR(lineAmount(l))}</td>
                      <td className="py-2 pr-3"><button type="button" onClick={() => set({ lines: draft.lines.filter((x) => x.id !== l.id) })} className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove line"><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>}
              {phone && draft.lines.length > 3 && <div className="border-t border-ink-900/[0.08] p-4"><Button full variant="outline" icon={<Plus className="h-4 w-4" />} onClick={() => setPicker(true)}>Add from the price list</Button></div>}
              {draft.lines.length === 0 && <p className="px-5 py-10 text-center text-[15px] sm:text-sm text-ink-500">No items yet. Add them from the price list.</p>}
            </div>
          </Section>

          <Section title="Notes for the customer">
            <Textarea rows={3} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. Includes two camera positions agreed at the site visit. Cable through the false ceiling." />
            <p className="mt-2 text-[13px] text-ink-500">Your standard terms from Settings are added to every quotation.</p>
          </Section>
        </div>

        <div className="space-y-5 sm:space-y-6 xl:sticky xl:top-24 xl:self-start">
          {(draft.referralCredit || (creditTotal > 0 && canCredit)) && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[15px] sm:text-sm">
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
            <div className="space-y-2 text-[15px] sm:text-sm">
              <div className="flex justify-between"><span className="text-ink-500">Subtotal</span><span className="tabular-nums">{formatINR(t.subtotal)}</span></div>
              <div className="flex items-center justify-between gap-3"><span className="text-ink-500">Discount</span><NumberInput small className="w-36" prefix="₹" value={draft.discount} onChange={(v) => set({ discount: Math.max(0, v) })} aria-label="Discount" /></div>
              <div className="flex justify-between"><span className="text-ink-500">Taxable value</span><span className="tabular-nums">{formatINR(t.taxable)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">CGST{draft.gstIncluded ? ' (included)' : ''}</span><span className="tabular-nums">{formatINR2(t.cgst)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">SGST{draft.gstIncluded ? ' (included)' : ''}</span><span className="tabular-nums">{formatINR2(t.sgst)}</span></div>
              {t.roundOff !== 0 && <div className="flex justify-between"><span className="text-ink-500">Round off</span><span className="tabular-nums">{t.roundOff > 0 ? '+' : '-'}{formatINR2(Math.abs(t.roundOff))}</span></div>}
            </div>
            <div className="mt-4 rounded-xl bg-ink-900 p-4 text-white">
              <p className="text-[14px] font-medium text-ink-200">Total, incl. GST</p>
              <p className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.035em] tabular-nums">{formatINR(t.total)}</p>
              <p className="mt-2 text-[13px] leading-snug text-ink-200">{amountInWords(t.total)}</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-[15px] sm:text-sm">
              <div className="rounded-xl bg-mist-50 p-3"><p className="text-[13px] text-ink-500">Advance ({s.advancePercent}%)</p><p className="font-semibold tabular-nums">{formatINR(advanceFor(draft, s.advancePercent))}</p></div>
              <div className={cn('rounded-xl p-3', margin < 15 ? 'bg-red-50' : 'bg-emerald-50')}><p className="text-[13px] text-ink-500">Your margin</p><p className={cn('font-semibold tabular-nums', margin < 15 ? 'text-red-700' : 'text-emerald-800')}>{formatINR(t.margin)} · {margin}%</p></div>
            </div>
            <Switch className="mt-4" checked={!!draft.gstIncluded} onChange={(v) => set({ gstIncluded: v || undefined })} label="Rates include GST" description={draft.gstIncluded ? 'The tax is part of the rates above.' : 'The tax is added on top of the rates.'} />
            <Field className="mt-4" label="Valid for (days)" htmlFor="q-vd"><NumberInput id="q-vd" value={draft.validDays} onChange={(v) => set({ validDays: Math.max(1, Math.round(v)) })} /></Field>
          </Section>

          <Section title="Customer link">
            {draft.status === 'draft' ? <p className="text-[15px] sm:text-sm leading-snug text-ink-500">The customer sees this quotation on their page once you send it.</p> : (
              <>
                <p className="break-all rounded-lg bg-mist-50 p-2.5 font-mono text-[13px] text-ink-600">{customerLink(s, draft.token)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" icon={<Copy className="h-3.5 w-3.5" />} onClick={async () => toast({ title: (await copyText(customerLink(s, draft.token))) ? 'Link copied' : 'Could not copy' })}>Copy</Button>
                  <a href={`/q/${draft.token}`} target="_blank" rel="noopener noreferrer" className={buttonClass('outline', 'sm')}>Preview</a>
                </div>
              </>
            )}
          </Section>

          <Section title="Status and history">
            <div className="flex flex-wrap gap-2">
              {draft.status === 'sent' && <Button size="sm" variant="soft" icon={<FileCheck className="h-3.5 w-3.5" />} onClick={() => { state.setQuoteStatus(draft.id, 'accepted'); toast({ title: 'Marked accepted' }); }}>Mark accepted</Button>}
              {draft.status === 'sent' && <Button size="sm" variant="ghost" onClick={() => state.setQuoteStatus(draft.id, 'declined')}>Mark declined</Button>}
              {draft.status === 'draft' && <Button size="sm" variant="ghost" icon={<Send className="h-3.5 w-3.5" />} onClick={send}>Send</Button>}
            </div>
            {saved.versions.length > 0 ? (
              <ol className="mt-4 space-y-2 text-[15px] sm:text-sm">
                {[...saved.versions].reverse().map((v) => (
                  <li key={v.version} className="flex justify-between"><span>Version {v.version} · {formatDate(v.at)}</span><span className="font-semibold tabular-nums">{formatINR(v.total)}</span></li>
                ))}
              </ol>
            ) : <p className="mt-3 text-[15px] sm:text-sm text-ink-500">Not sent yet.</p>}
            <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
              <Badge tone="neutral">Created {formatDate(saved.createdAt)}</Badge>
              {saved.sentAt && <Badge tone="amber">Sent {formatDate(saved.sentAt)}</Badge>}
            </div>
            <button type="button" onClick={() => { if (window.confirm(`Delete ${saved.number}?`)) { state.deleteQuote(saved.id); nav('/admin/quotes'); } }} className="mt-3 inline-flex h-11 items-center gap-2 text-[15px] sm:text-sm font-medium text-ink-500 hover:text-red-600"><Trash className="h-4 w-4" />Delete quotation</button>
          </Section>
        </div>
      </div>
      {dirty && <div className="h-16" />}
      <SaveBar show={dirty} onSave={save} onDiscard={() => setDraft(saved)} />
      <ItemPicker open={picker} onClose={() => setPicker(false)} onPick={(l) => set({ lines: [...draft.lines, l] })} />
      {saved.status === 'accepted' && <ScheduleJobModal quote={saved} open={scheduling} onClose={() => setScheduling(false)} />}
    </>
  );
}
