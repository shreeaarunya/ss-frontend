import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarCheck, Check, Copy, ExternalLink, FileText, Mail, MessageCircle, Paperclip, Phone, Trash, CircleX } from 'lucide-react';
import type { Lead, LeadStatus } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { cn, copyText, formatDateTime, formatDay, formatINR, formatPhone, plural, telHref, timeAgo, waLink } from '@/lib/utils';
import { statsFor } from '@/lib/referrals';
import { customerLink, followUpText } from '@/lib/messages';
import { SIZE_LABELS, SERVICE_NAMES, PROPERTY_TYPES, ELECTRICAL_JOBS, SECURITY_SYSTEMS } from '@/lib/pricing/defaults';
import { kitFacts } from '@/lib/pricing/kit';
import { estimatePrice, optionName } from '@/lib/quote';
import { SOURCE_LABELS } from '@/lib/insights';
import { Button, ButtonA } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Overlay';
import { Textarea, Input } from '@/components/ui/Field';
import { SlotPicker } from '@/components/site/SlotPicker';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { KV, LEAD_STATUS, PageHeader, Section } from '../ui';

const LOST_REASONS = ['Price too high', 'Chose another installer', 'Postponed the work', 'No response', 'Outside our area'];

/** Who referred this customer (or a box to link them by hand), and the friends they referred. */
function ReferralRows({ lead }: { lead: Lead }) {
  const referrals = useDB((s) => s.referrals);
  const link = useDB((s) => s.linkReferral);
  const program = useDB((s) => s.settings.referral);
  const [code, setCode] = useState('');
  const mine = referrals.find((r) => r.friend.leadId === lead.id && r.status !== 'cancelled');
  const st = statsFor(referrals, lead.phone, program);
  return (
    <>
      <KV label="Referred by">
        {mine ? (
          <Link to="/admin/referrals" className="hover:text-flame-600">{mine.referrer.name} <span className="font-mono text-mist-500">({mine.code})</span></Link>
        ) : (
          <form className="flex gap-2" onSubmit={(e) => {
            e.preventDefault();
            const err = link(lead.id, code);
            if (err) toast({ tone: 'warning', title: err });
            else { toast({ title: 'Referral linked', description: 'The customer who referred gets their credit when this job is done.' }); setCode(''); }
          }}>
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Friend’s code" className="h-9 min-w-0" aria-label="Referral code" />
            <Button size="sm" variant="outline" type="submit" disabled={!code.trim()}>Link</Button>
          </form>
        )}
      </KV>
      <KV label="Their referral code">
        <span className="font-mono">{lead.referralCode}</span>
        {st.friends > 0 && <span className="ml-2 text-mist-500">· {plural(st.friends, 'friend')} referred{st.available > 0 ? `, ${formatINR(st.available)} credit to use` : ''}</span>}
      </KV>
    </>
  );
}

