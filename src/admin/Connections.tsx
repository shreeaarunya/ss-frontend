// Admin → Settings → Email and WhatsApp. The keys live on the server; everything else that is needed
// to go live (connecting the number, getting the messages approved, tests) happens here.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Copy, ImageUp, LoaderCircle, Mail, RefreshCw, Send, TriangleAlert } from 'lucide-react';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures, type Features } from '@/store/features';
import { toast } from '@/store/ui';
import { api } from '@/lib/api';
import { PREVIEW } from '@/lib/config';
import { cn, copyText, formatPhone } from '@/lib/utils';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeTone } from '@/components/ui/Feedback';
import { Input } from '@/components/ui/Field';
import { Section } from './ui';

type TemplateState = 'approved' | 'waiting' | 'rejected' | 'paused' | 'missing';

interface Status {
  features: Features;
  email: { missing: string[]; from?: string; problem?: string; note?: string };
  whatsapp: { missing: string[]; number?: { display: string; name: string; registered: boolean; test: boolean }; templates: { name: string; use: string; state: TemplateState; reason?: string }[]; problem?: string };
  reports: { missing: string[]; url: string; token: string; working: boolean };
  uploads: { missing: string[] };
}

const TEMPLATE: Record<TemplateState, { label: string; tone: BadgeTone }> = {
  approved: { label: 'Approved', tone: 'green' },
  waiting: { label: 'Meta is checking', tone: 'amber' },
  rejected: { label: 'Rejected', tone: 'red' },
  paused: { label: 'Paused by Meta', tone: 'red' },
  missing: { label: 'Not sent yet', tone: 'neutral' },
};

/** Where each key is found, in the order they are needed. */
const KEY_HELP: Record<string, string> = {
  BREVO_API_KEY: 'Brevo → Settings → SMTP & API → API keys',
  EMAIL_FROM: 'the address you confirmed in Brevo → Senders',
  WHATSAPP_TOKEN: 'Meta Business settings → System users → Generate token, expiry “Never”',
  WHATSAPP_PHONE_NUMBER_ID: 'WhatsApp Manager → Phone numbers → your number → Phone number ID',
  WHATSAPP_ACCOUNT_ID: 'Meta app → WhatsApp → API Setup → Messaging account ID (older name: WhatsApp Business Account ID)',
  WHATSAPP_APP_SECRET: 'Meta app → App settings → Basic → App secret',
  CLOUDINARY_CLOUD_NAME: 'Cloudinary → Dashboard',
  CLOUDINARY_API_KEY: 'Cloudinary → Settings → API keys',
  CLOUDINARY_API_SECRET: 'Cloudinary → Settings → API keys',
};

function Copyable({ value, label }: { value: string; label: string }) {
  return (
    <button
      type="button"
      onClick={async () => toast({ title: (await copyText(value)) ? `${label} copied` : 'Copy failed' })}
      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl bg-mist-100 px-3.5 py-2 text-left transition hover:bg-mist-200"
      aria-label={`Copy ${label}`}
    >
      <span className="min-w-0">
        <span className="block text-[12px] font-medium text-ink-500">{label}</span>
        <span className="block break-all font-mono text-[13px] text-ink-950">{value}</span>
      </span>
      <Copy className="h-4 w-4 shrink-0 text-ink-500" />
    </button>
  );
}

function MissingKeys({ keys }: { keys: string[] }) {
  return (
    <div className="space-y-2">
      <p className="text-[14px] leading-relaxed text-ink-600">On Railway, open the backend, then Variables, press New Variable and add:</p>
      {keys.map((k) => <Copyable key={k} value={k} label={KEY_HELP[k] ?? 'Name'} />)}
      <p className="text-[13px] leading-relaxed text-ink-500">Then press Deploy on Railway. The server is back in about a minute: press “Check again” here.</p>
    </div>
  );
}

const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="flex gap-2.5 rounded-xl bg-red-50 p-3.5 text-[14px] leading-relaxed text-red-800 [overflow-wrap:anywhere]"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />{children}</p>
);

function Step({ n, done, title, note, children }: { n: number; done: boolean; title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_1fr] gap-x-3">
      <span className={cn('mt-px grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold', done ? 'bg-emerald-600 text-white' : 'bg-ink-900/[0.07] text-ink-700')}>{done ? <Check className="h-4 w-4" strokeWidth={3} aria-label="Done" /> : n}</span>
      <div className="min-w-0 pt-0.5">
        <p className="text-[15px] font-semibold text-ink-950">{title}</p>
        {note && <p className="mt-0.5 text-[14px] leading-relaxed text-ink-500">{note}</p>}
        {children && <div className="mt-3 space-y-3">{children}</div>}
      </div>
    </li>
  );
}

function Panel({ icon, title, badge, className, children }: { icon: ReactNode; title: string; badge: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-2xl p-5 ring-1 ring-ink-900/[0.09]', className)}>
      <div className="mb-5 flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mist-100 text-ink-900">{icon}</span>
        <p className="flex-1 text-[17px] font-semibold tracking-[-0.02em] text-ink-950">{title}</p>
        {badge}
      </div>
      {children}
    </div>
  );
}

