import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarCheck, Check, CircleCheck, Copy, Download, FileText, Gift, Info, LifeBuoy, PenLine, Phone, QrCode, ShieldCheck, Wrench, X } from 'lucide-react';
import { findByToken, useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addDays, addMonths, cn, copyText, formatDate, formatDay, formatINR, formatINR2, formatRange, telHref, waLink } from '@/lib/utils';
import { breakdown, lineAmount, totalsFor } from '@/lib/quote';
import { downloadDocPdf, qrDataUrl, upiLink } from '@/lib/pdf';
import { siteUrl } from '@/lib/messages';
import { SERVICE_NAMES, SIZE_LABELS } from '@/lib/pricing/defaults';
import type { EstimateLine, QuoteLine } from '@/types';
import { Button, ButtonA, ButtonLink } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Feedback';
import { SlotPicker } from '@/components/site/SlotPicker';
import { ServiceBadge, WhatsAppIcon } from '@/components/brand/Brand';
import { PREVIEW } from '@/lib/config';

type AnyLine = EstimateLine | QuoteLine;

/** Items grouped into equipment, wiring and fittings, labour and travel, each with its subtotal. */
function LinesTable({ lines }: { lines: AnyLine[] }) {
  const amount = (l: AnyLine) => ('amount' in l ? l.amount : lineAmount(l));
  const grouped = lines.some((l) => l.category);
  const groups = grouped ? breakdown(lines) : [{ id: 'all', label: '', amount: 0, lines }];
  return (
    <>
      {/* Phones: one row per item with the amount on the right, no sideways scrolling. */}
      <div className="sm:hidden">
        {groups.map((g) => (
          <div key={g.id}>
            {grouped && (
              <p className="flex justify-between border-b border-black/10 pb-2 pt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-900">
                <span>{g.label}</span>
                <span className="tabular-nums">{formatINR(g.amount)}</span>
              </p>
            )}
            <ul className="divide-y divide-black/[0.06]">
              {g.lines.map((l, i) => (
                <li key={i} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-ink-900">{l.name}</p>
                    {l.detail && <p className="text-xs text-mist-500">{l.detail}</p>}
                    <p className="mt-0.5 text-xs tabular-nums text-mist-500">{l.qty} {l.unit} × {formatINR(l.rate)}</p>
                  </div>
                  <p className="shrink-0 font-semibold tabular-nums">{formatINR(amount(l))}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase tracking-wider text-mist-500">
            <th className="py-2.5 pr-3 font-semibold">Item</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Qty</th>
            <th className="py-2.5 pr-3 text-right font-semibold">Rate</th>
            <th className="py-2.5 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id} className="divide-y divide-black/[0.06]">
            {grouped && (
              <tr>
                <td colSpan={3} className="pb-2 pt-6 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-900">{g.label}</td>
                <td className="pb-2 pt-6 text-right text-[13px] font-semibold tabular-nums text-ink-900">{formatINR(g.amount)}</td>
              </tr>
            )}
            {g.lines.map((l, i) => (
              <tr key={i}>
                <td className="py-3 pr-3">
                  <p className="font-medium text-ink-900">{l.name}</p>
                  {l.detail && <p className="text-xs text-mist-500">{l.detail}</p>}
                </td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-mist-600">{l.qty} {l.unit}</td>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-mist-600">{formatINR(l.rate)}</td>
                <td className="whitespace-nowrap py-3 text-right font-semibold tabular-nums">{formatINR(amount(l))}</td>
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
    <div className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between text-mist-600"><span>{k}</span><span className="tabular-nums">{v}</span></div>
      ))}
      <div className="mt-2 flex items-baseline justify-between rounded-xl bg-ink-950 px-4 py-3 text-white">
        <span className="text-sm font-semibold">Total</span>
        <span className="text-2xl font-semibold tracking-[-0.035em] tabular-nums">{formatINR(total)}</span>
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
  const isNew = params.get('new') === '1';
  useTitle(lead ? `Your estimate ${lead.ref}` : 'Your estimate');

  const qTotals = quote ? totalsFor(quote.lines, quote.discount) : null;
  const advance = qTotals ? Math.round((qTotals.total * s.advancePercent) / 100) : 0;
  const finalQuote = quote && (quote.status === 'sent' || quote.status === 'accepted') ? quote : undefined;

  useEffect(() => {
    if (finalQuote && s.upiId && advance > 0) void qrDataUrl(upiLink(s, advance, finalQuote.number)).then(setQr);
  }, [finalQuote, s, advance]);

  if (!lead && !quote) {
    return (
      <div className="container-x grid min-h-[60vh] place-items-center py-20 text-center">
        <div className="max-w-md">
          <p className="display text-5xl text-ink-950">Link not found</p>
          <p className="mt-4 text-mist-600">This link may be mistyped or has expired. Call or WhatsApp us and we’ll send it again.</p>
          <div className="mt-6 flex justify-center gap-3">
            <ButtonA href={telHref(s.phone)} variant="outline" icon={<Phone className="h-4 w-4" />}>Call {s.phone}</ButtonA>
            <ButtonA href={waLink(s.whatsapp, 'Hi, I need my estimate link again.')} variant="whatsapp" icon={<WhatsAppIcon className="h-4 w-4" />}>WhatsApp</ButtonA>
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
    { label: 'Enquiry received', done: true, when: lead ? formatDate(lead.createdAt) : quote ? formatDate(quote.createdAt) : '' },
    { label: 'Site visit', done: lead?.visit?.status === 'done' || !!finalQuote, when: visit ? `${formatDay(visit.date)}, ${visit.slot}` : '' },
    { label: 'Final quotation', done: !!finalQuote, when: finalQuote?.sentAt ? formatDate(finalQuote.sentAt) : '' },
    { label: 'Accepted', done: quote?.status === 'accepted', when: quote?.acceptedAt ? formatDate(quote.acceptedAt) : '' },
    { label: 'Installed', done: job?.status === 'completed', when: job ? (job.status === 'completed' ? formatDate(job.completedAt!) : `Planned ${formatDay(job.date)}`) : '' },
  ];
  const currentStep = steps.findIndex((x) => !x.done);

  const downloadEstimate = async () => {
    if (!lead || !est) return;
    await downloadDocPdf({
      kind: 'Estimate', number: lead.ref, date: lead.createdAt, validTill: addDays(lead.createdAt, s.quoteValidDays).toISOString(), title: `${est.summary} · ${tiers[est.tier].name}`,
      customer: { name: lead.name, phone: lead.phone, email: lead.email, area: lead.area, address: lead.address },
      lines: est.lines.map((l, i) => ({ id: String(i), key: l.key, name: l.name, detail: l.detail, hsn: l.hsn, qty: l.qty, unit: l.unit, rate: l.rate, gst: l.gst, cost: 0, category: l.category })),
      discount: est.discount, discountLabel: est.discountLabel, range: { low: est.low, high: est.high }, notes: est.notes, settings: s,
    });
  };
  const downloadQuote = async () => {
    if (!finalQuote) return;
    await downloadDocPdf({
      kind: 'Quotation', number: finalQuote.number, date: finalQuote.sentAt ?? finalQuote.createdAt, validTill: addDays(finalQuote.sentAt ?? finalQuote.createdAt, finalQuote.validDays).toISOString(),
      title: finalQuote.title, customer: finalQuote.customer, lines: finalQuote.lines, discount: finalQuote.discount, notes: finalQuote.notes ? [finalQuote.notes] : [], payAmount: advance, settings: s,
    });
  };
  const shareLink = `${siteUrl(s)}/?ref=${lead?.referralCode ?? ''}`;

  return (
    <div className="bg-mist-50 pb-20">
      {/* header */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <div className="grid-glow absolute inset-0" />
        <div className="container-x relative py-10 sm:py-14">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-200">
            <ServiceBadge service={service} size="sm" className="bg-white/10" />
            <span>{SERVICE_NAMES[service]}</span>
            {lead && <Badge tone="ink" className="bg-white/10 text-white ring-white/20">Ref {lead.ref}</Badge>}
            {finalQuote && <Badge tone="ink" className="bg-white/10 text-white ring-white/20">{finalQuote.number}</Badge>}
          </div>
          <h1 className="display mt-4 text-5xl sm:text-6xl">Hi {name.split(' ')[0]},</h1>
          <p className="mt-2 max-w-2xl text-lg text-ink-200">
            {finalQuote ? 'Your final quotation is ready. Review it, accept it and pay the advance here.' : 'Here is your itemised estimate. Book a site visit and we will confirm the final price.'}
          </p>
          {/* progress */}
          <ol className="mt-8 grid grid-cols-5 gap-2">
            {steps.map((st, i) => (
              <li key={st.label} className="min-w-0">
                <div className={cn('h-1.5 rounded-full', st.done ? 'bg-filament-x' : i === currentStep ? 'bg-white/40' : 'bg-white/10')} />
                <p className={cn('mt-2 text-[11px] font-semibold leading-tight sm:text-xs', st.done ? 'text-white' : 'text-ink-300')}>{st.label}</p>
                {st.when && <p className="hidden truncate text-[11px] text-ink-300 sm:block">{st.when}</p>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="container-x mt-8">
        {isNew && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="flex-1 text-sm">
              <p className="font-semibold">Your estimate is saved. {s.ownerName} has been alerted on WhatsApp and email.</p>
              <p className="mt-0.5 text-emerald-800">Keep this page: it’s your private link for the visit, the final quotation and after-sales help. A copy goes to your WhatsApp. (In this preview, the messages appear in Admin → Alerts.)</p>
            </div>
            <button type="button" onClick={() => setParams({})} className="rounded-md p-1 text-emerald-700 hover:bg-emerald-100" aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </motion.div>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="space-y-6">
            {/* final quotation */}
            {finalQuote && qTotals && (
              <Card className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">Final quotation</p>
                    <h2 className="mt-1 text-2xl font-semibold text-ink-950">{finalQuote.title}</h2>
                    <p className="mt-1 text-sm text-mist-500">{finalQuote.number} · version {finalQuote.version} · valid till {formatDate(addDays(finalQuote.sentAt ?? finalQuote.createdAt, finalQuote.validDays))}</p>
                  </div>
                  {finalQuote.status === 'accepted' ? <Badge tone="green" dot>Accepted {finalQuote.acceptedAt ? formatDate(finalQuote.acceptedAt) : ''}</Badge> : <Badge tone="amber" dot>Awaiting your approval</Badge>}
                </div>
                <div className="mt-6"><LinesTable lines={finalQuote.lines} /></div>
                <TotalsBlock
                  total={qTotals.total}
                  rows={[
                    ['Subtotal', formatINR2(qTotals.subtotal)],
                    ...(qTotals.discount > 0 ? ([['Discount', `-${formatINR(qTotals.discount)}`]] as [string, string][]) : []),
                    ['CGST', formatINR2(qTotals.cgst)],
                    ['SGST', formatINR2(qTotals.sgst)],
                    ...(qTotals.roundOff ? ([['Round off', `${qTotals.roundOff > 0 ? '+' : '-'}${formatINR2(Math.abs(qTotals.roundOff))}`]] as [string, string][]) : []),
                  ]}
                />
                {finalQuote.notes && <p className="mt-6 rounded-xl bg-mist-50 p-4 text-sm text-mist-700">{finalQuote.notes}</p>}
                <div className="mt-6 flex flex-wrap gap-3">
                  {finalQuote.status !== 'accepted' && (
                    <Button icon={<Check className="h-4 w-4" />} onClick={() => { state.acceptQuote(finalQuote.id); toast({ title: 'Quotation accepted', description: `${s.ownerName} will call to schedule the work.` }); }}>
                      Accept quotation
                    </Button>
                  )}
                  <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={downloadQuote}>Download PDF</Button>
                  <ButtonA variant="outline" href={waLink(s.whatsapp, `Hi, I have a question about quotation ${finalQuote.number}.`)} icon={<WhatsAppIcon className="h-4 w-4" />}>Ask a question</ButtonA>
                </div>
                <details className="mt-6 text-sm text-mist-600">
                  <summary className="cursor-pointer font-semibold text-ink-900">Terms</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">{s.quoteTerms.map((t) => <li key={t}>{t}</li>)}</ul>
                </details>
              </Card>
            )}

            {/* estimate */}
            {lead && est && (
              <Card className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">{finalQuote ? 'Your original estimate' : 'Itemised estimate'}</p>
                    <h2 className="mt-1 text-2xl font-semibold text-ink-950">{est.summary}</h2>
                    <p className="mt-1 text-sm text-mist-500">
                      {tiers[est.tier].name} option · {lead.input ? `${SIZE_LABELS[lead.input.property.type][lead.input.property.size]} · ` : ''}{lead.area}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold uppercase tracking-wider text-mist-500">Estimated range, incl. GST</p>
                    <p className="text-3xl font-semibold tracking-[-0.035em] text-ink-950">{formatRange(est.low, est.high)}</p>
                  </div>
                </div>
                {!finalQuote && (
                  <>
                    <ul className="mt-6 grid gap-2 text-sm sm:grid-cols-2">
                      {est.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{h}</li>)}
                    </ul>
                    <div className="mt-6"><LinesTable lines={est.lines} /></div>
                    <TotalsBlock
                      total={est.total}
                      rows={[
                        ['Subtotal', formatINR(est.subtotal)],
                        ...(est.discount > 0 ? ([[`Offer (${est.discountLabel?.split(':')[0] ?? 'code'})`, `-${formatINR(est.discount)}`]] as [string, string][]) : []),
                        ['GST', formatINR(est.gst)],
                      ]}
                    />
                    <div className="mt-6 space-y-1.5">
                      {est.notes.map((n) => <p key={n} className="flex gap-2 text-xs text-mist-500"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{n}</p>)}
                    </div>
                  </>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button variant={finalQuote ? 'outline' : 'dark'} icon={<Download className="h-4 w-4" />} onClick={downloadEstimate}>Download estimate PDF</Button>
                  {!finalQuote && lead.input && (
                    <ButtonLink to={`/estimate?service=${lead.service}`} state={{ input: lead.input, step: 2 }} variant="outline" icon={<PenLine className="h-4 w-4" />}>
                      Change options
                    </ButtonLink>
                  )}
                </div>
              </Card>
            )}

            {lead && !est && (
              <Card className="p-6 sm:p-8">
                <p className="eyebrow">Your request</p>
                <h2 className="mt-1 text-2xl font-semibold text-ink-950">{lead.urgent ? 'Urgent request' : lead.kind === 'business' ? `Business enquiry${lead.company ? `, ${lead.company}` : ''}` : 'Enquiry'}</h2>
                {lead.message && <p className="mt-3 text-mist-700">{lead.message}</p>}
                <p className="mt-3 text-sm text-mist-500">Received {formatDate(lead.createdAt)}. We will call you on {lead.phone}.</p>
              </Card>
            )}

            {/* installation */}
            {job && (
              <Card className="p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="eyebrow">Installation</p>
                    <h2 className="mt-1 text-2xl font-semibold text-ink-950">{job.status === 'completed' ? 'Handed over' : `Planned for ${formatDay(job.date)}, ${job.slot}`}</h2>
                    <p className="mt-1 text-sm text-mist-500">Job {job.number} · Technician {job.technician}</p>
                  </div>
                  <Badge tone={job.status === 'completed' ? 'green' : 'blue'} dot>{job.status === 'completed' ? 'Completed' : job.status === 'in-progress' ? 'In progress' : 'Scheduled'}</Badge>
                </div>
                {job.status === 'completed' && job.devices.length > 0 && (
                  <div className="mt-6">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-mist-200 text-left text-xs uppercase tracking-wider text-mist-500"><th className="py-2 font-semibold">Device</th><th className="py-2 font-semibold">Serial</th><th className="py-2 text-right font-semibold">Warranty until</th></tr></thead>
                      <tbody className="divide-y divide-mist-100">
                        {job.devices.map((d) => (
                          <tr key={d.id}><td className="py-2.5 pr-3">{d.name}</td><td className="break-all py-2.5 pr-3 font-mono text-xs text-mist-600">{d.serial || '—'}</td><td className="whitespace-nowrap py-2.5 text-right">{formatDate(addMonths(job.completedAt!, d.warrantyMonths))}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {job.status === 'completed' && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <ButtonLink to={`/support?phone=${lead?.phone ?? ''}`} variant="dark" icon={<LifeBuoy className="h-4 w-4" />}>Raise a service request</ButtonLink>
                    {s.googleReviewUrl && <ButtonA href={s.googleReviewUrl} variant="outline">Review us on Google</ButtonA>}
                  </div>
                )}
              </Card>
            )}
          </div>

          {/* side */}
          <div className="space-y-6 lg:sticky lg:top-24">
            {lead && !job && (
              <Card className="p-6">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-flame-500" />
                  <h3 className="font-semibold text-ink-950">{visit ? 'Your site visit' : 'Book a site visit'}</h3>
                </div>
                {visit && (
                  <div className="mt-3 rounded-xl bg-flame-50 p-4">
                    <p className="text-2xl font-semibold tracking-[-0.03em] text-flame-700">{formatDay(visit.date)}</p>
                    <p className="text-sm font-semibold text-flame-800">{visit.slot} · {lead.area}</p>
                    {visit.status === 'done' && <p className="mt-1 text-xs text-flame-800">Visit done. Your final quotation follows.</p>}
                  </div>
                )}
                {visit?.status !== 'done' && (
                  <div className="mt-4">
                    {!visit && <p className="mb-4 text-sm text-mist-600">We measure, check the walls and confirm the final quotation. Pick a time that suits you.</p>}
                    <SlotPicker current={visit ? { date: visit.date, slot: visit.slot } : undefined} onPick={(d, slot) => { state.bookVisit(lead.id, d, slot); toast({ title: visit ? 'Visit moved' : 'Site visit booked', description: `${formatDay(d)} at ${slot}` }); }} />
                    {visit && <button type="button" onClick={() => state.cancelVisit(lead.id)} className="mt-3 w-full text-center text-sm font-semibold text-mist-500 hover:text-red-600">Cancel visit</button>}
                  </div>
                )}
              </Card>
            )}

            {finalQuote?.status === 'accepted' && (
              <Card className="p-6">
                <div className="flex items-center gap-2"><QrCode className="h-5 w-5 text-flame-500" /><h3 className="font-semibold text-ink-950">Advance payment</h3></div>
                <p className="mt-2 text-sm text-mist-600">{s.advancePercent}% advance confirms the job: <span className="font-semibold text-ink-950">{formatINR(advance)}</span>. The balance is due on completion.</p>
                {invoice && invoice.payments.length > 0 ? (
                  <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800"><CircleCheck className="h-4 w-4" />Payment of {formatINR(invoice.payments.reduce((a, p) => a + p.amount, 0))} received. Thank you!</p>
                ) : s.upiId ? (
                  <>
                    {qr && <img src={qr} alt={`UPI QR code to pay ${formatINR(advance)}`} className="mx-auto mt-4 h-48 w-48 rounded-xl border border-mist-200" />}
                    <p className="mt-2 text-center text-xs text-mist-500">Scan with any UPI app · {s.upiId}</p>
                    <ButtonA href={upiLink(s, advance, finalQuote.number)} variant="dark" full className="mt-4">Pay with a UPI app</ButtonA>
                    {finalQuote.paymentClaimedAt ? (
                      <p className="mt-3 text-center text-sm font-medium text-emerald-700">Thanks! We’ll confirm your payment shortly.</p>
                    ) : (
                      <Button variant="outline" full className="mt-2" loading={paying} onClick={() => { setPaying(true); state.claimPayment(finalQuote.id, advance); toast({ title: 'Thanks!', description: 'We will confirm your payment shortly.' }); setPaying(false); }}>
                        I have paid
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <p className="mt-4 rounded-xl bg-mist-50 p-3 text-sm text-mist-600">We’ll share UPI and bank details when we call to schedule the work.</p>
                    {/* Preview hint only: no payment details are invented, so nobody can pay a wrong account. */}
                    {PREVIEW && <p className="mt-3 flex gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <Info className="mt-px h-3.5 w-3.5 shrink-0" />
                      <span>Preview: add your UPI ID under Admin → Settings and a scan-to-pay QR for this exact amount appears here, with an “I have paid” button that alerts you.</span>
                    </p>}
                  </>
                )}
              </Card>
            )}

            {amc && (
              <Card className="p-6">
                <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-flame-500" /><h3 className="font-semibold text-ink-950">{amc.plan}</h3></div>
                <p className="mt-2 text-sm text-mist-600">AMC {amc.number}, valid until {formatDate(amc.end)}. Next check-up due {formatDate(amc.nextVisit)}.</p>
              </Card>
            )}

            {tickets.length > 0 && (
              <Card className="p-6">
                <div className="flex items-center gap-2"><Wrench className="h-5 w-5 text-flame-500" /><h3 className="font-semibold text-ink-950">Service requests</h3></div>
                <ul className="mt-3 space-y-2 text-sm">
                  {tickets.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2"><span>{t.number} · {t.category}</span><Badge tone={t.status === 'resolved' ? 'green' : t.status === 'assigned' ? 'blue' : 'amber'}>{t.status}</Badge></li>
                  ))}
                </ul>
              </Card>
            )}

            <Card className="p-6">
              <h3 className="font-semibold text-ink-950">Questions? Talk to {s.ownerName}</h3>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <ButtonA href={telHref(s.phone)} variant="outline" icon={<Phone className="h-4 w-4" />}>Call</ButtonA>
                <ButtonA href={waLink(s.whatsapp, `Hi, about my ${lead ? `estimate ${lead.ref}` : `quotation ${quote?.number}`}: `)} variant="whatsapp" icon={<WhatsAppIcon className="h-4 w-4" />}>WhatsApp</ButtonA>
              </div>
            </Card>

            {lead && (
              <Card className="overflow-hidden">
                <div className="bg-filament-x h-1" />
                <div className="p-6">
                  <div className="flex items-center gap-2"><Gift className="h-5 w-5 text-flame-500" /><h3 className="font-semibold text-ink-950">Refer a friend</h3></div>
                  <p className="mt-2 text-sm text-mist-600">{s.referralReward}</p>
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-dashed border-flame-300 bg-flame-50 px-4 py-3">
                    <span className="font-mono text-lg font-bold tracking-widest text-flame-700">{lead.referralCode}</span>
                    <button type="button" onClick={async () => toast({ title: (await copyText(lead.referralCode)) ? 'Code copied' : 'Copy failed', description: lead.referralCode })} className="rounded-lg p-2 text-flame-700 hover:bg-flame-100" aria-label="Copy code"><Copy className="h-4 w-4" /></button>
                  </div>
                  <ButtonA className="mt-3" full variant="soft" href={`https://wa.me/?text=${encodeURIComponent(`I used ${s.businessName} for ${SERVICE_NAMES[service].toLowerCase()}. Get an instant estimate with my code ${lead.referralCode}: ${shareLink}`)}`} icon={<WhatsAppIcon className="h-4 w-4" />}>
                    Share on WhatsApp
                  </ButtonA>
                </div>
              </Card>
            )}

            <p className="flex items-center justify-center gap-1.5 text-xs text-mist-400"><FileText className="h-3.5 w-3.5" />Private link. Only people you share it with can see it. <Link to="/privacy" className="underline">Privacy</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
