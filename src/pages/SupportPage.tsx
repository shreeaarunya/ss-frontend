import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleCheck, ImagePlus, LifeBuoy, Search, Trash } from 'lucide-react';
import type { ServiceId, Ticket } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { PREVIEW } from '@/lib/config';
import { attempt, findTicket, raiseTicket } from '@/lib/actions';
import { formatDateTime, normalizePhone, readImageFile } from '@/lib/utils';
import { SUPPORT_CATEGORIES } from '@/data/content';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Tabs } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { PageHero } from '@/components/site/SiteBits';

function TicketStatus({ t }: { t: Ticket }) {
  const tone = t.status === 'resolved' ? 'green' : t.status === 'assigned' ? 'blue' : 'amber';
  return (
    <div className="rounded-3xl border border-mist-200 bg-white p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-mist-500">{t.number} · raised {formatDateTime(t.createdAt)}</p>
          <h3 className="mt-1 text-xl font-semibold text-ink-950">{t.category}</h3>
        </div>
        <Badge tone={tone} dot>{t.status === 'open' ? 'Received' : t.status === 'assigned' ? `Assigned to ${t.technician}` : 'Resolved'}</Badge>
      </div>
      <p className="mt-3 text-mist-700">{t.description}</p>
      <ol className="mt-6 space-y-4 border-l-2 border-mist-200 pl-5">
        <li><p className="text-sm font-semibold">Request received</p><p className="text-xs text-mist-500">{formatDateTime(t.createdAt)}</p></li>
        {t.updates.map((u) => (
          <li key={u.id}><p className="text-sm font-semibold">{u.text}</p><p className="text-xs text-mist-500">{formatDateTime(u.at)}{u.by ? ` · ${u.by}` : ''}</p></li>
        ))}
      </ol>
    </div>
  );
}

export default function SupportPage() {
  useTitle('Service request');
  const [params] = useSearchParams();
  const areas = useDB((s) => s.areas);
  const tickets = useDB((s) => s.tickets);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<'raise' | 'track'>(params.get('ticket') ? 'track' : 'raise');
  const [f, setF] = useState({ name: '', phone: params.get('phone') ?? '', area: '', service: 'cctv' as ServiceId, category: SUPPORT_CATEGORIES[0], description: '', reference: '' });
  const [photo, setPhoto] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<Ticket | null>(null);
  const [track, setTrack] = useState({ number: params.get('ticket') ?? '', phone: '' });
  const [found, setFound] = useState<Ticket | null | undefined>(undefined);

  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'Please enter your name.';
    if (!normalizePhone(f.phone)) e.phone = 'Enter a 10-digit mobile number.';
    if (!f.area) e.area = 'Pick your area.';
    if (f.description.trim().length < 8) e.description = 'Describe the problem in a sentence or two.';
    setErrors(e);
    if (Object.keys(e).length) return;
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
      <PageHero eyebrow="Service and support" title="Something not working?" text="Raise a request with a photo of the problem. We assign a technician and keep you updated on WhatsApp." />
      <section className="container-x max-w-4xl py-12">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'raise', label: 'Raise a request' }, { value: 'track', label: 'Track a request' }]} />
        <div className="mt-6">
          {tab === 'raise' && (created ? (
            <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
              <CircleCheck className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-4 text-2xl font-semibold text-emerald-950">Request {created.number} received</h2>
              <p className="mx-auto mt-2 max-w-md text-emerald-900">We’ll call you to arrange a visit. Keep the number {created.number} to track progress here.</p>
              <div className="mt-6 flex justify-center gap-3">
                <Button variant="dark" onClick={() => { setTab('track'); setTrack({ number: created.number, phone: created.customer.phone }); setFound(created); }}>Track it</Button>
                <Button variant="ghost" onClick={() => { setCreated(null); setPhoto(''); setF({ ...f, description: '' }); }}>Raise another</Button>
              </div>
            </div>
          ) : (
            <div className="rounded-[1.75rem] border border-mist-200 bg-white p-6 shadow-soft sm:p-8">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Your name" htmlFor="sp-name" error={errors.name}><Input id="sp-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} invalid={!!errors.name} /></Field>
                <Field label="Mobile number" htmlFor="sp-phone" error={errors.phone}><Input id="sp-phone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} invalid={!!errors.phone} /></Field>
                <Field label="Area" htmlFor="sp-area" error={errors.area}><AreaPicker id="sp-area" areas={areas} value={f.area} onChange={(v) => setF({ ...f, area: v })} invalid={!!errors.area} /></Field>
                <Field label="System" htmlFor="sp-svc">
                  <Select id="sp-svc" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })} options={[{ value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security & automation' }]} />
                </Field>
                <Field label="Problem" htmlFor="sp-cat"><Select id="sp-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={SUPPORT_CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
                <Field label="Job or estimate reference" htmlFor="sp-ref" optional><Input id="sp-ref" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value.toUpperCase() })} placeholder="e.g. SS-2026-0012" /></Field>
                <Field className="sm:col-span-2" label="What’s happening?" htmlFor="sp-desc" error={errors.description}>
                  <Textarea id="sp-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="For example: camera 3 at the gate shows no signal since yesterday evening" invalid={!!errors.description} />
                </Field>
                <div className="sm:col-span-2">
                  <p className="mb-2 text-sm font-medium">Photo of the problem <span className="font-normal text-mist-500">(optional)</span></p>
                  {photo ? (
                    <div className="relative inline-block">
                      <img src={photo} alt="Uploaded problem" className="h-40 rounded-2xl border border-mist-200 object-cover" />
                      <button type="button" onClick={() => setPhoto('')} className="absolute right-2 top-2 rounded-lg bg-white/90 p-1.5 text-red-600 shadow" aria-label="Remove photo"><Trash className="h-4 w-4" /></button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-mist-300 px-6 py-8 text-center text-sm text-mist-500 transition hover:border-flame-300 hover:bg-flame-50/40">
                      <ImagePlus className="h-7 w-7" />
                      <span><span className="font-semibold text-ink-900">Add a photo</span> of the screen, device or board</span>
                      <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setPhoto(await readImageFile(file)); } catch (err) { toast({ tone: 'error', title: 'Could not add the photo', description: (err as Error).message }); } }} />
                    </label>
                  )}
                </div>
              </div>
              <Button className="mt-6" size="lg" icon={<LifeBuoy className="h-4 w-4" />} loading={sending} onClick={submit}>Raise request</Button>
            </div>
          ))}
          {tab === 'track' && (
            <div className="space-y-6">
              <div className="rounded-[1.75rem] border border-mist-200 bg-white p-6 shadow-soft sm:p-8">
                <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <Field label="Request number" htmlFor="tr-n"><Input id="tr-n" value={track.number} onChange={(e) => setTrack({ ...track, number: e.target.value })} placeholder="SR-0001" /></Field>
                  <Field label="Mobile number" htmlFor="tr-p" optional><Input id="tr-p" inputMode="tel" value={track.phone} onChange={(e) => setTrack({ ...track, phone: e.target.value })} /></Field>
                  <Button icon={<Search className="h-4 w-4" />} onClick={find}>Find</Button>
                </div>
              </div>
              {found === null && <p className="text-center text-mist-600">No request matches that number and phone. Check the number in your WhatsApp confirmation.</p>}
              {found && <TicketStatus t={tickets.find((t) => t.id === found.id) ?? found} />}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
