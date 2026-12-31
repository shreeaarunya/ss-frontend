import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, LifeBuoy, Phone, Search, Trash } from 'lucide-react';
import type { ServiceId, Ticket } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, howSent, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { PREVIEW } from '@/lib/config';
import { attempt, findTicket, raiseTicket } from '@/lib/actions';
import { cn, formatDateTime, isEmail, normalizePhone, readImageFile, telHref } from '@/lib/utils';
import { SUPPORT_CATEGORIES } from '@/data/content';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Segmented } from '@/components/ui/Controls';
import { Button, ButtonA } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { SentCard } from '@/components/site/PageParts';
import { useFormCheck } from '@/lib/form';
import { PageHero } from '@/components/site/SiteBits';

function TicketStatus({ t }: { t: Ticket }) {
  const tone = t.status === 'resolved' ? 'green' : t.status === 'assigned' ? 'blue' : 'amber';
  const steps = [{ id: 'received', at: t.createdAt, text: 'Request received', by: '' }, ...t.updates.map((u) => ({ id: u.id, at: u.at, text: u.text, by: u.by ?? '' }))];
  return (
    <div className="card p-5 sm:p-8">
      <Badge tone={tone} dot>{t.status === 'open' ? 'Received' : t.status === 'assigned' ? `Assigned to ${t.technician}` : 'Resolved'}</Badge>
      <h2 className="title-3 mt-3 text-ink-950">{t.category}</h2>
      <p className="mt-1 text-[14px] text-ink-500">{t.number} · raised {formatDateTime(t.createdAt)}</p>
      <p className="mt-4 text-[16px] leading-relaxed text-ink-700">{t.description}</p>
      <ol className="mt-6 border-t border-ink-900/[0.07] pt-6">
        {steps.map((u, i) => (
          <li key={u.id} className="relative flex gap-4 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className="absolute bottom-0 left-[7px] top-5 w-px bg-ink-900/15" aria-hidden />}
            <span className={cn('mt-1 h-[15px] w-[15px] shrink-0 rounded-full ring-4', i === steps.length - 1 ? 'bg-flame-500 ring-flame-100' : 'bg-ink-300 ring-mist-100')} />
            <span><span className="block text-[16px] font-medium leading-snug text-ink-950">{u.text}</span><span className="mt-0.5 block text-[14px] text-ink-500">{formatDateTime(u.at)}{u.by ? ` · ${u.by}` : ''}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function SupportPage() {
  const [params] = useSearchParams();
  const areas = useDB((s) => s.areas);
  const tickets = useDB((s) => s.tickets);
  const phone = useDB((s) => s.settings.phone);
  const features = useFeatures();
  const askEmail = emailFirst(features);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<'raise' | 'track'>(params.get('ticket') ? 'track' : 'raise');
  const [f, setF] = useState({ name: '', phone: params.get('phone') ?? '', email: '', area: '', service: 'cctv' as ServiceId, category: SUPPORT_CATEGORIES[0], description: '', reference: '' });
  const [photo, setPhoto] = useState<string>('');
  const [created, setCreated] = useState<Ticket | null>(null);
  const [track, setTrack] = useState({ number: params.get('ticket') ?? '', phone: '' });
  const [found, setFound] = useState<Ticket | null | undefined>(undefined);

  const { errors, ok } = useFormCheck({
    description: f.description.trim().length < 8 && 'Describe the problem in a sentence or two.',
    name: !f.name.trim() && 'Please enter your name.',
    phone: !normalizePhone(f.phone) && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !f.area && 'Pick your area.',
    email: !!f.email.trim() && !isEmail(f.email) && 'Check the email address.',
  });
  const submit = () => {
    if (sending || !ok()) return;
    setSending(true);
    attempt(raiseTicket({ ...f, phone: normalizePhone(f.phone)!, photo: photo || undefined, reference: f.reference || undefined }), (t) => { setSending(false); setCreated(t); }, () => setSending(false));
  };

  const find = () => {
    const n = track.number.trim().toUpperCase();
    const p = normalizePhone(track.phone);
    if (!PREVIEW) {
      // The server needs the number the request was raised with, so nobody can look up other people's requests.
      if (!p) return toast({ tone: 'warning', title: 'Enter the mobile number you used for the request' });
      findTicket(n, p).then(setFound).catch(() => setFound(null));
      return;
    }
    setFound(tickets.find((t) => t.number.toUpperCase() === n && (!p || normalizePhone(t.customer.phone) === p)) ?? null);
  };

  return (
    <>
      <PageHero eyebrow="Service and support" title={<>Something <em className="accent">not working?</em></>} text={`Tell us what happened and add a photo. We assign a technician and ${howSent(features) ? `keep you posted ${howSent(features)}` : 'call you to fix a time'}.`}>
        <ButtonA href={telHref(phone)} variant="outline" size="lg" icon={<Phone className="h-[18px] w-[18px]" />}>Urgent? Call {phone}</ButtonA>
      </PageHero>
      <section className="container-x pb-14 sm:pb-24">
        <div className="max-w-3xl">
          <Segmented full ariaLabel="Raise or track a request" value={tab} onChange={setTab} options={[{ value: 'raise', label: 'New request' }, { value: 'track', label: 'Track a request' }]} />
          <div className="mt-4 sm:mt-6">
            {tab === 'raise' && (
              <div className="card p-5 sm:p-8">
                {created ? (
                  <SentCard title="Request received" text={<>Your request number is <span className="whitespace-nowrap font-semibold text-ink-950">{created.number}</span>. We’ll call you to arrange a visit, and you can follow progress here.</>}>
                    <Button size="lg" onClick={() => { setTab('track'); setTrack({ number: created.number, phone: created.customer.phone }); setFound(created); }}>Track it</Button>
                    <Button size="lg" variant="outline" onClick={() => { setCreated(null); setPhoto(''); setF({ ...f, description: '' }); }}>Raise another</Button>
                  </SentCard>
                ) : (
                  <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
                    <h2 className="title-3 text-ink-950">What’s the problem?</h2>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      <Field label="System" htmlFor="sp-svc">
                        <Select id="sp-svc" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security & automation' }]} />
                      </Field>
                      <Field label="Problem" htmlFor="sp-cat"><Select id="sp-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
                      <Field className="sm:col-span-2" label="What’s happening?" htmlFor="sp-desc" error={errors.description}>
                        <Textarea id="sp-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="For example: camera 3 at the gate shows no signal since yesterday evening" invalid={!!errors.description} />
                      </Field>
                      <div className="sm:col-span-2">
                        {photo ? (
                          <div className="relative overflow-hidden rounded-2xl ring-1 ring-ink-900/10">
                            <img src={photo} alt="The problem you photographed" className="max-h-72 w-full object-cover" />
                            <button type="button" onClick={() => setPhoto('')} className="absolute right-3 top-3 inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-medium text-red-700 shadow-soft"><Trash className="h-4 w-4" />Remove</button>
                          </div>
                        ) : (
                          <label className="flex min-h-[76px] cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-ink-900/25 bg-mist-50 px-4 py-3 transition focus-within:ring-2 focus-within:ring-flame-500 hover:border-flame-400">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink-900 shadow-soft"><Camera className="h-5 w-5" /></span>
                            <span className="text-[15px] leading-snug"><span className="block font-semibold text-ink-950">Add a photo</span><span className="text-ink-500">Of the screen, device or board. Optional.</span></span>
                            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setPhoto(await readImageFile(file)); } catch (err) { toast({ tone: 'error', title: 'Could not add the photo', description: (err as Error).message }); } }} />
                          </label>
                        )}
                      </div>
                    </div>
                    <h2 className="title-3 mt-9 border-t border-ink-900/[0.07] pt-7 text-ink-950">How do we reach you?</h2>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      <Field label="Your name" htmlFor="sp-name" error={errors.name}><Input id="sp-name" autoComplete="name" autoCapitalize="words" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
                      <Field label="Mobile number" htmlFor="sp-phone" error={errors.phone}><Input id="sp-phone" type="tel" autoComplete="tel" placeholder="98765 43210" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} invalid={!!errors.phone} /></Field>
                      {askEmail && <Field label="Email" htmlFor="sp-email" optional error={errors.email} hint="Updates on your request go here."><Input id="sp-email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} invalid={!!errors.email} /></Field>}
                      <Field label="Area" htmlFor="sp-area" error={errors.area}><AreaPicker id="sp-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
                      <Field className={askEmail ? 'sm:col-span-2' : undefined} label="Job or estimate number" htmlFor="sp-ref" optional><Input id="sp-ref" autoCapitalize="characters" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value.toUpperCase() })} placeholder="SS-2027-0012" /></Field>
                    </div>
                    <Button type="submit" className="mt-7 w-full sm:w-auto" size="xl" icon={<LifeBuoy className="h-5 w-5" />} loading={sending}>Send request</Button>
                  </form>
                )}
              </div>
            )}
            {tab === 'track' && (
              <div className="space-y-4 sm:space-y-6">
                <form noValidate className="card grid gap-5 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:gap-4 sm:p-8" onSubmit={(e) => { e.preventDefault(); find(); }}>
                  <Field label="Request number" htmlFor="tr-n"><Input id="tr-n" autoCapitalize="characters" value={track.number} onChange={(e) => setTrack({ ...track, number: e.target.value })} placeholder="SR-0001" /></Field>
                  <Field label="Mobile number" htmlFor="tr-p"><Input id="tr-p" type="tel" autoComplete="tel" placeholder="98765 43210" value={track.phone} onChange={(e) => setTrack({ ...track, phone: e.target.value })} /></Field>
                  <Button type="submit" size="lg" icon={<Search className="h-4 w-4" />}>Find</Button>
                </form>
                {found === null && <p role="status" className="rounded-[24px] bg-amber-50 p-5 text-[15px] leading-relaxed text-amber-950 ring-1 ring-amber-200">No request matches that number and phone. Check the request number{features.whatsapp ? ' in our WhatsApp message' : askEmail ? ' in our email' : ''}, or call us on {phone}.</p>}
                {found && <TicketStatus t={tickets.find((t) => t.id === found.id) ?? found} />}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
