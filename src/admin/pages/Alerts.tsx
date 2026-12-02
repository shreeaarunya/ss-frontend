import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BellRing, CheckCheck, Info, Mail, Send, Smartphone, Sunrise } from 'lucide-react';
import type { Channel, Notice } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { PREVIEW } from '@/lib/config';
import { cn, dayKey, formatClock, formatDateTime, formatPhone, formatTime, timeAgo } from '@/lib/utils';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Chip } from '@/components/ui/Controls';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { PageHeader, StatCard } from '../ui';

type Audience = Notice['audience'];

const CHANNEL: Record<Channel, { label: string; icon: ReactNode; tile: string }> = {
  whatsapp: { label: 'WhatsApp', icon: <WhatsAppIcon className="h-4 w-4" />, tile: 'bg-emerald-50 text-[#15803d]' },
  email: { label: 'Email', icon: <Mail className="h-4 w-4" />, tile: 'bg-sky-50 text-sky-700' },
  push: { label: 'App alert', icon: <Smartphone className="h-4 w-4" />, tile: 'bg-flame-50 text-flame-600' },
};

const AUDIENCE: Record<Audience, string> = { owner: 'To you', customer: 'To customer', technician: 'To technician' };

/** Links inside message text become clickable; nothing else is interpreted. */
function MessageText({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <span key={i} className="break-all text-sky-700 underline decoration-sky-300 underline-offset-2">{p}</span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

const recipient = (n: Notice) => (n.channel === 'whatsapp' ? formatPhone(n.to) : n.to);

function NoticeBody({ n }: { n: Notice }) {
  if (n.channel === 'whatsapp') {
    return (
      <div className="rounded-xl bg-[#efeae2] p-3">
        <div className="relative max-w-[560px] rounded-lg rounded-tl-none bg-white px-3 py-2 text-[13.5px] leading-relaxed text-ink-900 shadow-sm">
          <p className="whitespace-pre-wrap"><MessageText text={n.body} /></p>
          <p className="mt-1 text-right text-[11px] text-mist-400">{formatTime(n.at)} ✓✓</p>
        </div>
      </div>
    );
  }
  if (n.channel === 'email') {
    return (
      <div className="overflow-hidden rounded-xl border border-mist-200">
        <div className="space-y-0.5 border-b border-mist-100 bg-mist-50 px-4 py-2.5 text-xs text-mist-600">
          <p><span className="inline-block w-14 text-mist-400">To</span>{n.to}</p>
          <p><span className="inline-block w-14 text-mist-400">Subject</span><span className="font-semibold text-ink-900">{n.title}</span></p>
        </div>
        <p className="whitespace-pre-wrap px-4 py-3 text-[13.5px] leading-relaxed text-ink-800"><MessageText text={n.body} /></p>
      </div>
    );
  }
  return (
    <div className="flex max-w-[420px] items-start gap-3 rounded-2xl border border-mist-200 bg-white/80 p-3 shadow-soft backdrop-blur">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink-950 text-spark"><BellRing className="h-4 w-4" /></span>
      <span className="min-w-0 text-sm">
        <span className="block font-semibold text-ink-950">{n.title}</span>
        <span className="block text-mist-600">{n.body}</span>
      </span>
    </div>
  );
}

export default function Alerts() {
  useTitle('Alerts');
  const notices = useDB((s) => s.notices);
  const settings = useDB((s) => s.settings);
  const markRead = useDB((s) => s.markNoticesRead);
  const sendSummary = useDB((s) => s.sendDailySummary);
  const sendTest = useDB((s) => s.sendTestAlert);
  const [channel, setChannel] = useState<'all' | Channel>('all');
  const [audience, setAudience] = useState<'all' | Audience>('all');
  const [limit, setLimit] = useState(40);

  const today = dayKey();
  const rows = useMemo(() => notices.filter((n) => (channel === 'all' || n.channel === channel) && (audience === 'all' || n.audience === audience)), [notices, channel, audience]);
  const unread = notices.filter((n) => !n.read).length;
  const sentToday = notices.filter((n) => dayKey(n.at) === today);

  return (
    <>
      <PageHeader
        title="Alerts"
        description="Every WhatsApp message, email and app alert the system sends, to you and to customers."
        actions={
          <>
            <Button variant="outline" icon={<Send className="h-4 w-4" />} onClick={() => { sendTest(); toast({ title: 'Test alert logged', description: 'It is at the top of the list.' }); }}>Send test alert</Button>
            <Button variant="outline" icon={<Sunrise className="h-4 w-4" />} onClick={() => { sendSummary(); toast({ title: 'Daily summary logged', description: `Live, it goes out every day at ${formatClock(settings.dailySummaryTime)}.` }); }}>Send summary now</Button>
            <Button variant="dark" icon={<CheckCheck className="h-4 w-4" />} disabled={!unread} onClick={markRead}>Mark all read</Button>
          </>
        }
      />

      <div className="mb-6 flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3.5 text-sm text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {PREVIEW ? (
            <>
              <span className="font-semibold">Preview mode: nothing leaves this browser.</span> Each message below is exactly what would be sent. Once the backend is connected, every new enquiry reaches you on WhatsApp at{' '}
            </>
          ) : (
            <>Every new enquiry reaches you on WhatsApp at </>
          )}
          <span className="font-semibold">{formatPhone(settings.ownerWhatsapp)}</span> and by email at <span className="font-semibold">{settings.alertEmail}</span>{PREVIEW ? ' within seconds, and customers get their confirmation straight away.' : '.'}{' '}
          <Link to="/admin/settings" className="font-semibold underline underline-offset-2">Change where alerts go</Link>
        </p>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Sent today" value={sentToday.length} sub={`${sentToday.filter((n) => n.audience === 'owner').length} to you, ${sentToday.filter((n) => n.audience !== 'owner').length} to customers and team`} />
        <StatCard label="Unread" value={unread} sub="Alerts to you that you haven’t opened" />
        <StatCard label="WhatsApp messages" value={notices.filter((n) => n.channel === 'whatsapp').length} sub="All time, in this preview" />
        <StatCard label="Daily summary" value={formatClock(settings.dailySummaryTime)} sub="Sent to you on WhatsApp every morning" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <Chip active={channel === 'all'} onClick={() => setChannel('all')}>All channels</Chip>
          {(Object.keys(CHANNEL) as Channel[]).map((c) => <Chip key={c} active={channel === c} onClick={() => setChannel(c)}>{CHANNEL[c].label}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={audience === 'all'} onClick={() => setAudience('all')}>Everyone</Chip>
          {(Object.keys(AUDIENCE) as Audience[]).map((a) => <Chip key={a} active={audience === a} onClick={() => setAudience(a)}>{AUDIENCE[a]}</Chip>)}
        </div>
      </div>

      <ol className="mt-5 space-y-3">
        {rows.slice(0, limit).map((n) => (
          <li key={n.id} className={cn('rounded-2xl border bg-white p-4 sm:p-5', !n.read ? 'border-flame-200 shadow-soft' : 'border-mist-200')}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', CHANNEL[n.channel].tile)}>{CHANNEL[n.channel].icon}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-950">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-flame-500" aria-label="Unread" />}
                  {n.channel === 'email' ? 'Email' : n.title}
                  <Badge tone={n.audience === 'owner' ? 'ink' : n.audience === 'customer' ? 'blue' : 'violet'}>{AUDIENCE[n.audience]}</Badge>
                  {n.status === 'failed' && <Badge tone="red" dot>Failed</Badge>}
                </p>
                <p className="text-xs text-mist-500">{CHANNEL[n.channel].label} · {recipient(n)} · <span title={formatDateTime(n.at)}>{timeAgo(n.at)}</span></p>
              </div>
              {n.link && (
                <ButtonLink to={n.link} variant="ghost" size="sm" iconRight={<ArrowUpRight className="h-3.5 w-3.5" />}>Open</ButtonLink>
              )}
            </div>
            <NoticeBody n={n} />
          </li>
        ))}
      </ol>
      {rows.length === 0 && <div className="mt-5 rounded-2xl border border-dashed border-mist-300 px-6 py-12 text-center text-sm text-mist-500">No alerts match these filters.</div>}
      {rows.length > limit && (
        <div className="mt-5 text-center"><Button variant="outline" onClick={() => setLimit(limit + 40)}>Show {Math.min(40, rows.length - limit)} more</Button></div>
      )}
    </>
  );
}
