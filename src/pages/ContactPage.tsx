import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building, ChevronRight, Clock, Mail, MapPin, Phone, Siren } from 'lucide-react';
import type { Lead, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { useUI } from '@/store/ui';
import { getSource } from '@/lib/source';
import { attempt, submitEnquiry } from '@/lib/actions';
import { cn, formatPhone, isEmail, normalizePhone, openDays, telHref, waLink } from '@/lib/utils';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Button, ButtonLink } from '@/components/ui/Button';
import { InstagramIcon, WhatsAppIcon } from '@/components/brand/Brand';
import { SentCard } from '@/components/site/PageParts';
import { useFormCheck } from '@/lib/form';
import { PageHero } from '@/components/site/SiteBits';

export default function ContactPage() {
  const s = useDB((st) => st.settings);
  const areas = useDB((st) => st.areas);
  const openHelp = useUI((st) => st.setHelpOpen);
  const features = useFeatures();
  const [f, setF] = useState({ name: '', phone: '', email: '', service: 'cctv' as ServiceId, area: '', message: '' });
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Lead | null>(null);

  const { errors, ok } = useFormCheck({
    name: !f.name.trim() && 'Please enter your name.',
    phone: !normalizePhone(f.phone) && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !f.area && 'Pick your area.',
    message: !f.message.trim() && 'Tell us briefly what you need.',
    email: !!f.email.trim() && !isEmail(f.email) && 'Check the email address.',
  });
  const send = () => {
    if (sending || !ok()) return;
    setSending(true);
    attempt(
      submitEnquiry({ kind: 'contact', service: f.service, area: f.area, source: getSource(), contact: { name: f.name, phone: normalizePhone(f.phone)!, email: f.email, message: f.message } }),
      (lead) => { setSending(false); setDone(lead); setF({ ...f, message: '' }); },
      () => setSending(false),
    );
  };

  const cards = [
    { icon: Phone, title: 'Call us', value: s.phone, href: telHref(s.phone), tone: 'bg-ink-900 text-white' },
    { icon: WhatsAppIcon, title: 'WhatsApp', value: 'Chat with us', href: waLink(s.whatsapp, 'Hi Sutar Solutions, '), tone: 'bg-[#15803d] text-white' },
    { icon: Mail, title: 'Email', value: 'Write to us', full: s.email, href: `mailto:${s.email}`, tone: 'bg-flame-50 text-flame-700 ring-1 ring-flame-200' },
    { icon: InstagramIcon, title: 'Instagram', value: 'See our work', full: `@${s.instagram}`, href: `https://instagram.com/${s.instagram}`, tone: 'bg-flame-50 text-flame-700 ring-1 ring-flame-200' },
  ];

  return (
    <>
      <PageHero eyebrow="Contact" title={<>Talk to us. <em className="accent">We answer.</em></>} text={`Call, WhatsApp or send a message. ${s.ownerName} or the team gets back to you within working hours.`} />
      <section className="container-x grid gap-5 pb-14 sm:pb-24 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-10">
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {cards.map((c) => (
              <a key={c.title} href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="card group min-w-0 p-4 transition active:scale-[0.98] sm:p-6 sm:hover:-translate-y-0.5 sm:hover:shadow-lift">
                <span className={cn('grid h-11 w-11 place-items-center rounded-full', c.tone)}><c.icon className="h-5 w-5" /></span>
                <span className="mt-4 block text-[17px] font-semibold tracking-[-0.015em] text-ink-950">{c.title}</span>
                <span className="mt-0.5 block text-[14px] text-ink-500">{c.value}</span>
              </a>
            ))}
          </div>
          <button type="button" onClick={() => openHelp(true)} className="flex w-full items-center gap-4 rounded-[24px] bg-red-50 p-5 text-left ring-1 ring-red-200 transition hover:bg-red-100 active:scale-[0.99]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-600 text-white"><Siren className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold leading-snug text-red-900">Power cut, sparking or cameras down?</span>
              <span className="mt-0.5 block text-[14px] leading-snug text-red-800">Send an urgent request. It reaches {s.ownerName.split(' ')[0]} at once.</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-red-400" />
          </button>
          <div className="card hidden divide-y divide-ink-900/[0.07] px-6 lg:block"><Facts s={s} /></div>
        </div>

        <div className="card p-5 sm:p-8">
          {done ? (
            <SentCard title="Message sent" text={<>Your reference is <span className="font-semibold text-ink-950">{done.ref}</span>. We’ll call you on <span className="whitespace-nowrap">{formatPhone(done.phone)}</span> within working hours.</>}>
              <ButtonLink to={`/q/${done.token}`} variant="primary" size="lg">View your request</ButtonLink>
              <Button variant="outline" size="lg" onClick={() => setDone(null)}>Send another</Button>
            </SentCard>
          ) : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); send(); }}>
              <h2 className="title-3 text-ink-950">Send a message</h2>
              <p className="mt-1.5 text-[16px] text-ink-600">Only want a price? The <Link to="/estimate" className="link">instant estimate</Link> is faster.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Your name" htmlFor="ct-name" error={errors.name}><Input id="ct-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" autoCapitalize="words" invalid={!!errors.name} /></Field>
                <Field label="Mobile number" htmlFor="ct-phone" error={errors.phone}><Input id="ct-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" placeholder="98765 43210" invalid={!!errors.phone} /></Field>
                <Field label="Service" htmlFor="ct-svc">
                  <Select id="ct-svc" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV & surveillance' }, { value: 'electrical', label: 'Electrical works' }, { value: 'security', label: 'Security & automation' }]} />
                </Field>
                <Field label="Area" htmlFor="ct-area" error={errors.area}><AreaPicker id="ct-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
                <Field className="sm:col-span-2" label="How can we help?" htmlFor="ct-msg" error={errors.message}><Textarea id="ct-msg" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} invalid={!!errors.message} /></Field>
                <Field className="sm:col-span-2" label="Email" htmlFor="ct-email" optional error={errors.email} hint={emailFirst(features) ? 'We confirm your message and send updates here.' : undefined}><Input id="ct-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" invalid={!!errors.email} /></Field>
              </div>
              <Button type="submit" className="mt-6 w-full sm:w-auto" size="xl" loading={sending}>Send message</Button>
            </form>
          )}
        </div>
        <div className="card divide-y divide-ink-900/[0.07] px-5 sm:px-6 lg:hidden"><Facts s={s} /></div>
      </section>
    </>
  );
}

