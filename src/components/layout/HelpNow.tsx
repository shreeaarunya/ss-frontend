import { useState } from 'react';
import { CircleCheck, Phone, TriangleExclamationPoint } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Controls';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Button, ButtonA } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { URGENT_ISSUES } from '@/data/content';
import { useDB } from '@/store/db';
import { useUI } from '@/store/ui';
import { getSource } from '@/lib/source';
import { attempt, submitEnquiry } from '@/lib/actions';
import { normalizePhone, telHref, waLink } from '@/lib/utils';
import type { Lead } from '@/types';

/** "Need help now": an urgent request that reaches Sankesh at once, marked URGENT. */
export function HelpNowDialog() {
  const open = useUI((s) => s.helpOpen);
  const setOpen = useUI((s) => s.setHelpOpen);
  const settings = useDB((s) => s.settings);
  const areas = useDB((s) => s.areas);
  const [issue, setIssue] = useState(URGENT_ISSUES[0]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Lead | null>(null);

  const close = () => {
    setOpen(false);
    setTimeout(() => setDone(null), 300);
  };

  const send = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Please enter your name.';
    if (!normalizePhone(phone)) e.phone = 'Enter a 10-digit mobile number.';
    if (!area) e.area = 'Pick your area so we know how far to travel.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const service = /CCTV|Camera/i.test(issue) ? 'cctv' : /Alarm|access/i.test(issue) ? 'security' : 'electrical';
    attempt(submitEnquiry({ kind: 'urgent', service, area, source: getSource(), contact: { name, phone: normalizePhone(phone)!, message: `${issue}${details ? `: ${details}` : ''}` } }), (lead) => {
      setDone(lead);
      setName(''); setPhone(''); setDetails('');
    });
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={done ? 'Request sent' : 'Need help now?'}
      description={done ? undefined : `${settings.ownerName} gets your request on WhatsApp immediately, marked urgent.`}
      footer={
        done ? (
          <Button variant="dark" onClick={close}>Close</Button>
        ) : (
          <>
            <ButtonA href={telHref(settings.phone)} variant="outline" icon={<Phone className="h-4 w-4" />}>Call {settings.phone}</ButtonA>
            <Button onClick={send}>Send urgent request</Button>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CircleCheck className="h-7 w-7" />
          </div>
          <div>
            <p className="text-lg font-semibold">We’ve alerted {settings.ownerName}</p>
            <p className="mt-1 text-sm text-mist-600">Reference {done.ref}. Expect a call on {done.phone} shortly. A confirmation is on its way to your WhatsApp.</p>
          </div>
          <ButtonA variant="whatsapp" href={waLink(settings.whatsapp, `Hi, this is ${done.name}. Urgent request ${done.ref}: ${done.message ?? ''}`)} icon={<WhatsAppIcon className="h-4 w-4" />}>
            Also message on WhatsApp
          </ButtonA>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium">What’s happening?</p>
            <div className="flex flex-wrap gap-2">
              {URGENT_ISSUES.map((i) => (
                <Chip key={i} active={issue === i} onClick={() => setIssue(i)}>{i}</Chip>
              ))}
            </div>
          </div>
          {issue === 'Sparking or burning smell' && (
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <TriangleExclamationPoint className="mt-0.5 h-4 w-4 shrink-0" />
              <p>If it is safe to do so, switch off the main supply and keep away from the spot until we arrive.</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="hn-name" error={errors.name}>
              <Input id="hn-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" invalid={!!errors.name} />
            </Field>
            <Field label="Mobile number" htmlFor="hn-phone" error={errors.phone}>
              <Input id="hn-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="98765 43210" invalid={!!errors.phone} />
            </Field>
          </div>
          <Field label="Area" htmlFor="hn-area" error={errors.area}>
            <AreaPicker id="hn-area" areas={areas} value={area} onChange={setArea} invalid={!!errors.area} />
          </Field>
          <Field label="Anything else we should know?" htmlFor="hn-details" optional>
            <Textarea id="hn-details" rows={2} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="For example: the main switch trips when the pump starts" />
          </Field>
        </div>
      )}
    </Modal>
  );
}
