import { useState } from 'react';
import { Check, CircleCheck, FileSpreadsheet, Paperclip, X } from 'lucide-react';
import type { Lead, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { getSource } from '@/lib/source';
import { attempt, submitEnquiry } from '@/lib/actions';
import { normalizePhone } from '@/lib/utils';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Chip } from '@/components/ui/Controls';
import { Button, ButtonLink } from '@/components/ui/Button';
import { PageHero } from '@/components/site/SiteBits';

const NEEDS: { id: string; label: string; service: ServiceId }[] = [
  { id: 'cctv', label: 'CCTV cameras', service: 'cctv' },
  { id: 'electrical', label: 'Electrical work', service: 'electrical' },
  { id: 'access', label: 'Access control / biometric', service: 'security' },
  { id: 'barriers', label: 'Boom or flap barriers', service: 'security' },
  { id: 'epabx', label: 'EPABX / intercom', service: 'security' },
  { id: 'alarm', label: 'Alarm system', service: 'security' },
  { id: 'amc', label: 'Annual maintenance (AMC)', service: 'cctv' },
];

const ORGS = ['School or college', 'Office or clinic', 'Hotel or resort', 'Housing society', 'Shop or showroom', 'Factory or warehouse', 'Builder or architect', 'Other'];

export default function BusinessPage() {
  useTitle('Business enquiries');
  const areas = useDB((s) => s.areas);
  const [f, setF] = useState({ org: ORGS[0], company: '', name: '', phone: '', email: '', area: '', details: '' });
  const [needs, setNeeds] = useState<string[]>(['cctv']);
  const [files, setFiles] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Lead | null>(null);

  const send = () => {
    const e: Record<string, string> = {};
    if (!f.company.trim()) e.company = 'Enter the organisation name.';
    if (!f.name.trim()) e.name = 'Enter a contact name.';
    if (!normalizePhone(f.phone)) e.phone = 'Enter a 10-digit mobile number.';
    if (!f.area) e.area = 'Pick the site location.';
    if (!needs.length) e.needs = 'Pick at least one requirement.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const service = NEEDS.find((n) => n.id === needs[0])?.service ?? 'cctv';
    const needText = NEEDS.filter((n) => needs.includes(n.id)).map((n) => n.label).join(', ');
    attempt(submitEnquiry({
      kind: 'business', service, area: f.area, company: f.company, attachments: files, source: getSource(),
      contact: { name: f.name, phone: normalizePhone(f.phone)!, email: f.email, message: `${f.org}. Needs: ${needText}.${f.details ? ` ${f.details}` : ''}` },
    }), setDone);
  };

  return (
    <>
      <PageHero eyebrow="For organisations" title="Schools, offices, hotels and housing societies" text="Send your requirement or drawings. We survey the site and give you a formal, itemised quotation with specifications, ready for your approval process." />
      <section className="container-x grid gap-10 py-14 lg:grid-cols-[0.85fr_1.15fr]">
        <div>
          <h2 className="text-2xl font-semibold text-ink-950">What you get</h2>
          <ul className="mt-5 space-y-4">
            {[
              ['Site survey', 'We walk the site, note every camera position, point and cable route.'],
              ['Formal quotation', 'Itemised with brands, specifications, HSN codes and GST, as a PDF and spreadsheet.'],
              ['One point of contact', 'CCTV, electrical, access control and EPABX handled by one team.'],
              ['GST invoices', 'Proper tax invoices with your GSTIN, for your accounts.'],
              ['AMC with priority response', 'Scheduled maintenance and faster fault visits.'],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-flame-500 text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                <span><span className="block font-semibold text-ink-950">{t}</span><span className="text-mist-600">{d}</span></span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex items-center gap-3 rounded-3xl bg-ink-950 p-6 text-white">
            <FileSpreadsheet className="h-8 w-8 shrink-0 text-spark" />
            <p className="text-sm text-ink-100">Have a BOQ or tender document? Attach it and we will price it line by line.</p>
          </div>
        </div>
        <div className="rounded-[1.75rem] border border-mist-200 bg-white p-6 shadow-soft sm:p-8">
          {done ? (
            <div className="py-10 text-center">
              <CircleCheck className="mx-auto h-12 w-12 text-emerald-500" />
              <h2 className="mt-4 text-2xl font-semibold">Enquiry received</h2>
              <p className="mx-auto mt-2 max-w-sm text-mist-600">Reference {done.ref}. We will call {done.name} to plan the site survey.</p>
              <ButtonLink className="mt-6" to={`/q/${done.token}`} variant="outline">View your enquiry</ButtonLink>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Type of organisation" htmlFor="b-org"><Select id="b-org" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} options={ORGS.map((o) => ({ value: o, label: o }))} /></Field>
                <Field label="Organisation name" htmlFor="b-co" error={errors.company}><Input id="b-co" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} invalid={!!errors.company} /></Field>
                <Field label="Contact person" htmlFor="b-name" error={errors.name}><Input id="b-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
                <Field label="Mobile number" htmlFor="b-phone" error={errors.phone}><Input id="b-phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} invalid={!!errors.phone} /></Field>
                <Field label="Email" htmlFor="b-email" optional><Input id="b-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
                <Field label="Site location" htmlFor="b-area" error={errors.area}><AreaPicker id="b-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
              </div>
              <div className="mt-6">
                <p className="mb-2 text-sm font-medium">What do you need?</p>
                <div className="flex flex-wrap gap-2">
                  {NEEDS.map((n) => (
                    <Chip key={n.id} active={needs.includes(n.id)} onClick={() => setNeeds((x) => (x.includes(n.id) ? x.filter((y) => y !== n.id) : [...x, n.id]))}>
                      {needs.includes(n.id) && <Check className="h-3.5 w-3.5" />}{n.label}
                    </Chip>
                  ))}
                </div>
                {errors.needs && <p className="mt-2 text-[13px] font-medium text-red-600">{errors.needs}</p>}
              </div>
              <Field className="mt-6" label="Details" htmlFor="b-det" optional><Textarea id="b-det" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} placeholder="Number of floors, classrooms or rooms, timeline, existing equipment…" /></Field>
              <div className="mt-6">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-mist-300 px-4 py-2.5 text-sm font-semibold hover:bg-mist-50">
                  <Paperclip className="h-4 w-4" />Attach drawings or BOQ
                  <input type="file" multiple className="sr-only" onChange={(e) => setFiles((x) => [...x, ...Array.from(e.target.files ?? []).map((file) => file.name)])} />
                </label>
                {files.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {files.map((n) => (
                      <li key={n} className="inline-flex items-center gap-1.5 rounded-full bg-mist-100 px-3 py-1 text-sm">{n}<button type="button" onClick={() => setFiles((x) => x.filter((y) => y !== n))} aria-label={`Remove ${n}`}><X className="h-3.5 w-3.5" /></button></li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-mist-500">In this preview only the file names are saved. Uploads are stored once the backend is connected.</p>
              </div>
              <Button className="mt-6" size="lg" onClick={send}>Send enquiry</Button>
            </>
          )}
        </div>
      </section>
    </>
  );
}
