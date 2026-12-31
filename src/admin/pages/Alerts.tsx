import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BellRing, CheckCheck, ChevronDown, Info, Mail, Settings2, Smartphone, Sunrise, TriangleAlert } from 'lucide-react';
import type { Channel, Notice } from '@/types';
import { useDB } from '@/store/db';
import { emailFirst, howSent, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { PREVIEW } from '@/lib/config';
import { cn, dayKey, formatClock, formatDateTime, formatPhone, timeAgo } from '@/lib/utils';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Badge, EmptyState, type BadgeTone } from '@/components/ui/Feedback';
import { Chip, Tabs } from '@/components/ui/Controls';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { PageHeader, StatCard } from '../ui';
import { openInWhatsApp } from '../send';

type Audience = Notice['audience'];

const CHANNEL: Record<Channel, { label: string; icon: ReactNode; tile: string }> = {
  whatsapp: { label: 'WhatsApp', icon: <WhatsAppIcon className="h-[18px] w-[18px]" />, tile: 'bg-emerald-50 text-[#15803d]' },
  email: { label: 'Email', icon: <Mail className="h-[18px] w-[18px]" />, tile: 'bg-sky-50 text-sky-700' },
  push: { label: 'App alert', icon: <Smartphone className="h-[18px] w-[18px]" />, tile: 'bg-flame-50 text-flame-700' },
};

const AUDIENCE: Record<Audience, string> = { owner: 'You', customer: 'Customers', technician: 'Technicians' };

const STATUS: Record<Notice['status'], { label: string; tone: BadgeTone }> = {
  sending: { label: 'Sending', tone: 'amber' },
  sent: { label: 'Sent', tone: 'ink' },
  delivered: { label: 'Delivered', tone: 'green' },
  read: { label: 'Read', tone: 'blue' },
  failed: { label: 'Not delivered', tone: 'red' },
  off: { label: 'Not sent', tone: 'amber' },
  manual: { label: 'Sent by you', tone: 'neutral' },
};

const notOut = (n: Notice) => n.status === 'failed' || n.status === 'off';

/** Links inside message text become clickable; nothing else is interpreted. */
function MessageText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/\S+)/g).map((p, i) =>
        /^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="break-all text-sky-700 underline decoration-sky-300 underline-offset-2">{p}</a> : <span key={i}>{p}</span>,
      )}
    </>
  );
}

/** Something that happened: a new enquiry, an accepted quotation, a reply. */
function EventRow({ n }: { n: Notice }) {
  const markRead = useDB((s) => s.markNoticeRead);
  const body = (
    <>
      <span className={cn('mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full', n.read ? 'bg-mist-100 text-ink-500' : 'bg-flame-100 text-flame-800')}><BellRing className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={cn('text-[15px] leading-snug text-ink-950', n.read ? 'font-medium' : 'font-semibold')}>{n.title}</span>
          <span className="shrink-0 pt-0.5 text-[13px] text-ink-500" title={formatDateTime(n.at)}>{timeAgo(n.at)}</span>
        </span>
        <span className="mt-0.5 block whitespace-pre-line text-[14px] leading-snug text-ink-500">{n.body}</span>
      </span>
    </>
  );
  const className = cn('flex w-full gap-3 px-4 py-3.5 text-left transition sm:px-5', !n.read && 'bg-flame-50/50', n.link && 'hover:bg-mist-50');
  return n.link ? <Link to={n.link} onClick={() => markRead(n.id)} className={className}>{body}</Link> : <div className={className}>{body}</div>;
}

