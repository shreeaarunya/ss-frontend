import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, ChevronDown, CircleCheck, Download, MapPin, Plus, ShieldCheck, Star, X } from 'lucide-react';
import type { JobDevice } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { addMonths, cn, dayKey, formatDate, formatINR, formatPhone, telHref, uid, waLink } from '@/lib/utils';
import { jobDoneMessage, mapsLink } from '@/lib/messages';
import { downloadHandoverPdf } from '@/lib/pdf';
import { Button, ButtonA } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Overlay';
import { JOB_STATUS, KV, NumberInput, PageHeader, Section, SendButton, StatusBadge, useIsPhone } from '../ui';
import { sendOrOpen, told } from '../send';

export default function JobDetail() {
  const { id } = useParams();
  const state = useDB();
  const job = state.jobs.find((j) => j.id === id);
  useTitle(job ? job.number : 'Job');
  const phone = useIsPhone();
  const [done, setDone] = useState(false);
  const [amcOpen, setAmcOpen] = useState(false);
  const [plan, setPlan] = useState({ plan: 'CCTV Care', visits: 2, amount: 2500 });
  if (!job) return <div className="py-20 text-center"><p className="text-lg font-semibold">Job not found.</p><Link to="/admin/jobs" className="link mt-2 inline-block">Back to jobs</Link></div>;

  const s = state.settings;
  const tech = s.team.find((t) => t.name === job.technician);
  const lead = job.leadId ? state.leads.find((l) => l.id === job.leadId) : undefined;
  const margin = job.value - job.materialsCost;
  const setDevice = (did: string, patch: Partial<JobDevice>) => state.updateJob(job.id, { devices: job.devices.map((d) => (d.id === did ? { ...d, ...patch } : d)) });
  const hasAmc = state.amc.some((a) => a.jobId === job.id);
  const progress = job.checklist.filter((c) => c.done).length;

  return (
    <>
      <PageHeader
        back={{ to: '/admin/jobs', label: 'Jobs' }}
        title={<span className="flex flex-wrap items-center gap-3">{job.number}<StatusBadge map={JOB_STATUS} value={job.status} /></span>}
        description={`${job.title} · ${job.customer.name}`}
        actions={
          <>
            {(tech?.phone || tech?.email) && <SendButton address={tech.email} onClick={() => sendOrOpen(state.sendJobCard(job.id), `Job card for ${job.technician}`, tech.phone)}>Send job card</SendButton>}
            {job.status === 'completed' ? (
              <Button variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadHandoverPdf(job, s)}><span className="sm:hidden">Certificate</span><span className="max-sm:hidden">Handover certificate</span></Button>
            ) : (
              <Button icon={<CircleCheck className="h-4 w-4" />} onClick={() => setDone(true)}>Mark completed</Button>
            )}
          </>
        }
      />

      <div className="grid gap-5 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5 sm:space-y-6">
          <Section title="Checklist" description={`${progress} of ${job.checklist.length} done. Tick them off on site.`}>
            <div className="h-1.5 overflow-hidden rounded-full bg-mist-100"><div className="h-full rounded-full bg-filament-x transition-all" style={{ width: `${(progress / Math.max(1, job.checklist.length)) * 100}%` }} /></div>
            <ul className="mt-4 space-y-2">
              {job.checklist.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => state.toggleChecklist(job.id, c.id)} className={cn('flex min-h-[52px] w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-[15px] sm:text-sm transition', c.done ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-ink-900/[0.1] hover:bg-mist-50')}>
                    <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border', c.done ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-ink-300')}>{c.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                    <span className={cn(c.done && 'line-through decoration-emerald-400')}>{c.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Devices and warranty" description="Serial numbers go on the customer’s handover certificate." actions={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => state.updateJob(job.id, { devices: [...job.devices, { id: uid('dv_'), name: 'Device', serial: '', warrantyMonths: 12 }] })}>Add device</Button>} bodyClass="p-0">
            {phone && (
              <ul className="divide-y divide-ink-900/[0.07]">
                {job.devices.map((d) => (
                  <li key={d.id} className="px-4 pb-1.5 pt-4">
                    <p className="mb-2 text-[15px] font-medium leading-snug text-ink-900">{d.name}</p>
                    <Input value={d.serial} onChange={(e) => setDevice(d.id, { serial: e.target.value.toUpperCase() })} placeholder="Serial number" aria-label={`Serial number of ${d.name}`} autoCapitalize="characters" autoComplete="off" className="font-mono" />
                    <details className="group">
                      <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-1 text-[14px] text-ink-500 [&::-webkit-details-marker]:hidden">Warranty until {formatDate(addMonths(job.completedAt ?? job.date, d.warrantyMonths))}<ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
                      <div className="grid gap-3 pb-2.5">
                        <Field label="Device" htmlFor={`dv-n-${d.id}`}><Input id={`dv-n-${d.id}`} value={d.name} onChange={(e) => setDevice(d.id, { name: e.target.value })} /></Field>
                        <Field label="Warranty" htmlFor={`dv-w-${d.id}`}><NumberInput id={`dv-w-${d.id}`} suffix="months" min={0} value={d.warrantyMonths} onChange={(v) => setDevice(d.id, { warrantyMonths: Math.max(0, Math.round(v)) })} /></Field>
                        <Button size="sm" variant="ghost" className="justify-self-start text-red-600" icon={<X className="h-4 w-4" />} onClick={() => state.updateJob(job.id, { devices: job.devices.filter((x) => x.id !== d.id) })}>Remove this device</Button>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <div className="overflow-x-auto">
              {!phone && <table className="w-full min-w-[640px] text-[15px] sm:text-sm">
                <thead className="bg-mist-50/80"><tr className="border-b border-ink-900/[0.1] text-left text-[13px] text-ink-500"><th className="px-5 py-2.5 font-semibold">Device</th><th className="px-2 py-2.5 font-semibold">Serial number</th><th className="w-32 px-2 py-2.5 font-semibold">Warranty (months)</th><th className="px-2 py-2.5 font-semibold">Until</th><th className="w-10" /></tr></thead>
                <tbody className="divide-y divide-ink-900/[0.07]">
                  {job.devices.map((d) => (
                    <tr key={d.id}>
                      <td className="px-5 py-2"><input value={d.name} onChange={(e) => setDevice(d.id, { name: e.target.value })} className="w-full rounded-lg border border-transparent px-2 py-1.5 hover:border-ink-900/[0.1] focus:border-flame-500 focus:outline-none" /></td>
                      <td className="px-2 py-2"><input value={d.serial} onChange={(e) => setDevice(d.id, { serial: e.target.value.toUpperCase() })} placeholder="Scan or type" className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 font-mono text-[13px]" /></td>
                      <td className="px-2 py-2"><input type="number" min={0} value={d.warrantyMonths} onChange={(e) => setDevice(d.id, { warrantyMonths: Number(e.target.value) })} className="w-full rounded-lg border border-ink-900/[0.1] px-2 py-1.5 text-right tabular-nums" /></td>
                      <td className="whitespace-nowrap px-2 py-2 text-ink-600">{formatDate(addMonths(job.completedAt ?? job.date, d.warrantyMonths))}</td>
                      <td className="pr-3"><button type="button" onClick={() => state.updateJob(job.id, { devices: job.devices.filter((x) => x.id !== d.id) })} className="grid h-9 w-9 place-items-center rounded-lg text-ink-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove device"><X className="h-4 w-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>}
              {job.devices.length === 0 && <p className="px-5 py-8 text-center text-[15px] sm:text-sm text-ink-500">No devices on this job.</p>}
            </div>
          </Section>

          <Section title="Notes">
            <Textarea rows={3} value={job.notes} onChange={(e) => state.updateJob(job.id, { notes: e.target.value })} placeholder="Site details, materials used, anything to remember" />
          </Section>
        </div>

        <div className="space-y-5 sm:space-y-6">
          <Section title="Customer">
            <div className="divide-y divide-ink-900/[0.07]">
              <KV label="Name">{job.customer.name}</KV>
              <KV label="Phone"><a href={telHref(job.customer.phone)} className="hover:text-flame-700">{formatPhone(job.customer.phone)}</a></KV>
              <KV label="Address">{[job.customer.address, job.customer.area].filter(Boolean).join(', ')}</KV>
            </div>
            <a href={mapsLink(`${job.customer.address ?? ''} ${job.customer.area}, Goa`)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex h-11 items-center gap-1.5 text-[15px] sm:text-sm font-semibold text-flame-700 hover:underline sm:h-8"><MapPin className="h-4 w-4" />Open in Google Maps</a>
            {lead && <Link to={`/admin/enquiries/${lead.id}`} className="ml-5 inline-flex h-11 items-center text-[15px] sm:text-sm font-semibold text-ink-700 hover:underline sm:h-8">Enquiry {lead.ref}</Link>}
          </Section>

          <Section title="Schedule">
            <div className="grid gap-3">
              <Field label="Date" htmlFor="jd-d"><Input id="jd-d" type="date" value={job.date} onChange={(e) => state.updateJob(job.id, { date: e.target.value })} disabled={job.status === 'completed'} /></Field>
              <Field label="Time" htmlFor="jd-s"><Select id="jd-s" value={job.slot} onChange={(e) => state.updateJob(job.id, { slot: e.target.value })} options={s.slots.map((x) => ({ value: x, label: x }))} disabled={job.status === 'completed'} /></Field>
              <Field label="Technician" htmlFor="jd-t"><Select id="jd-t" value={job.technician} onChange={(e) => state.updateJob(job.id, { technician: e.target.value })} options={s.team.map((t) => ({ value: t.name, label: `${t.name} (${t.role})` }))} /></Field>
            </div>
          </Section>

          <Section title="Money">
            <div className="divide-y divide-ink-900/[0.07]">
              <KV label="Job value (incl. GST)">{formatINR(job.value)}</KV>
              <div className="flex items-center justify-between gap-4 py-2 text-[15px] sm:text-sm"><span className="text-ink-500">Materials cost</span><NumberInput small className="w-36" prefix="₹" value={job.materialsCost} onChange={(v) => state.updateJob(job.id, { materialsCost: v })} aria-label="Materials cost" /></div>
              <KV label="Gross margin"><span className={margin > 0 ? 'text-emerald-700' : 'text-red-600'}>{formatINR(margin)}</span></KV>
            </div>
          </Section>

          {job.status === 'completed' && (
            <Section title="After the job">
              <div className="grid gap-2">
                <ButtonA variant="outline" href={waLink(job.customer.phone, jobDoneMessage(job, s, lead?.token).body)} icon={<Star className="h-4 w-4" />}>Ask for a Google review</ButtonA>
                {!hasAmc && <Button variant="soft" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setAmcOpen(true)}>Start an AMC</Button>}
              </div>
              {!s.googleReviewUrl && <p className="mt-2 text-[13px] text-ink-500">Add your Google review link in Settings so it goes into the message.</p>}
            </Section>
          )}
        </div>
      </div>

      <Modal open={done} onClose={() => setDone(false)} title="Complete this job?" description="The customer gets a message with their handover details and a review request." footer={<><Button variant="ghost" onClick={() => setDone(false)}>Not yet</Button><Button icon={<CircleCheck className="h-4 w-4" />} onClick={() => { const sent = state.completeJob(job.id); setDone(false); toast({ title: `${job.number} completed`, ...told(sent, job.customer.name) }); }}>Mark completed</Button></>}>
        <p className="text-[15px] sm:text-sm text-ink-600">{progress < job.checklist.length ? `${job.checklist.length - progress} checklist items are not ticked yet. Completing marks them all done.` : 'All checklist items are done.'}</p>
      </Modal>
      <Modal open={amcOpen} onClose={() => setAmcOpen(false)} title="Start an AMC" footer={<><Button variant="ghost" onClick={() => setAmcOpen(false)}>Cancel</Button><Button onClick={() => { const today = dayKey(); state.createAmc({ customer: { ...job.customer }, service: job.service, plan: plan.plan, start: today, end: dayKey(addMonths(today, 12)), visitsPerYear: plan.visits, visitsDone: 0, nextVisit: dayKey(addMonths(today, Math.round(12 / plan.visits))), amount: plan.amount, jobId: job.id }); setAmcOpen(false); toast({ title: 'AMC started' }); }}>Start AMC</Button></>}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Plan" htmlFor="am-p"><Input id="am-p" value={plan.plan} onChange={(e) => setPlan({ ...plan, plan: e.target.value })} /></Field>
          <Field label="Visits a year" htmlFor="am-v"><NumberInput id="am-v" value={plan.visits} onChange={(v) => setPlan({ ...plan, visits: Math.max(1, Math.round(v)) })} /></Field>
          <Field label="Amount" htmlFor="am-a"><NumberInput id="am-a" prefix="₹" value={plan.amount} onChange={(v) => setPlan({ ...plan, amount: v })} /></Field>
        </div>
      </Modal>
    </>
  );
}
