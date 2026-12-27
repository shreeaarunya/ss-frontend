import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell, Boxes, CalendarCheck, ChartColumn, ClipboardCheck, ExternalLink, FileText, Gift, Image, Inbox, LayoutDashboard, LifeBuoy, LogOut, Menu, Plus,
  HeartHandshake, Megaphone, PanelsTopLeft, ReceiptIndianRupee, Search, Settings, ShieldCheck, SlidersHorizontal, Tag, Users, Wrench, X, type LucideIcon,
} from 'lucide-react';
import { useDB } from '@/store/db';
import { toast, useUI } from '@/store/ui';
import { LogoMark } from '@/components/brand/Brand';
import { cn, formatPhone, normalizePhone, timeAgo } from '@/lib/utils';
import { PREVIEW } from '@/lib/config';
import { adminToken } from '@/lib/api';
import { setUpDatabase, startAdmin, useSync } from '@/store/sync';
import { Button } from '@/components/ui/Button';

/** With the backend: whether the latest changes are saved. */
function SaveStatus() {
  const { status, error } = useSync();
  if (status === 'idle') return <span className="hidden items-center gap-1.5 text-xs font-medium text-mist-500 md:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Saved</span>;
  if (status === 'saving') return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-mist-500"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />Saving…</span>;
  return <span title={error} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200"><span className="h-1.5 w-1.5 rounded-full bg-red-500" />{adminToken.get() ? 'Not saved yet, retrying' : 'Signed out: changes not saved'}</span>;
}