function MessageRow({ n }: { n: Notice }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[n.status];
  return (
    <li>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full gap-3 px-4 py-3.5 text-left transition hover:bg-mist-50 sm:px-5">
        <span className={cn('mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full', CHANNEL[n.channel].tile)}>{CHANNEL[n.channel].icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug text-ink-950">{n.title}</span>
          <span className="mt-0.5 block truncate text-[13px] text-ink-500">{n.channel === 'whatsapp' ? formatPhone(n.to) : n.to} · <span title={formatDateTime(n.at)}>{timeAgo(n.at)}</span></span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <Badge dot tone={status.tone}>{status.label}</Badge>
            {notOut(n) && n.error && <span className="text-[13px] leading-snug text-ink-600">{n.error}</span>}
          </span>
        </span>
        <ChevronDown className={cn('mt-2.5 h-4 w-4 shrink-0 text-ink-400 transition', open && 'rotate-180')} />
      </button>
      {notOut(n) && n.channel === 'whatsapp' && n.audience !== 'owner' && (
        <div className="px-4 pb-4 pl-[68px] sm:px-5 sm:pl-[72px]">
          <Button size="md" variant="whatsapp" icon={<WhatsAppIcon className="h-4 w-4" />} onClick={() => openInWhatsApp(n)}>Send from my WhatsApp</Button>
        </div>
      )}
      {open && (
        <div className="px-4 pb-5 sm:pl-[72px] sm:pr-5">
          <p className={cn('max-w-[600px] whitespace-pre-wrap rounded-2xl p-4 text-[14px] leading-relaxed text-ink-900', n.channel === 'whatsapp' ? 'bg-[#e7f3e4]' : 'bg-mist-100')}><MessageText text={n.body} /></p>
          {n.link && <ButtonLink to={n.link} variant="ghost" size="sm" className="mt-2" iconRight={<ArrowUpRight className="h-3.5 w-3.5" />}>Open it</ButtonLink>}
        </div>
      )}
    </li>
  );
}

export default function Alerts() {
  useTitle('Alerts');
  const notices = useDB((s) => s.notices);
  const settings = useDB((s) => s.settings);
  const markRead = useDB((s) => s.markNoticesRead);
  const sendSummary = useDB((s) => s.sendDailySummary);
  const features = useFeatures();
  const [tab, setTab] = useState<'events' | 'messages'>('events');
  const [channel, setChannel] = useState<'all' | 'whatsapp' | 'email' | 'stuck'>('all');
  const [audience, setAudience] = useState<'all' | Audience>('all');
  const [limit, setLimit] = useState(30);

  const events = useMemo(() => notices.filter((n) => n.channel === 'push'), [notices]);
  const messages = useMemo(() => notices.filter((n) => n.channel !== 'push'), [notices]);
  const shown = useMemo(
    () => messages.filter((n) => (channel === 'all' || (channel === 'stuck' ? notOut(n) : n.channel === channel)) && (audience === 'all' || n.audience === audience)),
    [messages, channel, audience],
  );
  const today = dayKey();
  const sentToday = messages.filter((n) => dayKey(n.at) === today && !notOut(n));
  const unread = events.filter((n) => !n.read).length;
  const stuck = messages.filter(notOut).length;
  const rows = tab === 'events' ? events : shown;
  const missing = [!features.whatsapp && 'WhatsApp', !features.email && 'email'].filter(Boolean).join(' and ');

  return (
    <>
      <PageHeader
        title="Alerts"
        description="What happened, and every message sent to you and your customers."
        actions={
          <>
            <Button variant="outline" icon={<Sunrise className="h-4 w-4" />} onClick={() => { sendSummary(); toast({ title: 'Your plan for the day is on its way', description: 'It is under Messages.' }); }}>Send my day plan</Button>
            <ButtonLink to="/admin/settings#connections" variant="outline" icon={<Settings2 className="h-4 w-4" />}>Set up</ButtonLink>
          </>
        }
      />

      {emailFirst(features) && (
        <div className="mb-5 flex gap-3 rounded-2xl bg-sky-50 p-4 text-[14px] leading-relaxed text-sky-950 ring-1 ring-sky-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            WhatsApp is not connected yet, so everything goes out by email.{stuck > 0 && ' Messages to people without an email address are under Messages: send those from your own WhatsApp.'}{' '}
            <Link to="/admin/settings#connections" className="font-semibold underline underline-offset-2">Connect WhatsApp</Link>
          </p>
        </div>
      )}
      {!PREVIEW && missing && !emailFirst(features) && (
        <div className="mb-5 flex gap-3 rounded-2xl bg-amber-50 p-4 text-[14px] leading-relaxed text-amber-900 ring-1 ring-amber-200">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {missing} {features.whatsapp || features.email ? 'is' : 'are'} not connected yet, so those messages wait here. You can send customer messages from your own WhatsApp.{' '}
            <Link to="/admin/settings#connections" className="font-semibold underline underline-offset-2">Connect now</Link>
          </p>
        </div>
      )}
      {PREVIEW && <p className="mb-5 rounded-2xl bg-sky-50 p-4 text-[14px] leading-relaxed text-sky-900 ring-1 ring-sky-200">This is the preview: nothing is really sent. Each message is exactly what the live website sends.</p>}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="New for you" value={unread} sub="Not opened yet" />
        <StatCard label="Sent today" value={sentToday.length} sub={`${sentToday.filter((n) => n.audience !== 'owner').length} to customers and team`} />
        <StatCard label="Did not go out" value={stuck} sub={stuck ? 'See the list below' : 'Everything went out'} />
        <StatCard label="Day plan" value={formatClock(settings.dailySummaryTime)} sub={howSent(features) ? `Every morning ${howSent(features)}` : 'Every morning'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={(v) => { setTab(v); setLimit(30); }} items={[{ value: 'events', label: 'What happened', count: unread || undefined }, { value: 'messages', label: 'Messages', count: stuck || undefined }]} />
        {tab === 'events' && unread > 0 && <Button variant="ghost" size="sm" icon={<CheckCheck className="h-4 w-4" />} onClick={markRead}>Mark all read</Button>}
      </div>

      {tab === 'messages' && (
        <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip active={channel === 'all' && audience === 'all'} onClick={() => { setChannel('all'); setAudience('all'); }}>All</Chip>
          {stuck > 0 && <Chip active={channel === 'stuck'} onClick={() => setChannel(channel === 'stuck' ? 'all' : 'stuck')}>Did not go out</Chip>}
          {(['whatsapp', 'email'] as const).map((c) => <Chip key={c} active={channel === c} onClick={() => setChannel(channel === c ? 'all' : c)}>{CHANNEL[c].label}</Chip>)}
          <span className="my-1.5 w-px shrink-0 bg-ink-900/10" aria-hidden />
          {(Object.keys(AUDIENCE) as Audience[]).map((a) => <Chip key={a} active={audience === a} onClick={() => setAudience(audience === a ? 'all' : a)}>{AUDIENCE[a]}</Chip>)}
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState className="mt-4 bg-white" icon={<BellRing className="h-5 w-5" />} title={tab === 'events' ? 'Nothing yet' : 'No messages here'} text={tab === 'events' ? 'New enquiries, accepted quotations and service requests appear here.' : 'Messages to you and your customers appear here with their delivery status.'} />
      ) : (
        <ul className="mt-4 divide-y divide-ink-900/[0.06] overflow-hidden rounded-2xl border border-ink-900/[0.1] bg-white">
          {rows.slice(0, limit).map((n) => (tab === 'events' ? <li key={n.id}><EventRow n={n} /></li> : <MessageRow key={n.id} n={n} />))}
        </ul>
      )}
      {rows.length > limit && (
        <div className="mt-5 text-center"><Button variant="outline" onClick={() => setLimit(limit + 30)}>Show more</Button></div>
      )}
    </>
  );
}