export function Connections() {
  const settings = useDB((s) => s.settings);
  const [st, setSt] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [pin, setPin] = useState('');
  const [problems, setProblems] = useState<string[]>([]);

  const apply = (r: Status) => {
    setSt(r);
    setError('');
    useFeatures.setState(r.features);
  };
  const load = useCallback(async () => {
    setBusy('load');
    await api<Status>('/admin/connections', { admin: true }).then(apply).catch((e: Error) => setError(e.message));
    setBusy('');
  }, []);
  useEffect(() => {
    if (!PREVIEW) void load();
  }, [load]);

  /** Runs one set-up action and shows its answer. */
  const run = async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    await action().catch((e: Error) => toast({ tone: 'error', title: 'That did not work', description: e.message }));
    setBusy('');
  };
  const test = (channel: 'whatsapp' | 'email') =>
    run(`test-${channel}`, async () => {
      const r = await api<{ to: string }>('/admin/connections/test', { body: { channel }, admin: true });
      toast({ title: 'Test sent', description: `Check ${channel === 'whatsapp' ? `WhatsApp on ${formatPhone(r.to)}` : r.to}.` });
    });
  const connectNumber = () =>
    run('number', async () => {
      if (!/^\d{6}$/.test(pin)) return void toast({ tone: 'warning', title: 'Choose a PIN of 6 digits' });
      apply(await api<Status>('/admin/connections/number', { body: { pin }, admin: true }));
      setPin('');
      toast({ title: 'The number is connected' });
    });
  const sendTemplates = () =>
    run('templates', async () => {
      const r = await api<{ sent: number; problems: string[]; connections: Status }>('/admin/connections/templates', { body: {}, admin: true });
      apply(r.connections);
      setProblems(r.problems);
      toast({ tone: r.problems.length ? 'warning' : 'success', title: `${r.sent} sent to Meta`, description: r.problems.length ? 'Some need a look, see the list.' : 'Meta usually answers within a few minutes, at the latest in 24 hours.' });
    });

  if (PREVIEW) {
    return (
      <Section id="connections" title="Email and WhatsApp" description="Set up on the live website. In this preview nothing is sent to anyone." className="xl:col-span-2">
        <p className="text-[15px] leading-relaxed text-ink-600">On the live website this section shows what is connected, connects the WhatsApp number, sends the messages to Meta for approval and sends a real test.</p>
      </Section>
    );
  }

  const wa = st?.whatsapp;
  const keysIn = !!wa && !wa.missing.length;
  const approved = wa?.templates.filter((t) => t.state === 'approved').length ?? 0;
  const unsent = wa?.templates.filter((t) => t.state === 'missing').length ?? 0;
  const total = wa?.templates.length ?? 0;
  const waWorks = !!wa?.number?.registered && approved > 0 && !wa.problem;
  const emailWorks = !!st && !st.email.missing.length && !st.email.problem;

  return (
    <Section
      id="connections"
      title="Email and WhatsApp"
      description="What your website can send, and what is still missing."
      className="xl:col-span-2"
      actions={<Button size="sm" variant="outline" icon={<RefreshCw className={cn('h-3.5 w-3.5', busy === 'load' && 'animate-spin')} />} disabled={!!busy} onClick={() => void load()}>Check again</Button>}
    >
      {error && <Problem>{error}</Problem>}
      {!st && !error && <p className="flex items-center gap-2 py-6 text-ink-500"><LoaderCircle className="h-4 w-4 animate-spin" />Asking Brevo and Meta…</p>}
      {st && wa && (
        <div className="grid items-start gap-4 lg:grid-cols-[0.85fr_1.15fr]">
          {/* On phones the photo uploads come last, after WhatsApp. */}
          <div className="contents lg:block lg:space-y-4">
            <Panel icon={<Mail className="h-[18px] w-[18px]" />} title="Email" badge={<Badge dot tone={emailWorks ? 'green' : st.email.problem ? 'red' : 'neutral'}>{emailWorks ? 'Working' : st.email.problem ? 'Needs a look' : 'Not connected'}</Badge>}>
              <div className="space-y-4">
                {st.email.missing.length > 0 && <MissingKeys keys={st.email.missing} />}
                {st.email.problem && <Problem>{st.email.problem}</Problem>}
                {st.email.from && !st.email.problem && <p className="text-[15px] leading-relaxed text-ink-700">Emails are sent for <span className="font-semibold text-ink-950">{st.email.from}</span>, and replies come to {settings.email}.</p>}
                {st.email.note && <p className="rounded-xl bg-mist-100 p-3.5 text-[14px] leading-relaxed text-ink-600">{st.email.note}</p>}
                {!st.email.missing.length && <Button variant="outline" icon={<Send className="h-4 w-4" />} loading={busy === 'test-email'} disabled={!!busy} onClick={() => void test('email')}>Email me a test</Button>}
              </div>
            </Panel>
            {st.uploads.missing.length > 0 && (
              <Panel className="order-last" icon={<ImageUp className="h-[18px] w-[18px]" />} title="Photo uploads" badge={<Badge dot tone="neutral">Not connected</Badge>}>
                <MissingKeys keys={st.uploads.missing} />
              </Panel>
            )}
          </div>

          <Panel icon={<WhatsAppIcon className="h-[19px] w-[19px] text-[#15803d]" />} title="WhatsApp" badge={<Badge dot tone={st.features.whatsapp ? 'green' : wa.problem ? 'red' : keysIn ? 'amber' : 'neutral'}>{st.features.whatsapp ? 'Working' : wa.problem ? 'Needs a look' : keysIn ? 'Almost there' : 'Not connected'}</Badge>}>
            {emailFirst(st.features) && <p className="mb-6 rounded-xl bg-sky-50 p-3.5 text-[14px] leading-relaxed text-sky-950 ring-1 ring-sky-200">Until this is finished, everything WhatsApp would send goes out by email. It switches over by itself.</p>}
            <ol className="space-y-6">
              <Step n={1} done={keysIn && !wa.problem} title="Keys on the server" note={keysIn ? undefined : 'Three values from Meta.'}>
                {!keysIn && <MissingKeys keys={wa.missing} />}
                {wa.problem && <Problem>{wa.problem}</Problem>}
              </Step>

              <Step n={2} done={!!wa.number?.registered && !wa.number.test} title="Connect the sending number" note={wa.number ? `${wa.number.display}${wa.number.name ? `, shown to people as “${wa.number.name}”` : ''}` : 'Your number appears here once the keys are in.'}>
                {wa.number?.test && <p className="rounded-xl bg-amber-50 p-3.5 text-[14px] leading-relaxed text-amber-950 ring-1 ring-amber-200 [overflow-wrap:anywhere]">This is Meta’s test number. It only reaches people on its own list, so customers keep getting emails. Add your own number in WhatsApp Manager and put its ID in WHATSAPP_PHONE_NUMBER_ID.</p>}
                {wa.number && !wa.number.registered && (
                  <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void connectNumber(); }}>
                    <div className="flex flex-wrap gap-2">
                      <Input aria-label="PIN of 6 digits" placeholder="6-digit PIN" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} className="max-w-[160px] tracking-[0.2em] placeholder:tracking-normal" />
                      <Button type="submit" size="lg" loading={busy === 'number'} disabled={!!busy}>Connect</Button>
                    </div>
                    <p className="text-[13px] leading-relaxed text-ink-500">Make up any 6 digits and write them down: Meta asks for the same PIN if the number is ever connected again.</p>
                  </form>
                )}
              </Step>

              <Step n={3} done={total > 0 && approved === total} title="Get the messages approved" note={`Meta checks the wording of each message once.${keysIn && !wa.problem ? ` ${approved} of ${total} approved.` : ''}`}>
                {keysIn && !wa.problem && unsent > 0 && <Button size="lg" loading={busy === 'templates'} disabled={!!busy} onClick={() => void sendTemplates()}>Send {unsent === total ? `all ${total}` : unsent} for approval</Button>}
                {problems.map((p) => <Problem key={p}>{p}</Problem>)}
                {keysIn && !wa.problem && (
                  <details className="group rounded-xl ring-1 ring-ink-900/[0.09]">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-3.5 text-[14px] font-medium text-ink-800 [&::-webkit-details-marker]:hidden">See the {total} messages<ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
                    <ul className="divide-y divide-ink-900/[0.06] border-t border-ink-900/[0.06]">
                      {wa.templates.map((t) => (
                        <li key={t.name} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-[14px]">
                          <span className="min-w-0 flex-1 basis-48 leading-snug text-ink-800">{t.use}{t.reason && <span className="block text-[13px] text-red-700">Reason: {t.reason}</span>}</span>
                          <Badge dot tone={TEMPLATE[t.state].tone}>{TEMPLATE[t.state].label}</Badge>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </Step>

              <Step n={4} done={waWorks && st.features.whatsapp} title="Try it" note={`Sends a real WhatsApp to ${formatPhone(settings.ownerWhatsapp)}.`}>
                {keysIn && <Button variant="outline" icon={<Send className="h-4 w-4" />} loading={busy === 'test-whatsapp'} disabled={!!busy || !waWorks} onClick={() => void test('whatsapp')}>WhatsApp me a test</Button>}
              </Step>

              <Step n={5} done={st.reports.working} title="Delivery ticks and replies (optional)" note="Shows under Alerts when a message was delivered and read, and tells you when a customer answers.">
                {!st.reports.working && (
                  <>
                    {st.reports.missing.length > 0 && <MissingKeys keys={st.reports.missing} />}
                    <p className="text-[14px] leading-relaxed text-ink-600">First publish your Meta app (Publish → Go live), or Meta leaves some reports out. Then open WhatsApp → Configuration, press Edit next to Webhook and paste these two. Last, subscribe to <span className="font-semibold text-ink-950">messages</span>.</p>
                    <Copyable label="Callback URL" value={st.reports.url} />
                    <Copyable label="Verify token" value={st.reports.token} />
                  </>
                )}
              </Step>
            </ol>
          </Panel>
        </div>
      )}
    </Section>
  );
}
