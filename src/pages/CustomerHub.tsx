import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarCheck, Check, ChevronDown, CircleCheck, Copy, Download, FileText, IndianRupee, Info, LifeBuoy, PenLine, Phone, Share2, ShieldCheck, Wrench, X, type LucideIcon } from 'lucide-react';
import { findByToken, useDB } from '@/store/db';
import { useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, addMonths, cn, copyText, formatDate, formatDay, formatINR, formatINR2, telHref, waLink } from '@/lib/utils';
import { advanceFor, breakdown, estimatePrice, invoicePaid, invoiceStatus, lineAmount, nextPayment, optionName, totalsOf } from '@/lib/quote';
import { downloadDocPdf, downloadInvoicePdf, qrDataUrl, upiLink } from '@/lib/pdf';
import { SERVICE_NAMES, SIZE_LABELS } from '@/lib/pricing/defaults';
import type { EstimateLine, QuoteLine } from '@/types';
import { Button, ButtonA, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { SlotPicker } from '@/components/site/SlotPicker';
import { ServiceBadge, WhatsAppIcon } from '@/components/brand/Brand';
import { GlowBackdrop } from '@/components/brand/Art';
import { ReferralCard } from '@/components/site/Referral';
import { PREVIEW } from '@/lib/config';
import { acceptQuote, attempt, bookVisit, cancelVisit, claimPayment, loadHub } from '@/lib/actions';

type AnyLine = EstimateLine | QuoteLine;

const PAID_NOTE = 'mt-4 flex items-center gap-2.5 rounded-2xl bg-emerald-50 p-4 text-[15px] font-medium leading-snug text-emerald-900 ring-1 ring-emerald-200';

function Panel({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return <section id={id} className={cn('card scroll-mt-20 p-5 sm:p-8 lg:scroll-mt-24', className)}>{children}</section>;
}

function SideHead({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-3 text-[18px] font-semibold tracking-[-0.02em] text-ink-950">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-flame-50 text-flame-700 ring-1 ring-flame-200"><Icon className="h-5 w-5" strokeWidth={1.8} /></span>
      {children}
    </h2>
  );
}

/** Items grouped into equipment, wiring and fittings, labour and travel, each with its subtotal. */
function LinesTable({ lines }: { lines: AnyLine[] }) {
  const amount = (l: AnyLine) => ('amount' in l ? l.amount : lineAmount(l));
  const grouped = lines.some((l) => l.category);
  const groups = grouped ? breakdown(lines) : [{ id: 'all', label: 'All items', amount: lines.reduce((a, l) => a + amount(l), 0), lines }];
  return (
    <>
      {/* Phones: each group opens with a tap, with the amounts on the right and no sideways scrolling. */}
      <div className="divide-y divide-ink-900/[0.08] border-y border-ink-900/[0.08] sm:hidden">
        {groups.map((g, i) => (
          <details key={g.id} className="group" open={i === 0}>
            <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-ink-950">{g.label}</span>
                <span className="block text-[14px] text-ink-500">{g.lines.length} item{g.lines.length === 1 ? '' : 's'}</span>
              </span>
              <span className="text-[16px] font-semibold tabular-nums text-ink-950">{formatINR(g.amount)}</span>
              <ChevronDown className="h-[18px] w-[18px] shrink-0 text-ink-400 transition group-open:rotate-180" />
            </summary>
            <ul className="space-y-3.5 pb-5 pt-1">
              {g.lines.map((l, k) => (
                <li key={k} className="flex items-start justify-between gap-4 text-[15px] leading-snug">
                  <span className="min-w-0">
                    <span className="block text-ink-800">{l.name}</span>
                    {l.detail && <span className="mt-0.5 block text-[13px] text-ink-500">{l.detail}</span>}
                    <span className="mt-0.5 block text-[13px] tabular-nums text-ink-500">{l.qty} {l.unit} × {formatINR(l.rate)}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-ink-950">{formatINR(amount(l))}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <table className="hidden w-full text-[15px] sm:table">
        <thead>
          <tr className="border-b border-ink-900/10 text-left text-[13px] text-ink-500">
            <th className="py-2.5 pr-3 font-medium">Item</th>
            <th className="py-2.5 pr-3 text-right font-medium">Qty</th>
            <th className="py-2.5 pr-3 text-right font-medium">Rate</th>
            <th className="py-2.5 text-right font-medium">Amount</th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id} className="divide-y divide-ink-900/[0.06]">
            {grouped && (
              <tr>
                <td colSpan={3} className="pb-2 pt-6 font-semibold text-ink-950">{g.label}</td>
                <td className="pb-2 pt-6 text-right font-semibold tabular-nums text-ink-950">{formatINR(g.amount)}</td>
              </tr>
            )}
            {g.lines.map((l, i) => (
              <tr key={i}>
                <td className="py-3 pr-3">
                  <p className="text-ink-800">{l.name}</p>
                  {l.detail && <p className="text-[13px] text-ink-500">{l.detail}</p>}
                </td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-ink-600">{l.qty} {l.unit}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-ink-600">{formatINR(l.rate)}</td>
                <td className="whitespace-nowrap py-3 text-right font-medium tabular-nums text-ink-950">{formatINR(amount(l))}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </>
  );
}

function TotalsBlock({ rows, total }: { rows: [string, string][]; total: number }) {
  return (
    <div className="mt-5 text-[15px] sm:ml-auto sm:max-w-xs">
      <div className="space-y-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 text-ink-600"><span>{k}</span><span className="tabular-nums">{v}</span></div>
        ))}
      </div>
      <div className="mt-4 flex items-baseline justify-between rounded-2xl bg-ink-900 px-5 py-4 text-white">
        <span className="font-semibold">Total</span>
        <span className="text-[26px] font-semibold leading-none tracking-[-0.035em] tabular-nums">{formatINR(total)}</span>
      </div>
    </div>
  );
}

export default function CustomerHub() {
  const { token = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const state = useDB();
  const { lead, quote, job, invoice, amc, tickets } = useMemo(() => findByToken(state, token), [state, token]);
  const s = state.settings;
  const tiers = state.estimator.tiers;
  const [qr, setQr] = useState<string>('');
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const features = useFeatures();
  const isNew = params.get('new') === '1';
  // With the backend, the page loads this customer's records through their link first, and again when
  // they come back to a tab they left open, so it never asks for something that is already done.
  const [loading, setLoading] = useState(!PREVIEW);
  useEffect(() => {
    if (PREVIEW) return;
    let live = true;
    let loadedAt = Date.now();
    setLoading(true);
    void loadHub(token).then(() => { if (live) setLoading(false); });
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - loadedAt < 20_000) return;
      loadedAt = Date.now();
      void loadHub(token);
    };
    document.addEventListener('visibilitychange', refresh);
    return () => { live = false; document.removeEventListener('visibilitychange', refresh); };
  }, [token]);
  useTitle(lead ? `Your estimate ${lead.ref}` : 'Your estimate');

  const qTotals = quote ? totalsOf(quote) : null;
  const advance = quote ? advanceFor(quote, s.advancePercent) : 0;
  const finalQuote = quote && (quote.status === 'sent' || quote.status === 'accepted') ? quote : undefined;

  // The payment card: the advance after accepting, then the balance of the invoice.
  const finished = job?.status === 'completed';
  const payNext = finalQuote?.status === 'accepted' ? nextPayment(finalQuote, invoice, finished, s.advancePercent) : undefined;
  const balance = payNext?.kind === 'balance' ? invoice : undefined;
  const balanceDue = !!balance && (finished || !!balance.remindedAt || invoiceStatus(balance) === 'overdue');
  const claimed = !!(balance ?? finalQuote)?.paymentClaimedAt;
  const toPay = !!payNext && !claimed && (!balance || balanceDue);
  const payLink = payNext && s.upiId ? upiLink(s, payNext.amount, (balance ?? finalQuote!).number) : '';

  useEffect(() => {
    setQr('');
    if (!payLink) return;
    let live = true;
    void qrDataUrl(payLink).then((code) => { if (live) setQr(code); });
    return () => { live = false; };
  }, [payLink]);

  if (loading && !lead && !quote) {
    return (
      <div className="container-x grid min-h-[60vh] place-items-center py-20 text-center" role="status">
        <p className="animate-pulse text-[17px] text-ink-500">Opening your page…</p>
      </div>
    );
  }

  if (!lead && !quote) {
    return (
      <div className="container-x grid min-h-[60vh] place-items-center py-16 text-center">
        <div className="w-full max-w-md">
          <h1 className="title-1 text-ink-950">Link <em className="accent">not found.</em></h1>
          <p className="lede mt-4 text-ink-600">It may be mistyped or incomplete. Call or message us and we’ll send it again.</p>
          <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
            <ButtonA href={waLink(s.whatsapp, 'Hi, I need my estimate link again.')} variant="whatsapp" size="lg" icon={<WhatsAppIcon className="h-5 w-5" />}>WhatsApp us</ButtonA>
            <ButtonA href={telHref(s.phone)} variant="outline" size="lg" icon={<Phone className="h-[18px] w-[18px]" />}>Call us</ButtonA>
          </div>
        </div>
      </div>
    );
  }

  const name = lead?.name ?? quote!.customer.name;
  const service = lead?.service ?? quote!.service;
  const est = lead?.estimate;
  const visit = lead?.visit && lead.visit.status !== 'cancelled' ? lead.visit : undefined;

  const steps = [
    { label: 'Enquiry received', next: '', done: true, when: lead ? formatDate(lead.createdAt) : quote ? formatDate(quote.createdAt) : '' },
    { label: 'Site visit', next: 'site visit', done: lead?.visit?.status === 'done' || !!finalQuote, when: visit ? `${formatDay(visit.date)}, ${visit.slot}` : '' },
    { label: 'Final quotation', next: 'your final quotation', done: !!finalQuote, when: finalQuote?.sentAt ? formatDate(finalQuote.sentAt) : '' },
    { label: 'Accepted', next: 'your approval', done: quote?.status === 'accepted', when: quote?.acceptedAt ? formatDate(quote.acceptedAt) : '' },
    { label: 'Installed', next: 'installation', done: finished, when: job ? (job.status === 'completed' ? formatDate(job.completedAt!) : `Planned ${formatDay(job.date)}`) : '' },
  ];
  const currentStep = steps.findIndex((x) => !x.done);

  const downloadEstimate = async () => {
    if (!lead || !est) return;
    await downloadDocPdf({
      kind: 'Estimate', number: lead.ref, date: lead.createdAt, validTill: addDays(lead.createdAt, s.quoteValidDays).toISOString(), title: est.custom ? est.summary : `${est.summary} · ${tiers[est.tier].name}`,
      customer: { name: lead.name, phone: lead.phone, email: lead.email, area: lead.area, address: lead.address },
      lines: est.lines.map((l, i) => ({ id: String(i), key: l.key, name: l.name, detail: l.detail, hsn: l.hsn, qty: l.qty, unit: l.unit, rate: l.rate, gst: l.gst, cost: 0, category: l.category })),
      discount: est.discount, discountLabel: est.discountLabel, gstIncluded: est.gstIncluded, range: est.custom ? undefined : { low: est.low, high: est.high }, notes: est.notes, settings: s,
    });
  };
  const downloadQuote = async () => {
    if (!finalQuote) return;
    await downloadDocPdf({
      kind: 'Quotation', number: finalQuote.number, date: finalQuote.sentAt ?? finalQuote.createdAt, validTill: addDays(finalQuote.sentAt ?? finalQuote.createdAt, finalQuote.validDays).toISOString(),
      title: finalQuote.title, customer: finalQuote.customer, lines: finalQuote.lines, discount: finalQuote.discount, gstIncluded: finalQuote.gstIncluded, notes: finalQuote.notes ? [finalQuote.notes] : [], payAmount: advance, settings: s,
    });
  };

  const paid = invoice ? invoicePaid(invoice) : 0;
  const canBook = !!lead && !job && visit?.status !== 'done' && !finalQuote;
  const about = lead ? `estimate ${lead.ref}` : `quotation ${quote?.number}`;
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const share = async () => {
    const url = `${window.location.origin}/q/${token}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${s.businessName}, ${about}`, url });
      } catch {
        // closed without sharing
      }
      return;
    }
    toast({ title: (await copyText(url)) ? 'Link copied' : 'Copy the link from the address bar', description: url });
  };

  const accept = () => {
    if (!finalQuote) return;
    setAccepting(true);
    attempt(
      acceptQuote(token, finalQuote.id),
      () => {
        setAccepting(false);
        setConfirming(false);
        toast({ title: 'Quotation accepted', description: `${s.ownerName} will call to schedule the work.` });
        setTimeout(() => go('pay'), 350);
      },
      () => setAccepting(false),
    );
  };

  return (
    <div className="bg-mist-50 pb-28 sm:pb-24">
      {/* header */}
      <section className="surface-dark relative overflow-hidden rounded-b-[30px] sm:rounded-none">
        <GlowBackdrop position="top" />
        <div className="container-x relative pb-7 pt-6 sm:py-14">
          <div className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-white/80">
            <ServiceBadge service={service} size="sm" className="bg-white/10" />
            <span>{SERVICE_NAMES[service]}</span>
            <span className="text-white/40" aria-hidden>·</span>
            <span className="tabular-nums">{finalQuote ? finalQuote.number : lead ? lead.ref : quote!.number}</span>
          </div>
          <h1 className="title-1 mt-4 text-white">Hi {name.split(' ')[0]},</h1>
          <p className="mt-2 max-w-2xl text-[17px] leading-snug text-white/80 sm:text-[19px]">
            {job?.status === 'completed' ? 'Your work is finished. Your warranty details and support are here.'
              : job ? 'Your work is planned. Everything about it is on this page.'
              : finalQuote?.status === 'accepted' ? 'Thank you. We will call you to plan the work.'
              : finalQuote ? 'Your final quotation is ready. Check it and accept it here.'
              : est ? 'Here is your itemised estimate. Book a site visit and we confirm the final price.'
              : 'We have your request and will call you soon.'}
          </p>
          {/* progress */}
          <ol className="mt-7 grid grid-cols-5 gap-1.5 sm:gap-3">
            {steps.map((st, i) => (
              <li key={st.label} className="min-w-0">
                <div className={cn('h-1.5 rounded-full', st.done ? 'bg-flame-400' : i === currentStep ? 'bg-white/50' : 'bg-white/15')} />
                <p className={cn('sr-only text-[14px] font-medium leading-tight sm:not-sr-only sm:mt-2.5', st.done || i === currentStep ? 'text-white' : 'text-white/60')}>{st.label}{st.done ? <span className="sr-only">, done</span> : null}</p>
                {st.when && <p className="hidden truncate text-[13px] text-white/60 sm:block">{st.when}</p>}
              </li>
            ))}
          </ol>
          <p className="mt-3 flex items-baseline justify-between gap-4 text-[14px] sm:hidden" aria-hidden>
            <span className="font-medium text-white">{currentStep < 0 ? 'All done' : `Next: ${steps[currentStep].next}`}{currentStep >= 0 && steps[currentStep].when ? `, ${steps[currentStep].when}` : ''}</span>
            <span className="shrink-0 text-white/65">{currentStep < 0 ? steps.length : currentStep} of {steps.length} done</span>
          </p>
        </div>
      </section>

      <div className="container-x mt-4 sm:mt-8">
        {isNew && !finalQuote && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-4 rounded-[24px] bg-emerald-50 p-5 text-emerald-950 ring-1 ring-emerald-200 sm:mb-6" role="status">
            <div className="flex items-start gap-3">
              <CircleCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div className="min-w-0 flex-1 text-[15px] leading-snug">
                <p className="text-[17px] font-semibold">Saved. {s.ownerName.split(' ')[0]} has your details.</p>
                <p className="mt-1.5 text-emerald-900">{features.whatsapp ? 'A copy is on its way to your WhatsApp. ' : features.email && lead?.email ? `A copy is on its way to ${lead.email}. ` : ''}This page is your private link for the visit, the final quotation and after-sales help.</p>
                {PREVIEW && <p className="mt-1.5 text-emerald-900/80">In this preview, the messages are under Admin, Alerts.</p>}
              </div>
              <button type="button" onClick={() => setParams({}, { replace: true })} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-emerald-800 hover:bg-emerald-100" aria-label="Close this note"><X className="h-5 w-5" /></button>
            </div>
            <Button variant="outline" size="lg" full className="mt-4 sm:w-auto" icon={<Share2 className="h-[18px] w-[18px]" />} onClick={share}>Save or share this page</Button>
          </motion.div>
        )}

        {/* One column on phones, in the order a customer needs things; two columns on wide screens. */}
        <div className="flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_372px] lg:items-start">
          <div className="contents lg:block lg:space-y-6">
            {/* installation */}
            {job && (
              <Panel className="order-1">
                <Badge tone={job.status === 'completed' ? 'green' : 'blue'} dot>{job.status === 'completed' ? 'Completed' : job.status === 'in-progress' ? 'In progress' : 'Scheduled'}</Badge>
                <h2 className="title-3 mt-3 text-ink-950">{job.status === 'completed' ? 'Handed over' : `Planned for ${formatDay(job.date)}, ${job.slot}`}</h2>
                <p className="mt-1 text-[15px] text-ink-500">Job {job.number}{job.technician ? ` · ${job.technician}` : ''}</p>
                {job.status === 'completed' && job.devices.length > 0 && (
                  <>
                    <h3 className="mt-6 text-[17px] font-semibold tracking-[-0.015em] text-ink-950">Your devices and warranty</h3>
                    <ul className="mt-2 divide-y divide-ink-900/[0.07] text-[15px]">
                      {job.devices.map((d) => (
                        <li key={d.id} className="flex items-start justify-between gap-4 py-3">
                          <span className="min-w-0"><span className="block text-ink-900">{d.name}</span>{d.serial && <span className="block break-all font-mono text-[13px] text-ink-500">{d.serial}</span>}</span>
                          <span className="shrink-0 text-right text-[14px] leading-snug text-ink-600">Until<span className="block font-medium text-ink-950">{formatDate(addMonths(job.completedAt!, d.warrantyMonths))}</span></span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {job.status === 'completed' && (
                  <div className="mt-6 grid gap-2.5 sm:flex sm:flex-wrap">
                    {s.googleReviewUrl && <ButtonA href={s.googleReviewUrl} variant="accent" size="lg">Review us on Google</ButtonA>}
                    <ButtonLink to={`/support?phone=${lead?.phone ?? ''}`} variant="outline" size="lg" icon={<LifeBuoy className="h-[18px] w-[18px]" />}>Something not working?</ButtonLink>
                  </div>
                )}
              </Panel>
            )}

            {/* final quotation */}
            {finalQuote && qTotals && (
              <Panel id="quotation" className="order-1">
                {finalQuote.status === 'accepted' ? <Badge tone="green" dot>Accepted {finalQuote.acceptedAt ? formatDate(finalQuote.acceptedAt) : ''}</Badge> : <Badge tone="amber" dot>Waiting for your approval</Badge>}
                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                  <div className="min-w-0">
                    <h2 className="title-3 text-ink-950">Final quotation</h2>
                    <p className="mt-1 text-[16px] text-ink-700">{finalQuote.title}</p>
                    <p className="mt-1 text-[14px] text-ink-500">{finalQuote.number}{finalQuote.version > 1 ? `, version ${finalQuote.version}` : ''} · valid till {formatDate(addDays(finalQuote.sentAt ?? finalQuote.createdAt, finalQuote.validDays))}</p>
                  </div>
                  <p className="text-[34px] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{formatINR(qTotals.total)}</p>
                </div>
                <div className="mt-6"><LinesTable lines={finalQuote.lines} /></div>
                <TotalsBlock
                  total={qTotals.total}
                  rows={[
                    ['Subtotal', formatINR2(qTotals.subtotal)],
                    ...(qTotals.discount > 0 ? ([['Discount', `-${formatINR(qTotals.discount)}`]] as [string, string][]) : []),
                    [`CGST${finalQuote.gstIncluded ? ' (included)' : ''}`, formatINR2(qTotals.cgst)],
                    [`SGST${finalQuote.gstIncluded ? ' (included)' : ''}`, formatINR2(qTotals.sgst)],
                    ...(qTotals.roundOff ? ([['Round off', `${qTotals.roundOff > 0 ? '+' : '-'}${formatINR2(Math.abs(qTotals.roundOff))}`]] as [string, string][]) : []),
                  ]}
                />
                {finalQuote.notes && <p className="mt-6 rounded-2xl bg-mist-50 p-4 text-[15px] leading-relaxed text-ink-700">{finalQuote.notes}</p>}
                <div className="mt-6 grid gap-2.5 sm:flex sm:flex-wrap">
                  {finalQuote.status !== 'accepted' && (
                    <Button size="lg" variant="accent" icon={<Check className="h-[18px] w-[18px]" />} onClick={() => setConfirming(true)}>Accept quotation</Button>
                  )}
                  <Button size="lg" variant="outline" icon={<Download className="h-[18px] w-[18px]" />} onClick={downloadQuote}>Download PDF</Button>
                  <ButtonA size="lg" variant="outline" href={waLink(s.whatsapp, `Hi, I have a question about quotation ${finalQuote.number}.`)} icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>Ask a question</ButtonA>
                </div>
                <details className="group mt-4 text-[15px] text-ink-600">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">Terms <ChevronDown className="h-4 w-4 text-ink-400 transition group-open:rotate-180" /></summary>
                  <ul className="mt-1 list-disc space-y-2 pl-5 leading-relaxed">{s.quoteTerms.map((t) => <li key={t}>{t}</li>)}</ul>
                </details>
              </Panel>
            )}

            {/* estimate */}
            {lead && est && (
              <Panel id="estimate" className={finalQuote ? 'order-6' : 'order-1'}>
                <p className="text-[14px] font-medium text-ink-500">{finalQuote ? 'Your first estimate' : est.custom ? 'Package total, with GST' : 'Estimated price, with GST'}</p>
                <p className="mt-1.5 text-[clamp(1.75rem,8.4vw,2.6rem)] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{estimatePrice(est)}</p>
                <h2 className="mt-4 text-[19px] font-semibold leading-snug tracking-[-0.02em] text-ink-950">{est.summary}</h2>
                <p className="mt-0.5 text-[15px] text-ink-500">
                  {optionName(est, tiers)} · {lead.input && !est.custom ? `${SIZE_LABELS[lead.input.property.type][lead.input.property.size]} · ` : ''}{lead.area}
                </p>
                {!finalQuote && (
                  <>
                    <ul className="mt-5 grid gap-2.5 text-[15px] text-ink-700 sm:grid-cols-2">
                      {est.highlights.map((h) => <li key={h} className="flex gap-2.5"><Check className="mt-[3px] h-4 w-4 shrink-0 text-flame-600" strokeWidth={2.75} />{h}</li>)}
                    </ul>
                    <h3 className="mt-7 text-[17px] font-semibold tracking-[-0.015em] text-ink-950">Where the money goes</h3>
                    <div className="mt-3 sm:mt-0"><LinesTable lines={est.lines} /></div>
                    <TotalsBlock
                      total={est.total}
                      rows={[
                        ['Subtotal', formatINR(est.subtotal)],
                        ...(est.discount > 0 ? ([[`Offer (${est.discountLabel?.split(':')[0] ?? 'code'})`, `-${formatINR(est.discount)}`]] as [string, string][]) : []),
                        [est.gstIncluded ? 'GST (included)' : 'GST', formatINR(est.gst)],
                      ]}
                    />
                    <div className="mt-6 space-y-2">
                      {est.notes.map((n) => <p key={n} className="flex gap-2.5 text-[14px] leading-relaxed text-ink-500"><Info className="mt-[3px] h-4 w-4 shrink-0" />{n}</p>)}
                    </div>
                  </>
                )}
                <div className="mt-6 grid gap-2.5 sm:flex sm:flex-wrap">
                  <Button size="lg" variant="outline" icon={<Download className="h-[18px] w-[18px]" />} onClick={downloadEstimate}>Download estimate PDF</Button>
                  {!finalQuote && lead.input && (
                    <ButtonLink size="lg" to={lead.input.kit ? '/cctv-builder' : `/estimate?service=${lead.service}`} state={lead.input.kit ? { kit: lead.input.kit, area: lead.area } : { input: lead.input, step: 2 }} variant="outline" icon={<PenLine className="h-[18px] w-[18px]" />}>
                      Change options
                    </ButtonLink>
                  )}
                </div>
              </Panel>
            )}

            {lead && !est && (
              <Panel className="order-1">
                <h2 className="title-3 text-ink-950">{lead.urgent ? 'Urgent request' : lead.kind === 'business' ? `Business enquiry${lead.company ? `, ${lead.company}` : ''}` : 'Your message'}</h2>
                {lead.message && <p className="mt-3 text-[16px] leading-relaxed text-ink-700">{lead.message}</p>}
                <p className="mt-3 text-[15px] text-ink-500">Received {formatDate(lead.createdAt)}. We will call you on {lead.phone}.</p>
              </Panel>
            )}

          </div>

          {/* side */}
          <div className="contents lg:sticky lg:top-24 lg:block lg:space-y-6">
            {finalQuote?.status === 'accepted' && (
              <Panel id="pay" className={cn('sm:!p-7', toPay ? 'order-first' : 'order-2')}>
                <SideHead icon={IndianRupee}>{balance ? 'Balance to pay' : payNext ? 'Advance payment' : 'Payment'}</SideHead>
                {paid > 0 && <p className={PAID_NOTE}><CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" />{formatINR(paid)} received. {payNext ? 'Thank you!' : 'All paid, thank you!'}</p>}
                {!payNext && !paid && <p className="mt-4 text-[15px] leading-snug text-ink-600">{finished ? 'The work is finished. We will send you the invoice with the amount to pay.' : 'Nothing to pay now. Payment is due when the work is finished.'}</p>}
                {payNext && (
                  <>
                    <p className="mt-4 text-[34px] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{formatINR(payNext.amount)}</p>
                    <p className="mt-2 text-[15px] leading-snug text-ink-600">
                      {balance ? `Invoice ${balance.number}, due ${balanceDue ? `by ${formatDate(balance.dueDate)}` : 'when the work is finished'}.`
                        : `${s.advancePercent}% advance confirms the job.${s.advancePercent < 100 ? ' The balance is due when the work is finished.' : ''}`}
                    </p>
                    {claimed && <p className={PAID_NOTE}><CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" />Thanks! We’ll confirm your payment shortly.</p>}
                    {s.upiId ? (
                      <>
                        {/* A phone cannot scan its own screen, so there the button comes first. */}
                        {!claimed && <ButtonA href={payLink} variant="accent" size="lg" full className="mt-5 sm:hidden">Pay with a UPI app</ButtonA>}
                        {!claimed && qr && <img src={qr} alt={`UPI QR code to pay ${formatINR(payNext.amount)}`} className="mx-auto mt-5 hidden h-52 w-52 rounded-2xl ring-1 ring-ink-900/10 sm:block" />}
                        <button type="button" onClick={async () => toast({ title: (await copyText(s.upiId)) ? 'UPI ID copied' : 'Copy the UPI ID by hand', description: s.upiId })} className="mt-3 flex h-12 w-full items-center justify-between gap-3 rounded-2xl bg-mist-50 px-4 text-[15px] ring-1 ring-ink-900/10" aria-label={`Copy the UPI ID ${s.upiId}`}>
                          <span className="min-w-0 truncate"><span className="text-ink-500">UPI ID </span><span className="font-medium text-ink-950">{s.upiId}</span></span>
                          <Copy className="h-4 w-4 shrink-0 text-ink-500" />
                        </button>
                        {!claimed && (
                          <Button variant="outline" size="lg" full className="mt-2.5" loading={paying} onClick={() => { setPaying(true); attempt(claimPayment(token, finalQuote.id, payNext.amount), () => { setPaying(false); toast({ title: 'Thanks!', description: 'We will confirm your payment shortly.' }); }, () => setPaying(false)); }}>
                            I have paid
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="mt-4 rounded-2xl bg-mist-50 p-4 text-[15px] leading-snug text-ink-700">{balance ? 'Call or message us for the UPI or bank details.' : 'We share the UPI and bank details when we call to plan the work.'}</p>
                        {/* Preview hint only: no payment details are invented, so nobody can pay a wrong account. */}
                        {PREVIEW && <p className="mt-3 flex gap-2.5 rounded-2xl bg-amber-50 p-4 text-[14px] leading-snug text-amber-950 ring-1 ring-amber-200">
                          <Info className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>Preview: add your UPI ID under Admin, Settings and a scan-to-pay code for this exact amount appears here, with an “I have paid” button that alerts you.</span>
                        </p>}
                      </>
                    )}
                  </>
                )}
                {invoice && (balance || !payNext) && <Button variant="outline" size="lg" full className="mt-2.5" icon={<Download className="h-[18px] w-[18px]" />} onClick={() => downloadInvoicePdf(invoice, s)}>Download the invoice</Button>}
              </Panel>
            )}

            {lead && !job && !(finalQuote && !visit) && (
              <Panel id="visit" className="order-2 sm:!p-7">
                <SideHead icon={CalendarCheck}>{visit ? 'Your site visit' : 'Book a site visit'}</SideHead>
                {visit && (
                  <div className="mt-4 rounded-2xl bg-flame-50 p-4 ring-1 ring-flame-200">
                    <p className="text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink-950">{formatDay(visit.date)}</p>
                    <p className="mt-0.5 text-[15px] font-medium text-flame-800">{visit.slot} · {lead.area}</p>
                    {visit.status === 'done' && !finalQuote && <p className="mt-2 text-[14px] text-ink-600">Visit done. Your final quotation follows.</p>}
                  </div>
                )}
                {canBook && (
                  <div className="mt-4">
                    {!visit && <p className="mb-5 text-[15px] leading-snug text-ink-600">We measure, check the walls and confirm the final price. Pick a time that suits you.</p>}
                    <SlotPicker current={visit ? { date: visit.date, slot: visit.slot } : undefined} token={token} onPick={(d, slot) => attempt(bookVisit(token, lead.id, d, slot), () => toast({ title: visit ? 'Visit moved' : 'Site visit booked', description: `${formatDay(d)} at ${slot}` }))} />
                    {visit && <button type="button" onClick={() => attempt(cancelVisit(token, lead.id), () => toast({ title: 'Visit cancelled' }))} className="mt-1.5 h-11 w-full text-center text-[15px] font-medium text-ink-500 hover:text-red-700">Cancel the visit</button>}
                  </div>
                )}
              </Panel>
            )}

            {amc && (
              <Panel className="order-3 sm:!p-7">
                <SideHead icon={ShieldCheck}>{amc.plan}</SideHead>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-600">Maintenance plan {amc.number}, valid until {formatDate(amc.end)}. Next check-up due {formatDate(amc.nextVisit)}.</p>
              </Panel>
            )}

            {tickets.length > 0 && (
              <Panel className="order-3 sm:!p-7">
                <SideHead icon={Wrench}>Service requests</SideHead>
                <ul className="mt-3 divide-y divide-ink-900/[0.07] text-[15px]">
                  {tickets.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><span className="block text-ink-900">{t.category}</span><span className="block text-[13px] text-ink-500">{t.number}</span></span><Badge tone={t.status === 'resolved' ? 'green' : t.status === 'assigned' ? 'blue' : 'amber'}>{t.status === 'open' ? 'Received' : t.status === 'assigned' ? 'Assigned' : 'Resolved'}</Badge></li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel className="order-7 sm:!p-7">
              <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-ink-950">Questions? Talk to {s.ownerName.split(' ')[0]}</h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <ButtonA href={telHref(s.phone)} variant="outline" size="lg" icon={<Phone className="h-[18px] w-[18px]" />}>Call</ButtonA>
                <ButtonA href={waLink(s.whatsapp, `Hi, about my ${about}: `)} variant="whatsapp" size="lg" icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>WhatsApp</ButtonA>
              </div>
              {!isNew && <Button variant="ghost" full className="mt-2" icon={<Share2 className="h-4 w-4" />} onClick={share}>Save or share this page</Button>}
            </Panel>

            {lead && <ReferralCard lead={lead} className="order-7" />}

            <p className="order-8 px-2 text-center text-[13px] leading-relaxed text-ink-500"><FileText className="-mt-0.5 mr-1.5 inline h-3.5 w-3.5" />Private link. Only people you share it with can see it. <Link to="/privacy" className="underline underline-offset-2">Privacy</Link></p>
          </div>
        </div>
      </div>

      {/* phones: whatever comes next, always under the thumb */}
      <div className="glass-light no-print fixed inset-x-0 bottom-0 z-30 border-t border-ink-900/[0.08] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:hidden">
        <div className="flex items-center gap-2.5">
          <ButtonA href={waLink(s.whatsapp, `Hi, about my ${about}: `)} variant="whatsapp" className="h-[52px] w-[52px] shrink-0 !px-0" aria-label="Message us on WhatsApp"><WhatsAppIcon className="h-6 w-6" /></ButtonA>
          {finalQuote?.status === 'sent' ? (
            <Button variant="accent" className="h-[52px] min-w-0 flex-1" onClick={() => setConfirming(true)}>Accept · {formatINR(qTotals!.total)}</Button>
          ) : toPay && payLink ? (
            <ButtonA href={payLink} variant="accent" className="h-[52px] min-w-0 flex-1">Pay {formatINR(payNext.amount)} {balance ? 'balance' : 'advance'}</ButtonA>
          ) : canBook && !visit ? (
            <Button variant="accent" className="h-[52px] min-w-0 flex-1" icon={<CalendarCheck className="h-[18px] w-[18px]" />} onClick={() => go('visit')}>Book a site visit</Button>
          ) : (
            <ButtonA href={telHref(s.phone)} variant="primary" className="h-[52px] min-w-0 flex-1" icon={<Phone className="h-[18px] w-[18px]" />}>Call {s.ownerName.split(' ')[0]}</ButtonA>
          )}
        </div>
      </div>

      {finalQuote && qTotals && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          size="sm"
          title="Accept this quotation?"
          footer={
            <>
              <Button variant="outline" size="lg" onClick={() => setConfirming(false)}>Not yet</Button>
              <Button variant="accent" size="lg" loading={accepting} onClick={accept}>Yes, accept</Button>
            </>
          }
        >
          <dl className="divide-y divide-ink-900/[0.07] text-[16px]">
            <div className="flex justify-between gap-4 pb-3"><dt className="text-ink-600">Total, with GST</dt><dd className="font-semibold tabular-nums text-ink-950">{formatINR(qTotals.total)}</dd></div>
            {advance > 0 && <div className="flex justify-between gap-4 py-3"><dt className="text-ink-600">Advance to confirm ({s.advancePercent}%)</dt><dd className="font-semibold tabular-nums text-ink-950">{formatINR(advance)}</dd></div>}
          </dl>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-600">You agree to the terms on the quotation. {s.ownerName.split(' ')[0]} then calls you to plan the work.</p>
        </Modal>
      )}
    </div>
  );
}
