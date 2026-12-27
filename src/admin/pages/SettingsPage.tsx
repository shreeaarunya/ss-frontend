import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Plus, RotateCcw, Save, Send, Trash, X } from 'lucide-react';
import type { Settings, TeamMember } from '@/types';
import { useDB } from '@/store/db';
import { toast, useUI } from '@/store/ui';
import { PREVIEW } from '@/lib/config';
import { useTitle } from '@/lib/hooks';
import { normalizePhone, uid } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/Field';
import { NumberInput, PageHeader, Section } from '../ui';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function SettingsPage() {
  useTitle('Settings');
  const saved = useDB((s) => s.settings);
  const update = useDB((s) => s.updateSettings);
  const sendTest = useDB((s) => s.sendTestAlert);
  const resetDemo = useDB((s) => s.resetDemo);
  const signOut = useUI((s) => s.signOut);
  const navigate = useNavigate();
  const [f, setF] = useState<Settings>(() => structuredClone(saved));
  const [slot, setSlot] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF((x) => ({ ...x, [k]: v }));
  const text = (k: keyof Settings) => ({ value: String(f[k] ?? ''), onChange: (e: { target: { value: string } }) => set(k, e.target.value as never) });
  const setMember = (id: string, patch: Partial<TeamMember>) => set('team', f.team.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  const save = () => {
    if (!normalizePhone(f.ownerWhatsapp)) return toast({ tone: 'warning', title: 'Check the alert WhatsApp number', description: 'Use a 10-digit Indian mobile number, with or without 91.' });
    if (!/^\S+@\S+\.\S+$/.test(f.alertEmail)) return toast({ tone: 'warning', title: 'Check the alert email address' });
    if (!f.slots.length) return toast({ tone: 'warning', title: 'Keep at least one visit slot' });
    update({ ...f, quoteTerms: f.quoteTerms.map((t) => t.trim()).filter(Boolean), team: f.team.filter((m) => m.name.trim()) });
    toast({ title: 'Settings saved', description: 'Quotations, alerts and the website use them now.' });
  };

  return (
    <>
      <PageHeader title="Settings" description="Your business details, where alerts go, quotation defaults, team and visit times." />

      <div className="grid gap-6 pb-24 xl:grid-cols-2">
        <Section title="Business profile" description="Shown on the website, quotations, invoices and WhatsApp messages.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" htmlFor="st-bn"><Input id="st-bn" {...text('businessName')} /></Field>
            <Field label="Owner" htmlFor="st-on"><Input id="st-on" {...text('ownerName')} /></Field>
            <Field label="Tagline" htmlFor="st-tl" className="sm:col-span-2"><Input id="st-tl" {...text('tagline')} /></Field>
            <Field label="Phone" htmlFor="st-ph"><Input id="st-ph" {...text('phone')} /></Field>
            <Field label="WhatsApp for customers" htmlFor="st-wa" hint="Used by the chat buttons on the website."><Input id="st-wa" {...text('whatsapp')} /></Field>
            <Field label="Email" htmlFor="st-em"><Input id="st-em" type="email" {...text('email')} /></Field>
            <Field label="Instagram" htmlFor="st-ig"><Input id="st-ig" {...text('instagram')} /></Field>
            <Field label="Address" htmlFor="st-ad" className="sm:col-span-2"><Textarea id="st-ad" rows={2} {...text('address')} /></Field>
            <Field label="Working hours" htmlFor="st-hr"><Input id="st-hr" {...text('hours')} /></Field>
            <Field label="Website address" htmlFor="st-url" optional hint="Used in links inside messages. Leave empty to use the current address."><Input id="st-url" placeholder="https://sutarsolutions.in" {...text('siteUrl')} /></Field>
          </div>
        </Section>

        <Section
          title="Alerts to you"
          description="Every enquiry, urgent request, accepted quotation and payment claim is sent here at once."
          actions={<Button size="sm" variant="ghost" icon={<Send className="h-3.5 w-3.5" />} onClick={() => { sendTest(); toast({ title: 'Test alert logged', description: 'See it under Alerts.' }); }}>Send test</Button>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp number for alerts" htmlFor="st-ow" hint="With 91 in front, for example 917030866653."><Input id="st-ow" inputMode="tel" {...text('ownerWhatsapp')} /></Field>
            <Field label="Email for alerts" htmlFor="st-ae"><Input id="st-ae" type="email" {...text('alertEmail')} /></Field>
            <Field label="Daily summary time" htmlFor="st-ds" hint="A morning WhatsApp with the day’s visits, jobs and follow-ups."><Input id="st-ds" type="time" {...text('dailySummaryTime')} /></Field>
          </div>
        </Section>

        <Section title="Quotations and payments" description="Defaults for new quotations and invoices. Payment details appear on PDFs with a UPI QR code.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quotation valid for" htmlFor="st-qv"><NumberInput id="st-qv" suffix="days" value={f.quoteValidDays} onChange={(v) => set('quoteValidDays', Math.max(1, Math.round(v)))} /></Field>
            <Field label="Advance to confirm a job" htmlFor="st-ap"><NumberInput id="st-ap" suffix="%" value={f.advancePercent} onChange={(v) => set('advancePercent', Math.min(100, Math.max(0, Math.round(v))))} /></Field>
            <Field label="GSTIN" htmlFor="st-gst" optional><Input id="st-gst" className="uppercase" placeholder="30ABCDE1234F1Z5" {...text('gstin')} /></Field>
            <Field label="UPI ID" htmlFor="st-upi" optional hint="Adds a scan-to-pay QR to quotations and invoices."><Input id="st-upi" placeholder="sutarsolutions@okaxis" {...text('upiId')} /></Field>
            <Field label="Bank name" htmlFor="st-bk" optional><Input id="st-bk" {...text('bankName')} /></Field>
            <Field label="Account number" htmlFor="st-ac" optional><Input id="st-ac" {...text('bankAccount')} /></Field>
            <Field label="IFSC" htmlFor="st-ifsc" optional><Input id="st-ifsc" className="uppercase" {...text('bankIfsc')} /></Field>
            <Field label="Terms printed on quotations" htmlFor="st-terms" hint="One per line" className="sm:col-span-2">
              <Textarea id="st-terms" rows={6} value={f.quoteTerms.join('\n')} onChange={(e) => set('quoteTerms', e.target.value.split('\n'))} />
            </Field>
          </div>
        </Section>

        <Section title="Reviews" description="After a job is completed, the customer’s thank-you message includes this link.">
          <Field label="Google review link" htmlFor="st-gr" optional hint="In Google Business Profile, choose Ask for reviews and copy the link."><Input id="st-gr" placeholder="https://g.page/r/…/review" {...text('googleReviewUrl')} /></Field>
        </Section>

        <Section
          title="Team"
          description="Technicians can be assigned jobs and visits, and get their job card on WhatsApp."
          actions={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set('team', [...f.team, { id: uid('tm_'), name: '', phone: '', role: 'Technician' }])}>Add person</Button>}
        >
          <div className="space-y-3">
            {f.team.map((m, i) => (
              <div key={m.id} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-mist-200 p-3 sm:grid-cols-[1.3fr_1fr_0.8fr_auto] sm:items-center">
                <Input aria-label="Name" placeholder="Name" value={m.name} onChange={(e) => setMember(m.id, { name: e.target.value })} />
                <Input aria-label="Phone" placeholder="Mobile number" inputMode="tel" value={m.phone} onChange={(e) => setMember(m.id, { phone: e.target.value })} className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" />
                <Input aria-label="Role" placeholder="Role" value={m.role} onChange={(e) => setMember(m.id, { role: e.target.value })} className="col-span-2 row-start-3 sm:col-span-1 sm:row-start-auto" disabled={i === 0} />
                {i === 0 ? (
                  <span className="col-start-2 row-start-1 px-2 text-xs font-semibold text-mist-400 sm:col-start-auto sm:row-start-auto">Owner</span>
                ) : (
                  <button type="button" onClick={() => set('team', f.team.filter((x) => x.id !== m.id))} className="col-start-2 row-start-1 grid h-10 w-10 place-items-center rounded-lg text-mist-400 hover:bg-red-50 hover:text-red-600 sm:col-start-auto sm:row-start-auto" aria-label={`Remove ${m.name || 'person'}`}><Trash className="h-4 w-4" /></button>
                )}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Site visit times" description="Customers pick one of these slots when they book a visit. Each slot takes as many bookings as you have technicians.">
          <div className="flex flex-wrap gap-2">
            {f.slots.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-full border border-mist-200 bg-mist-50 py-1 pl-3 pr-1.5 text-sm font-medium">
                {s}
                <button type="button" onClick={() => set('slots', f.slots.filter((x) => x !== s))} className="grid h-6 w-6 place-items-center rounded-full text-mist-400 hover:bg-white hover:text-red-600" aria-label={`Remove ${s}`}><X className="h-3.5 w-3.5" /></button>
              </span>
            ))}
          </div>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const v = slot.trim();
              if (v && !f.slots.includes(v)) set('slots', [...f.slots, v]);
              setSlot('');
            }}
          >
            <Input aria-label="New slot" placeholder="e.g. 11:00 AM" value={slot} onChange={(e) => setSlot(e.target.value)} className="max-w-[180px]" />
            <Button type="submit" variant="outline" icon={<Plus className="h-4 w-4" />}>Add</Button>
          </form>
          <p className="mb-2 mt-6 text-sm font-medium text-ink-900">Closed on</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DAYS.map((d, i) => (
              <Checkbox key={d} id={`st-day-${i}`} label={d} checked={f.closedDays.includes(i)} onChange={(v) => set('closedDays', v ? [...f.closedDays, i].sort() : f.closedDays.filter((x) => x !== i))} />
            ))}
          </div>
        </Section>

        <Section title={PREVIEW ? 'Preview data' : 'Account'} description={PREVIEW ? 'Everything here is sample data stored in this browser, so you can try every feature safely.' : 'Your data is saved on the server and is the same on every device you sign in on.'} className="xl:col-span-2">
          <div className="flex flex-wrap gap-3">
            {PREVIEW && <Button variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setConfirmReset(true)}>Reset sample data</Button>}
            <Button variant="ghost" icon={<LogOut className="h-4 w-4" />} onClick={() => { signOut(); navigate('/admin/login'); }}>Sign out</Button>
          </div>
        </Section>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-mist-200 bg-white/95 backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-sm font-medium text-ink-900">You have unsaved changes</p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setF(structuredClone(saved))}>Discard</Button>
              <Button icon={<Save className="h-4 w-4" />} onClick={save}>Save settings</Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset the sample data?"
        description="Enquiries, quotations, jobs, prices and settings go back to how the preview started. Anything you added is removed."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => { resetDemo(); setConfirmReset(false); setF(structuredClone(useDB.getState().settings)); toast({ title: 'Sample data restored' }); }}>Reset</Button>
          </>
        }
      >
        <p className="text-sm text-mist-600">This only affects this browser. Nothing is sent anywhere.</p>
      </Modal>
    </>
  );
}