/** With the backend: loading after sign-in, and the first-time set-up of an empty database. */
function LiveGate({ onSignedOut }: { onSignedOut: () => void }) {
  const { ready, empty } = useSync();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'' | 'empty' | 'samples'>('');
  const [round, setRound] = useState(0);
  const signedOut = useRef(onSignedOut);
  useEffect(() => { signedOut.current = onSignedOut; }, [onSignedOut]);

  useEffect(() => {
    let live = true;
    setError('');
    startAdmin().then((r) => { if (live && r === 'signed-out') signedOut.current(); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [round]);

  const setUp = (withSamples: boolean) => {
    setBusy(withSamples ? 'samples' : 'empty');
    setUpDatabase(withSamples).catch((e: Error) => { setBusy(''); setError(e.message); });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-mist-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-[1.75rem] bg-white p-8 text-center shadow-lift sm:p-10">
        <LogoMark className="mx-auto h-12" />
        {error ? (
          <>
            <p className="mt-6 text-lg font-semibold text-ink-950">Could not load the admin panel</p>
            <p className="mt-2 text-sm text-mist-600">{error}</p>
            <Button className="mt-6" onClick={() => setRound((n) => n + 1)}>Try again</Button>
          </>
        ) : ready && empty ? (
          <>
            <p className="mt-6 text-xl font-semibold text-ink-950">Welcome! Let’s set up the database</p>
            <p className="mt-2 text-sm text-mist-600">This happens once. The website content, prices and settings are saved first; you can change all of them later.</p>
            <div className="mt-6 grid gap-3">
              <Button size="lg" loading={busy === 'empty'} disabled={!!busy} onClick={() => setUp(false)}>Start fresh, for real customers</Button>
              <Button size="lg" variant="outline" loading={busy === 'samples'} disabled={!!busy} onClick={() => setUp(true)}>Start with practice records</Button>
            </div>
            <p className="mt-4 text-xs text-mist-500">Practice records are made-up enquiries, quotations and jobs to try things on.</p>
          </>
        ) : (
          <p className="mt-6 animate-pulse text-mist-500" role="status">Loading your data…</p>
        )}
      </div>
    </div>
  );
}

interface NavItem { to: string; label: string; icon: LucideIcon; badge?: number; end?: boolean }

function useNav(): { group: string; items: NavItem[] }[] {
  const leads = useDB((s) => s.leads);
  const tickets = useDB((s) => s.tickets);
  const notices = useDB((s) => s.notices);
  const newLeads = leads.filter((l) => l.status === 'new').length;
  const openTickets = tickets.filter((t) => t.status === 'open').length;
  const unread = notices.filter((n) => n.audience === 'owner' && !n.read).length;
  return [
    { group: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }, { to: '/admin/alerts', label: 'Alerts', icon: Bell, badge: unread }, { to: '/admin/reports', label: 'Reports', icon: ChartColumn }] },
    { group: 'Website', items: [{ to: '/admin/website', label: 'Pages and content', icon: PanelsTopLeft }, { to: '/admin/promotions', label: 'Promotions', icon: Megaphone }, { to: '/admin/media', label: 'Photo library', icon: Image }] },
    { group: 'Sales', items: [{ to: '/admin/enquiries', label: 'Enquiries', icon: Inbox, badge: newLeads }, { to: '/admin/quotes', label: 'Quotations', icon: FileText }, { to: '/admin/visits', label: 'Site visits', icon: CalendarCheck }, { to: '/admin/customers', label: 'Customers', icon: Users }, { to: '/admin/referrals', label: 'Referrals', icon: HeartHandshake }] },
    { group: 'Operations', items: [{ to: '/admin/jobs', label: 'Jobs', icon: Wrench }, { to: '/admin/amc', label: 'AMC', icon: ShieldCheck }, { to: '/admin/support', label: 'Service requests', icon: LifeBuoy, badge: openTickets }, { to: '/admin/invoices', label: 'Invoices', icon: ReceiptIndianRupee }, { to: '/admin/test-reports', label: 'Test reports', icon: ClipboardCheck }, { to: '/admin/stock', label: 'Stock', icon: Boxes }] },
    { group: 'Setup', items: [{ to: '/admin/prices', label: 'Price list', icon: Tag }, { to: '/admin/estimator', label: 'Estimator', icon: SlidersHorizontal }, { to: '/admin/packages', label: 'Packages and codes', icon: Gift }, { to: '/admin/settings', label: 'Settings', icon: Settings }] },
  ];
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const groups = useNav();
  const signOut = useUI((s) => s.signOut);
  return (
    <div className="flex h-full flex-col bg-ink-950 text-ink-100">
      <Link to="/admin" onClick={onNavigate} className="flex items-center gap-2.5 px-5 py-3.5">
        <LogoMark light className="h-9" />
        <span className="leading-none">
          <span className="block font-brand text-xl font-bold tracking-[0.05em] text-white">SUTAR SOLUTIONS</span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-300">Admin</span>
        </span>
      </Link>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4 pt-1 [scrollbar-color:rgba(255,255,255,0.15)_transparent] [scrollbar-width:thin]" aria-label="Admin">
        {groups.map((g) => (
          <div key={g.group}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-400">{g.group}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    end={it.end}
                    onClick={onNavigate}
                    className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-medium transition', isActive ? 'bg-white/10 text-white' : 'text-ink-200 hover:bg-white/5 hover:text-white')}
                  >
                    {({ isActive }) => (
                      <>
                        <it.icon className={cn('h-[18px] w-[18px]', isActive ? 'text-spark' : 'text-ink-300')} />
                        <span className="flex-1">{it.label}</span>
                        {!!it.badge && <span className="rounded-full bg-flame-500 px-1.5 py-px text-[11px] font-bold text-white">{it.badge}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex gap-1 border-t border-white/10 p-2">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 py-2 text-[13px] text-ink-200 hover:bg-white/5 hover:text-white"><ExternalLink className="h-4 w-4" />View website</a>
        <button type="button" onClick={signOut} className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 py-2 text-[13px] text-ink-200 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const leads = useDB((s) => s.leads);
  const quotes = useDB((s) => s.quotes);
  const tickets = useDB((s) => s.tickets);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const digits = normalizePhone(t) ?? t.replace(/\D/g, '');
    const hit = (...xs: (string | undefined)[]) => xs.some((x) => x && x.toLowerCase().includes(t)) || (digits.length >= 4 && xs.some((x) => x && x.replace(/\D/g, '').includes(digits)));
    return [
      ...leads.filter((l) => hit(l.name, l.phone, l.ref, l.area, l.company)).slice(0, 6).map((l) => ({ id: l.id, to: `/admin/enquiries/${l.id}`, title: `${l.name}${l.company ? ` (${l.company})` : ''}`, sub: `${l.ref} · enquiry · ${l.area}` })),
      ...quotes.filter((x) => hit(x.number, x.customer.name, x.customer.phone)).slice(0, 4).map((x) => ({ id: x.id, to: `/admin/quotes/${x.id}`, title: x.customer.name || 'Quotation', sub: `${x.number} · quotation` })),
      ...tickets.filter((x) => hit(x.number, x.customer.name, x.customer.phone)).slice(0, 3).map((x) => ({ id: x.id, to: '/admin/support', title: x.customer.name, sub: `${x.number} · service request` })),
    ];
  }, [q, leads, quotes, tickets]);
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-400" />
      <input
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search name, phone or reference"
        className="h-10 w-full rounded-xl border border-mist-200 bg-mist-50 pl-9 pr-14 text-sm placeholder:text-mist-400 focus:border-flame-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-flame-500/15"
        aria-label="Search the admin panel"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-mist-200 bg-white px-1.5 text-[11px] text-mist-400 sm:block">Ctrl K</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-mist-200 bg-white shadow-lift">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-mist-500">No matches.</p>
          ) : (
            results.map((r) => (
              <button key={r.id} type="button" onMouseDown={() => { nav(r.to); setQ(''); }} className="block w-full px-4 py-2.5 text-left hover:bg-mist-50">
                <span className="block text-sm font-semibold text-ink-900">{r.title}</span>
                <span className="block text-xs text-mist-500">{r.sub}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function BellMenu() {
  const notices = useDB((s) => s.notices);
  const markRead = useDB((s) => s.markNoticesRead);
  const [open, setOpen] = useState(false);
  const owner = notices.filter((n) => n.audience === 'owner');
  const unread = owner.filter((n) => !n.read).length;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-800 hover:bg-mist-100" aria-label={`Alerts, ${unread} unread`}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-flame-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full z-40 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-mist-100 px-4 py-3">
              <p className="font-semibold">Alerts to you</p>
              {unread > 0 && <button type="button" onClick={markRead} className="text-sm font-semibold text-flame-600 hover:underline">Mark all read</button>}
            </div>
            <ul className="max-h-96 divide-y divide-mist-100 overflow-y-auto">
              {owner.slice(0, 8).map((n) => (
                <li key={n.id}>
                  <Link to={n.link ?? '/admin/alerts'} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-mist-50">
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-flame-500')} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink-900">{n.title}</span>
                      <span className="block truncate text-xs text-mist-500">{n.channel === 'whatsapp' ? 'WhatsApp' : n.channel === 'email' ? 'Email' : 'Phone alert'} · {timeAgo(n.at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/admin/alerts" onClick={() => setOpen(false)} className="block border-t border-mist-100 px-4 py-3 text-center text-sm font-semibold text-ink-900 hover:bg-mist-50">See all alerts</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AdminLayout() {
  const signedIn = useUI((s) => s.adminSignedIn);
  const owner = useDB((s) => s.settings.ownerName);
  const createQuote = useDB((s) => s.createQuote);
  const loc = useLocation();
  const nav = useNavigate();
  const [mobile, setMobile] = useState(false);

  // Block bodies on purpose: an effect may only return a cleanup function, and
  // window.scrollTo returns a Promise in current browsers.
  useEffect(() => {
    setMobile(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const signOut = useUI((s) => s.signOut);
  const ready = useSync((s) => s.ready && !s.empty);

  // Live alert when a new enquiry arrives (from the website in another tab, or from the server).
  // Not while the admin data is first loading.
  useEffect(
    () =>
      useDB.subscribe((s, prev) => {
        if (!PREVIEW && !useSync.getState().ready) return;
        if (s.leads.length > prev.leads.length) {
          const l = s.leads[0];
          toast({ tone: l.urgent ? 'warning' : 'info', title: l.urgent ? `Urgent: ${l.name}` : `New enquiry from ${l.name}`, description: `${l.ref} · ${l.area} · ${formatPhone(l.phone)}`, action: { label: 'Open enquiry', href: `/admin/enquiries/${l.id}` } });
        }
      }),
    [],
  );

  if (!signedIn || (!PREVIEW && !adminToken.get())) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  if (!PREVIEW && !ready) return <LiveGate onSignedOut={signOut} />;

  return (
    <div className="min-h-screen bg-mist-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><Sidebar /></aside>
      <AnimatePresence>
        {mobile && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-ink-950/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.div className="absolute inset-y-0 left-0 w-72" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
              <Sidebar onNavigate={() => setMobile(false)} />
              <button type="button" onClick={() => setMobile(false)} className="absolute right-3 top-5 rounded-lg p-1.5 text-ink-200 hover:bg-white/10" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-mist-200 bg-white/90 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setMobile(true)} className="grid h-10 w-10 place-items-center rounded-xl hover:bg-mist-100 lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              {!PREVIEW && <SaveStatus />}
              {PREVIEW && <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 md:inline">Demo data</span>}
              <button
                type="button"
                onClick={() => { const q = createQuote(); nav(`/admin/quotes/${q.id}`); }}
                className="hidden h-10 items-center gap-2 rounded-xl bg-ink-900 px-3.5 text-sm font-semibold text-white hover:bg-ink-800 sm:inline-flex"
              >
                <Plus className="h-4 w-4" />Quotation
              </button>
              <BellMenu />
              <span className="grid h-9 w-9 place-items-center rounded-full bg-flame-500 text-sm font-bold text-white" title={owner}>{owner.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