function Facts({ s }: { s: ReturnType<typeof useDB.getState>['settings'] }) {
  const row = 'flex min-h-[60px] items-center gap-4 py-3 text-[15px]';
  return (
    <>
      <p className={row}><Clock className="h-5 w-5 shrink-0 text-flame-600" /><span><span className="block font-semibold text-ink-950">{s.hours}</span><span className="text-ink-500">{openDays(s.closedDays)}</span></span></p>
      <p className={row}><MapPin className="h-5 w-5 shrink-0 text-flame-600" /><span><span className="block font-semibold text-ink-950">All of North and South Goa</span><span className="text-ink-500">Based in {s.address.split(',').slice(-2, -1).join('').trim() || 'Goa'}</span></span></p>
      <a href={`mailto:${s.email}`} className={row}><Mail className="h-5 w-5 shrink-0 text-flame-600" /><span className="min-w-0 break-all font-semibold text-ink-950">{s.email}</span></a>
      <Link to="/business" className={row}><Building className="h-5 w-5 shrink-0 text-flame-600" /><span className="min-w-0 flex-1"><span className="block font-semibold text-ink-950">Schools, offices, hotels, societies</span><span className="text-ink-500">Ask for a formal quotation</span></span><ChevronRight className="h-5 w-5 shrink-0 text-ink-300" /></Link>
    </>
  );
}
