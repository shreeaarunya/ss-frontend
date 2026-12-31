import { useState } from 'react';
import { Check, ClipboardList, FileText, Handshake, MapPinned, ReceiptIndianRupee, ShieldCheck } from 'lucide-react';
import type { Lead, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { getSource } from '@/lib/source';
import { attempt, submitEnquiry } from '@/lib/actions';
import { isEmail, normalizePhone, waLink } from '@/lib/utils';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Chip } from '@/components/ui/Controls';
import { Button, ButtonA, ButtonLink } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { FeatureGrid, SentCard } from '@/components/site/PageParts';
import { useFormCheck } from '@/lib/form';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { PageHero } from '@/components/site/SiteBits';

const NEEDS: { id: string; label: string; service: ServiceId }[] = [
  { id: 'cctv', label: 'CCTV cameras', service: 'cctv' },
  { id: 'electrical', label: 'Electrical work', service: 'electrical' },
  { id: 'access', label: 'Access control', service: 'security' },
  { id: 'attendance', label: 'Biometric attendance', service: 'security' },
  { id: 'barriers', label: 'Boom or flap barriers', service: 'security' },
  { id: 'epabx', label: 'EPABX / intercom', service: 'security' },
  { id: 'alarm', label: 'Alarm system', service: 'security' },
  { id: 'amc', label: 'Yearly maintenance', service: 'cctv' },
];

const ORGS = ['School or college', 'Office or clinic', 'Hotel or resort', 'Housing society', 'Shop or showroom', 'Factory or warehouse', 'Builder or architect', 'Other'];

const GET = [
  { icon: MapPinned, title: 'Site survey', text: 'We walk the site and note every camera position, point and cable route.' },
  { icon: FileText, title: 'Formal quotation', text: 'Itemised with brands, quantities, HSN codes and GST, as a PDF for your approval process.' },
  { icon: Handshake, title: 'One point of contact', text: 'CCTV, electrical, access control and EPABX handled by one team.' },
  { icon: ReceiptIndianRupee, title: 'GST invoices', text: 'Proper tax invoices for your accounts.' },
  { icon: ShieldCheck, title: 'Yearly maintenance', text: 'Scheduled check-ups and priority fault visits after the work is done.' },
  { icon: ClipboardList, title: 'BOQ or tender?', text: 'Send us the document and we price it line by line.' },
];

export default function BusinessPage() {
  const areas = useDB((s) => s.areas);
  const settings = useDB((s) => s.settings);
  const features = useFeatures();
  const [f, setF] = useState({ org: ORGS[0], company: '', name: '', phone: '', email: '', area: '', details: '' });
  const [needs, setNeeds] = useState<string[]>(['cctv']);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Lead | null>(null);

  const { errors, ok } = useFormCheck({
    needs: !needs.length && 'Pick at least one.',
    company: !f.company.trim() && 'Enter the organisation name.',
    name: !f.name.trim() && 'Enter a contact name.',
    phone: !normalizePhone(f.phone) && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !f.area && 'Pick the site location.',
    email: !!f.email.trim() && !isEmail(f.email) && 'Check the email address.',
  });
  const send = () => {
    if (sending || !ok()) return;
    const service = NEEDS.find((n) => n.id === needs[0])?.service ?? 'cctv';
    const needText = NEEDS.filter((n) => needs.includes(n.id)).map((n) => n.label).join(', ');
    setSending(true);
    attempt(
      submitEnquiry({
        kind: 'business', service, area: f.area, company: f.company, source: getSource(),
        contact: { name: f.name, phone: normalizePhone(f.phone)!, email: f.email, message: `${f.org}. Needs: ${needText}.${f.details ? ` ${f.details}` : ''}` },
      }),
      (lead) => { setSending(false); setDone(lead); },
      () => setSending(false),
    );
  };

  const about = done ? `${done.company ?? done.name}, reference ${done.ref}` : '';

  return (
    <>
      <PageHero eyebrow="For organisations" title={<>One team for the <em className="accent">whole site.</em></>} text="Schools, offices, hotels and housing societies: tell us what you need. We survey the site and send a formal, itemised quotation." />
      <section className="container-x pb-14 sm:pb-20">
        <div className="card max-w-3xl p-5 sm:p-8">
          {done ? (
            <SentCard title="Enquiry received" text={<>Your reference is <span className="font-semibold text-ink-950">{done.ref}</span>. We’ll call {done.name} to plan the site survey. Have drawings or a BOQ? Send them now with this reference.</>}>
              <ButtonA href={waLink(settings.whatsapp, `Hi, sending the drawings for ${about}.`)} variant="whatsapp" size="lg" icon={<WhatsAppIcon className="h-5 w-5" />}>Send drawings on WhatsApp</ButtonA>
              <ButtonA href={`mailto:${settings.email}?subject=${encodeURIComponent(`Drawings: ${about}`)}`} variant="outline" size="lg">Send by email</ButtonA>
              <ButtonLink to={`/q/${done.token}`} variant="ghost" size="lg">View your enquiry</ButtonLink>
            </SentCard>
          ) : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); send(); }}>
              <h2 className="title-3 text-ink-950">What do you need?</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {NEEDS.map((n) => (
                  <Chip key={n.id} active={needs.includes(n.id)} onClick={() => setNeeds((x) => (x.includes(n.id) ? x.filter((y) => y !== n.id) : [...x, n.id]))}>
                    {needs.includes(n.id) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}{n.label}
                  </Chip>
                ))}
              </div>
              {errors.needs && <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">{errors.needs}</p>}
              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <Field label="Type of organisation" htmlFor="b-org"><Select id="b-org" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} options={ORGS.map((o) => ({ value: o, label: o }))} /></Field>
                <Field label="Organisation name" htmlFor="b-co" error={errors.company}><Input id="b-co" autoComplete="organization" autoCapitalize="words" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} invalid={!!errors.company} /></Field>
                <Field label="Contact person" htmlFor="b-name" error={errors.name}><Input id="b-name" autoComplete="name" autoCapitalize="words" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
                <Field label="Mobile number" htmlFor="b-phone" error={errors.phone}><Input id="b-phone" type="tel" autoComplete="tel" placeholder="98765 43210" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} invalid={!!errors.phone} /></Field>
                <Field label="Site location" htmlFor="b-area" error={errors.area}><AreaPicker id="b-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
                <Field label="Email" htmlFor="b-email" optional error={errors.email} hint={emailFirst(features) ? 'The quotation and updates go here.' : undefined}><Input id="b-email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!errors.email} /></Field>
                <Field className="sm:col-span-2" label="Details" htmlFor="b-det" optional hint="Drawings and BOQs can be sent on WhatsApp or by email on the next screen."><Textarea id="b-det" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} placeholder="Floors, rooms or classrooms, existing equipment, when you need it" /></Field>
              </div>
              <Button type="submit" className="mt-7 w-full sm:w-auto" size="xl" loading={sending}>Ask for a quotation</Button>
            </form>
          )}
        </div>
      </section>
      <section className="bg-mist-100">
        <div className="container-x section">
          <SectionHeading eyebrow="What you get" title="Ready for your" accent="approval process." />
          <FeatureGrid className="mt-7 sm:mt-12" items={GET} />
        </div>
      </section>
    </>
  );
}
