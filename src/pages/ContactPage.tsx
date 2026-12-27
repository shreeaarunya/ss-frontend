import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building, CircleCheck, Clock, Mail, MapPin, Phone, Siren } from 'lucide-react';
import type { Lead, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { useUI } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { getSource } from '@/lib/source';
import { attempt, submitEnquiry } from '@/lib/actions';
import { normalizePhone, telHref, waLink } from '@/lib/utils';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Button, ButtonLink } from '@/components/ui/Button';
import { InstagramIcon, WhatsAppIcon } from '@/components/brand/Brand';
import { PageHero } from '@/components/site/SiteBits';

export default function ContactPage() {
  useTitle('Contact');
  const s = useDB((st) => st.settings);
  const areas = useDB((st) => st.areas);
  const openHelp = useUI((st) => st.setHelpOpen);
  const [f, setF] = useState({ name: '', phone: '', email: '', service: 'cctv' as ServiceId, area: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Lead | null>(null);

  const send = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'Please enter your name.';
    if (!normalizePhone(f.phone)) e.phone = 'Enter a 10-digit mobile number.';
    if (!f.area) e.area = 'Pick your area.';
    if (!f.message.trim()) e.message = 'Tell us briefly what you need.';
    setErrors(e);
    if (Object.keys(e).length) return;
    attempt(submitEnquiry({ kind: 'contact', service: f.service, area: f.area, source: getSource(), contact: { name: f.name, phone: normalizePhone(f.phone)!, email: f.email, message: f.message } }), setDone);
  };

  const cards = [
    { icon: Phone, title: 'Call', value: s.phone, href: telHref(s.phone) },
    { icon: WhatsAppIcon, title: 'WhatsApp', value: 'Chat with us', href: waLink(s.whatsapp, 'Hi Sutar Solutions, ') },
    { icon: Mail, title: 'Email', value: s.email, href: `mailto:${s.email}` },
    { icon: InstagramIcon, title: 'Instagram', value: `@${s.instagram}`, href: `https://instagram.com/${s.instagram}` },
  ];

  return (
    <>
      <PageHero eyebrow="Contact" title="Talk to Sutar Solutions" text={`Call, WhatsApp or send a message. ${s.ownerName} or the team will get back to you within working hours.`} />
      <section className="container-x grid gap-10 py-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.map((c) => (
              <a key={c.title} href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className={`group rounded-[24px] border border-black/[0.08] bg-white p-5 transition hover:border-flame-300 hover:shadow-soft${c.title === 'Email' ? ' sm:col-span-2' : ''}`}>
                <c.icon className="h-6 w-6 text-flame-500" />
                <p className="mt-4 text-sm text-mist-500">{c.title}</p>
                <p className="break-all font-semibold text-ink-950 group-hover:text-flame-700">{c.value}</p>
              </a>
            ))}
          </div>
          <div className="rounded-3xl border border-mist-200 bg-white p-6">
            <p className="flex items-center gap-2.5 font-semibold text-ink-950"><Clock className="h-5 w-5 text-flame-500" />{s.hours}</p>
            <p className="mt-3 flex items-center gap-2.5 font-semibold text-ink-950"><MapPin className="h-5 w-5 text-flame-500" />All of North and South Goa</p>
          </div>
          <button type="button" onClick={() => openHelp(true)} className="flex w-full items-center gap-4 rounded-3xl bg-red-50 p-6 text-left ring-1 ring-red-200 transition hover:bg-red-100">
            <Siren className="h-7 w-7 shrink-0 text-red-600" />
            <span><span className="block font-semibold text-red-900">Power cut, sparking or cameras down?</span><span className="text-sm text-red-800">Send an urgent request. It reaches {s.ownerName} at once.</span></span>
          </button>
          <Link to="/business" className="flex items-center gap-4 rounded-3xl border border-mist-200 bg-white p-6 transition hover:border-flame-300">
            <Building className="h-7 w-7 shrink-0 text-ink-800" />
            <span><span className="block font-semibold text-ink-950">Schools, offices, hotels and societies</span><span className="text-sm text-mist-500">Send drawings or a requirement list for a formal quotation.</span></span>
          </Link>
        </div>

        <div className="rounded-[1.75rem] border border-mist-200 bg-white p-6 shadow-soft sm:p-8">
          {done ? (
            <div className="py-10 text-center">
              <CircleCheck className="mx-auto h-12 w-12 text-emerald-500" />
              <h2 className="mt-4 text-2xl font-semibold">Message sent</h2>
              <p className="mx-auto mt-2 max-w-sm text-mist-600">Reference {done.ref}. We’ll call you on {done.phone} within working hours.</p>
              <div className="mt-6 flex justify-center gap-3">
                <ButtonLink to={`/q/${done.token}`} variant="outline">View your request</ButtonLink>
                <Button variant="ghost" onClick={() => setDone(null)}>Send another</Button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-2xl font-semibold text-ink-950">Send a message</h2>
              <p className="mt-1 text-mist-600">For a price, the <Link to="/estimate" className="link">instant estimate</Link> is faster.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Your name" htmlFor="ct-name" error={errors.name}><Input id="ct-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" invalid={!!errors.name} /></Field>
                <Field label="Mobile number" htmlFor="ct-phone" error={errors.phone}><Input id="ct-phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="tel" invalid={!!errors.phone} /></Field>
                <Field label="Email" htmlFor="ct-email" optional><Input id="ct-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></Field>
                <Field label="Service" htmlFor="ct-svc">
                  <Select id="ct-svc" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV & surveillance' }, { value: 'electrical', label: 'Electrical works' }, { value: 'security', label: 'Security & automation' }]} />
                </Field>
                <Field className="sm:col-span-2" label="Area" htmlFor="ct-area" error={errors.area}><AreaPicker id="ct-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
                <Field className="sm:col-span-2" label="How can we help?" htmlFor="ct-msg" error={errors.message}><Textarea id="ct-msg" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} invalid={!!errors.message} /></Field>
              </div>
              <Button className="mt-6" size="lg" onClick={send}>Send message</Button>
            </>
          )}
        </div>
      </section>
    </>
  );
}