export default function EnquiryDetail() {
  const { id } = useParams();
  const state = useDB();
  const nav = useNavigate();
  const lead = state.leads.find((l) => l.id === id);
  useTitle(lead ? `${lead.name} · ${lead.ref}` : 'Enquiry');
  const [note, setNote] = useState('');
  const [visitOpen, setVisitOpen] = useState(false);
  const [lostOpen, setLostOpen] = useState(false);
  const [lostReason, setLostReason] = useState(LOST_REASONS[0]);
  const [lostOther, setLostOther] = useState('');
  const quote = lead?.quoteId ? state.quotes.find((q) => q.id === lead.quoteId) : undefined;
  const notices = useMemo(() => (lead ? state.notices.filter((n) => n.body.includes(lead.ref) || n.to.replace(/\D/g, '').endsWith(lead.phone)) : []), [state.notices, lead]);

  if (!lead) {
    return (
      <div className="py-20 text-center">
        <p className="text-lg font-semibold">This enquiry no longer exists.</p>
        <Link to="/admin/enquiries" className="link mt-2 inline-block">Back to enquiries</Link>
      </div>
    );
  }

  const s = state.settings;
  const e = lead.estimate;
  const i = lead.input;
  const statuses: LeadStatus[] = ['new', 'contacted', 'visit', 'quoted', 'won', 'lost'];

  const requirement: [string, string][] = [];
  if (i?.kit) {
    requirement.push(...kitFacts(i.kit));
    const changed = Object.entries(i.kit.adjust).filter(([, v]) => v !== 0).map(([key, v]) => `${state.priceItems.find((p) => p.key === key)?.name ?? key} ${v > 0 ? '+' : ''}${v}`);
    if (changed.length) requirement.push(['Changed by the customer', changed.join(', ')]);
    if (i.coupon) requirement.push(['Offer code', i.coupon]);
  } else if (i) {
    requirement.push(['Property', `${PROPERTY_TYPES.find((p) => p.id === i.property.type)?.label}, ${SIZE_LABELS[i.property.type][i.property.size]}${i.property.floors > 1 ? `, ${i.property.floors} floors` : ''}`]);
    if (i.service === 'cctv') requirement.push(['Cameras', `${i.cctv.indoor} indoor, ${i.cctv.outdoor} outdoor`], ['Recording', `${i.cctv.days} days`], ['Wiring', i.cctv.wiring === 'casing' ? 'PVC casing' : i.cctv.wiring === 'concealed' ? 'Concealed' : 'Existing pipes'], ['Extras', [i.cctv.mobile && 'phone view', i.cctv.night === 'colour' && 'colour night vision', i.cctv.audio && 'audio', i.cctv.ups && 'UPS', i.cctv.monitor && 'monitor'].filter(Boolean).join(', ') || 'None']);
    if (i.service === 'electrical') {
      requirement.push(['Job', ELECTRICAL_JOBS.find((j) => j.id === i.electrical.job)?.label ?? i.electrical.job]);
      if (['wiring', 'rewiring', 'points'].includes(i.electrical.job)) requirement.push(['Points', Object.entries(i.electrical.points).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k === 'ac' ? 'AC' : k}`).join(', ')], ['Finish', i.electrical.finish === 'concealed' ? 'Concealed' : 'Surface']);
      if (i.electrical.job === 'inverter') requirement.push(['Backup', `${i.electrical.backupHours} h`]);
    }
    if (i.service === 'security') requirement.push(['Systems', i.security.systems.map((x) => SECURITY_SYSTEMS.find((y) => y.id === x)?.label).join(', ')]);
    requirement.push(['Option', state.estimator.tiers[i.tier].name]);
    if (i.coupon) requirement.push(['Offer code', i.coupon]);
  }

  const openQuote = () => {
    if (quote) return nav(`/admin/quotes/${quote.id}`);
    const q = state.createQuote(lead.id);
    toast({ title: `Quotation ${q.number} drafted`, description: 'Lines copied from the estimate. Adjust after the site visit.' });
    nav(`/admin/quotes/${q.id}`);
  };

  return (
    <>
      <PageHeader
        back={{ to: '/admin/enquiries', label: 'Enquiries' }}
        title={<span className="flex flex-wrap items-center gap-3">{lead.name}{lead.company && <span className="text-mist-400">· {lead.company}</span>}</span>}
        description={`${lead.ref} · ${SERVICE_NAMES[lead.service]} · received ${formatDateTime(lead.createdAt)} (${timeAgo(lead.createdAt)})`}
        actions={
          <>
            <ButtonA variant="outline" href={telHref(lead.phone)} icon={<Phone className="h-4 w-4" />} onClick={() => state.markContacted(lead.id, 'Called the customer')}>Call</ButtonA>
            <ButtonA variant="whatsapp" href={waLink(lead.phone, followUpText(lead, s))} icon={<WhatsAppIcon className="h-4 w-4" />} onClick={() => state.markContacted(lead.id, 'Sent a WhatsApp follow-up')}>WhatsApp</ButtonA>
            <Button variant="dark" icon={<FileText className="h-4 w-4" />} onClick={openQuote}>{quote ? `Open ${quote.number}` : 'Create quotation'}</Button>
          </>
        }
      />

      {/* status pipeline */}
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-mist-200 bg-white p-2">
        {statuses.map((st) => {
          const active = lead.status === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => (st === 'lost' ? setLostOpen(true) : state.setLeadStatus(lead.id, st))}
              className={cn('flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition', active ? (st === 'lost' ? 'bg-mist-700 text-white' : st === 'won' ? 'bg-emerald-600 text-white' : 'bg-ink-950 text-white') : 'text-mist-500 hover:bg-mist-100 hover:text-ink-900')}
            >
              {LEAD_STATUS[st].label}
            </button>
          );
        })}
      </div>
      {lead.status === 'lost' && lead.lostReason && <p className="-mt-3 mb-6 text-sm text-mist-500">Lost: {lead.lostReason}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {(lead.urgent || lead.message) && (
            <Section title={lead.urgent ? 'Urgent request' : 'Message'}>
              <p className={cn('text-[15px] leading-relaxed', lead.urgent ? 'font-semibold text-red-800' : 'text-ink-800')}>{lead.message}</p>
              {lead.attachments && lead.attachments.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">{lead.attachments.map((a) => <li key={a} className="inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-3 py-1 text-sm"><Paperclip className="h-3.5 w-3.5" />{a}</li>)}</ul>
              )}
            </Section>
          )}

          {e && (
            <Section title={e.summary} description={`${e.custom ? 'CCTV package' : 'Website estimate'} · ${optionName(e, state.estimator.tiers)}`} actions={<span className="text-2xl font-semibold tracking-[-0.035em]">{estimatePrice(e)}</span>}>
              {requirement.length > 0 && (
                <dl className="mb-5 grid gap-x-8 gap-y-1 rounded-xl bg-mist-50 p-4 sm:grid-cols-2">
                  {requirement.map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-1 text-sm"><dt className="text-mist-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
                </dl>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead><tr className="border-b border-mist-200 text-left text-xs uppercase tracking-wider text-mist-500"><th className="py-2 font-semibold">Item</th><th className="py-2 text-right font-semibold">Qty</th><th className="py-2 text-right font-semibold">Rate</th><th className="py-2 text-right font-semibold">Amount</th></tr></thead>
                  <tbody className="divide-y divide-mist-100">
                    {e.lines.map((l, k) => (
                      <tr key={k}><td className="py-2 pr-3">{l.name}{l.detail && <span className="block text-xs text-mist-500">{l.detail}</span>}</td><td className="py-2 text-right tabular-nums">{l.qty} {l.unit}</td><td className="py-2 text-right tabular-nums">{formatINR(l.rate)}</td><td className="py-2 text-right font-semibold tabular-nums">{formatINR(l.amount)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
                <span className="text-mist-500">Subtotal <span className="font-semibold text-ink-900">{formatINR(e.subtotal)}</span></span>
                {e.discount > 0 && <span className="text-mist-500">Discount <span className="font-semibold text-emerald-700">-{formatINR(e.discount)}</span></span>}
                <span className="text-mist-500">{e.gstIncluded ? 'GST (included)' : 'GST'} <span className="font-semibold text-ink-900">{formatINR(e.gst)}</span></span>
                <span className="text-mist-500">Total <span className="font-semibold text-ink-900">{formatINR(e.total)}</span></span>
              </div>
            </Section>
          )}

          <Section title="Notes" description="Private, only visible to you.">
            <div className="space-y-3">
              {lead.notes.map((n) => (
                <div key={n.id} className="rounded-xl bg-amber-50/60 p-3 ring-1 ring-amber-100">
                  <p className="text-sm text-ink-900">{n.text}</p>
                  <p className="mt-1 text-xs text-mist-500">{n.by} · {formatDateTime(n.at)}</p>
                </div>
              ))}
              <div className="flex gap-2">
                <Textarea rows={2} value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Add a note: site details, what the customer prefers…" />
                <Button variant="dark" className="self-end" disabled={!note.trim()} onClick={() => { state.addLeadNote(lead.id, note.trim()); setNote(''); }}>Save</Button>
              </div>
            </div>
          </Section>

          <Section title="Activity">
            <ol className="relative space-y-4 border-l border-mist-200 pl-5">
              {[...lead.activity].reverse().map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-mist-400 ring-4 ring-white" />
                  <p className="text-sm text-ink-900">{a.text}</p>
                  <p className="text-xs text-mist-500">{formatDateTime(a.at)}{a.by ? ` · ${a.by}` : ''}</p>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Customer">
            <div className="divide-y divide-mist-100">
              <KV label="Phone"><a href={telHref(lead.phone)} className="hover:text-flame-600">{formatPhone(lead.phone)}</a></KV>
              {lead.email && <KV label="Email"><a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1 hover:text-flame-600"><Mail className="h-3.5 w-3.5" />{lead.email}</a></KV>}
              <KV label="Area">{lead.area}</KV>
              {lead.address && <KV label="Address">{lead.address}</KV>}
              <KV label="Source">{SOURCE_LABELS[lead.source]}</KV>
              <ReferralRows lead={lead} />
              <KV label="First reply">{lead.contactedAt ? timeAgo(lead.contactedAt) : <Badge tone="red">Not contacted yet</Badge>}</KV>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={async () => toast({ title: (await copyText(customerLink(s, lead.token))) ? 'Customer link copied' : 'Could not copy', description: customerLink(s, lead.token) })}>Copy link</Button>
              <a href={`/q/${lead.token}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-mist-300 text-sm font-semibold hover:bg-mist-50"><ExternalLink className="h-3.5 w-3.5" />Customer view</a>
            </div>
          </Section>

          <Section title="Site visit" actions={<Button size="sm" variant="outline" icon={<CalendarCheck className="h-3.5 w-3.5" />} onClick={() => setVisitOpen(true)}>{lead.visit && lead.visit.status !== 'cancelled' ? 'Move' : 'Book'}</Button>}>
            {lead.visit && lead.visit.status !== 'cancelled' ? (
              <div>
                <p className="text-2xl font-semibold tracking-[-0.03em] text-ink-950">{formatDay(lead.visit.date)}</p>
                <p className="text-sm text-mist-600">{lead.visit.slot} · {lead.area}</p>
                <div className="mt-3 flex items-center gap-2">
                  {lead.visit.status === 'done' ? <Badge tone="green" dot>Done</Badge> : (
                    <>
                      <Button size="sm" variant="soft" icon={<Check className="h-3.5 w-3.5" />} onClick={() => { state.updateLead(lead.id, { visit: { ...lead.visit!, status: 'done' }, activity: [...lead.activity, { id: `v${Date.now()}`, at: new Date().toISOString(), text: 'Site visit done', by: s.ownerName }] }); toast({ title: 'Visit marked done', description: 'Next: send the final quotation.' }); }}>Mark done</Button>
                      <Button size="sm" variant="ghost" onClick={() => state.cancelVisit(lead.id)}>Cancel</Button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-mist-500">No visit booked. Book one here or let the customer pick a slot from their link.</p>
            )}
          </Section>

          {quote && (
            <Section title="Quotation">
              <Link to={`/admin/quotes/${quote.id}`} className="flex items-center justify-between rounded-xl border border-mist-200 p-3 hover:bg-mist-50">
                <span><span className="block font-semibold">{quote.number}</span><span className="text-xs text-mist-500">Version {quote.version} · {quote.status}</span></span>
                <ExternalLink className="h-4 w-4 text-mist-400" />
              </Link>
            </Section>
          )}

          <Section title="Messages sent" description="WhatsApp and email alerts for this enquiry.">
            {notices.length === 0 ? <p className="text-sm text-mist-500">None yet.</p> : (
              <ul className="space-y-2">
                {notices.slice(0, 6).map((n) => (
                  <li key={n.id} className="flex items-start gap-2.5 text-sm">
                    {n.channel === 'whatsapp' ? <WhatsAppIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" /> : n.channel === 'email' ? <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" /> : <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-flame-500" />}
                    <span className="min-w-0"><span className="block truncate font-medium">{n.title}</span><span className="text-xs text-mist-500">To {n.audience === 'owner' ? 'you' : 'customer'} · {timeAgo(n.at)}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <button type="button" onClick={() => { if (window.confirm(`Delete enquiry ${lead.ref}? This cannot be undone.`)) { state.deleteLead(lead.id); nav('/admin/enquiries'); } }} className="inline-flex items-center gap-2 text-sm font-semibold text-mist-400 hover:text-red-600">
            <Trash className="h-4 w-4" />Delete enquiry
          </button>
        </div>
      </div>

      <Modal open={visitOpen} onClose={() => setVisitOpen(false)} title={`Site visit for ${lead.name}`} description="The customer gets a WhatsApp confirmation.">
        <SlotPicker current={lead.visit && lead.visit.status === 'booked' ? { date: lead.visit.date, slot: lead.visit.slot } : undefined} onPick={(d, slot) => { state.bookVisit(lead.id, d, slot, 'owner'); setVisitOpen(false); toast({ title: 'Visit booked', description: `${formatDay(d)} at ${slot}` }); }} />
      </Modal>
      <Modal
        open={lostOpen}
        onClose={() => setLostOpen(false)}
        title="Mark as lost"
        description="Knowing why helps you price better."
        footer={<><Button variant="ghost" onClick={() => setLostOpen(false)}>Cancel</Button><Button variant="dark" icon={<CircleX className="h-4 w-4" />} onClick={() => { state.setLeadStatus(lead.id, 'lost', lostReason === 'Other' ? lostOther : lostReason); setLostOpen(false); }}>Mark lost</Button></>}
      >
        <div className="space-y-2">
          {[...LOST_REASONS, 'Other'].map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-3 rounded-xl border border-mist-200 px-4 py-3 text-sm hover:bg-mist-50">
              <input type="radio" name="lost" checked={lostReason === r} onChange={() => setLostReason(r)} className="accent-flame-500" />{r}
            </label>
          ))}
          {lostReason === 'Other' && <Input value={lostOther} onChange={(ev) => setLostOther(ev.target.value)} placeholder="Reason" />}
        </div>
      </Modal>
    </>
  );
}
