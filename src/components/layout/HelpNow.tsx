import { useState } from 'react';
import { Check, Phone, TriangleExclamationPoint } from 'lucide-react';
import { Modal } from '@/components/ui/Overlay';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Chip } from '@/components/ui/Controls';
import { AreaPicker } from '@/components/ui/AreaPicker';
import { Button, ButtonA } from '@/components/ui/Button';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { useFormCheck } from '@/lib/form';
import { URGENT_ISSUES } from '@/data/content';
import { useDB } from '@/store/db';
import { useFeatures } from '@/store/features';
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
  const { whatsapp, email } = useFeatures();
  const [issue, setIssue] = useState(URGENT_ISSUES[0]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Lead | null>(null);
  const first = settings.ownerName.split(' ')[0];
  // Without WhatsApp or email connected nobody is alerted, so ask the visitor to call as well.
  const alerts = whatsapp || email;

  const close = () => {
    setOpen(false);
    setTimeout(() => setDone(null), 300);
  };

  const { errors, ok } = useFormCheck({
    name: !name.trim() && 'Please enter your name.',
    phone: !normalizePhone(phone) && 'Enter a 10-digit mobile number, like 98765 43210.',
    area: !area && 'Pick your area so we know how far to travel.',
  });
  const send = () => {
    if (sending || !ok()) return;
    const service = /CCTV|Camera/i.test(issue) ? 'cctv' : /Alarm|access/i.test(issue) ? 'security' : 'electrical';
    setSending(true);
    attempt(
      submitEnquiry({ kind: 'urgent', service, area, source: getSource(), contact: { name, phone: normalizePhone(phone)!, message: `${issue}${details ? `: ${details}` : ''}` } }),
      (lead) => {
        setSending(false);
        setDone(lead);
        setName(''); setPhone(''); setDetails('');
      },
      () => setSending(false),
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={done ? 'Request sent' : 'Need help now?'}
      description={done ? undefined : `The fastest way is to call. Or tell us here and ${first} calls you back.`}
      footer={
        done ? (
          <Button variant="outline" size="lg" onClick={close}>Close</Button>
        ) : (
          <>
            <ButtonA href={telHref(settings.phone)} variant="outline" size="lg" icon={<Phone className="h-4 w-4" />}>Call {settings.phone}</ButtonA>
            <Button size="lg" variant="accent" onClick={send} loading={sending}>Send urgent request</Button>
          </>
        )
      }
    >
      {done ? (
        <div className="space-y-5 py-2 text-center" role="status">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-600 text-white ring-8 ring-emerald-50">
            <Check className="h-8 w-8" strokeWidth={2.75} />
          </div>
          <div>
            <p className="title-3 text-ink-950">{alerts ? `${first} has your request` : 'We have your request'}</p>
            <p className="mx-auto mt-2 max-w-sm text-[16px] leading-relaxed text-ink-600">
              Reference {done.ref}. {alerts ? `Expect a call on ${done.phone} shortly.` : `If it is dangerous or cannot wait, please also call ${settings.phone}.`}
            </p>
          </div>
          <ButtonA full variant="whatsapp" size="lg" href={waLink(settings.whatsapp, `Hi, this is ${done.name}. Urgent request ${done.ref}: ${done.message ?? ''}`)} icon={<WhatsAppIcon className="h-5 w-5" />}>
            Message us on WhatsApp too
          </ButtonA>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="mb-2.5 text-[15px] font-medium text-ink-900 sm:text-sm">What’s happening?</p>
            <div className="flex flex-wrap gap-2">
              {URGENT_ISSUES.map((i) => (
                <Chip key={i} active={issue === i} onClick={() => setIssue(i)}>{i}</Chip>
              ))}
            </div>
          </div>
          {issue === 'Sparking or burning smell' && (
            <div className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-[15px] leading-snug text-amber-950 ring-1 ring-amber-200">
              <TriangleExclamationPoint className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <p>If it is safe, switch off the main supply and stay away from the spot until we arrive.</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" htmlFor="hn-name" error={errors.name}>
              <Input id="hn-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoCapitalize="words" invalid={!!errors.name} />
            </Field>
            <Field label="Mobile number" htmlFor="hn-phone" error={errors.phone}>
              <Input id="hn-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="98765 43210" invalid={!!errors.phone} />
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
