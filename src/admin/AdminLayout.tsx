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
import { PageProgress } from '@/components/ui/PageProgress';

/** With the backend: whether the latest changes are saved. */
function SaveStatus() {
  const { status } = useSync();
  if (status === 'error') return null;
  return (
    <span className="hidden items-center gap-1.5 text-[13px] font-medium text-ink-500 md:inline-flex" role="status">
      <span className={cn('h-1.5 w-1.5 rounded-full', status === 'idle' ? 'bg-emerald-500' : 'animate-pulse bg-amber-500')} />{status === 'idle' ? 'Saved' : 'Saving…'}
    </span>
  );
}

/** Changes that did not reach the server are worth a whole line, on a phone too. */
function SaveProblem() {
  const { status, error } = useSync();
  if (status !== 'error') return null;
  return (
    <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-center text-[13px] font-medium text-red-800">
      {adminToken.get() ? <>Not saved yet, trying again. {error}</> : <>You are signed out, so the last changes are not saved. <Link to="/admin/login" className="font-semibold underline underline-offset-2">Sign in</Link></>}
    </p>
  );
}

/** With the backend: loading after sign-in, and the first-time set-up of an empty database. */
function LiveGate({ onSignedOut }: { onSignedOut: () => void }) {
  const { ready, empty } = useSync();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const signedOut = useRef(onSignedOut);
  useEffect(() => { signedOut.current = onSignedOut; }, [onSignedOut]);

  useEffect(() => {
    let live = true;
    setError('');
    startAdmin().then((r) => { if (live && r === 'signed-out') signedOut.current(); }).catch((e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [round]);

  const setUp = () => {
    setBusy(true);
    setUpDatabase().catch((e: Error) => { setBusy(false); setError(e.message); });
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-mist-50 px-5 py-12">
      <div className="card w-full max-w-lg p-7 text-center sm:p-10">
        <LogoMark className="mx-auto h-12" />
        {error ? (
          <>
            <p className="mt-6 text-xl font-semibold tracking-[-0.02em] text-ink-950">Could not load the admin panel</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{error}</p>
            <Button size="lg" className="mt-6" onClick={() => setRound((n) => n + 1)}>Try again</Button>
          </>
        ) : ready && empty ? (
          <>
            <p className="mt-6 text-2xl font-semibold tracking-[-0.03em] text-ink-950">Welcome!</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-500">One tap saves the website texts, prices and settings. It starts without any made-up customers, jobs or reviews, and you can change everything later.</p>
            <Button size="lg" full className="mt-7" loading={busy} onClick={setUp}>Set up the website</Button>
          </>
        ) : (
          <p className="mt-6 animate-pulse text-ink-500" role="status">Loading your data…</p>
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
  const unread = notices.filter((n) => !n.read).length;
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
    <div className="flex h-full flex-col bg-ink-900 text-ink-100">
      <Link to="/admin" onClick={onNavigate} className="flex items-center gap-2.5 px-5 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))]">
        <LogoMark light className="h-9" />
        <span className="leading-none">
          <span className="block font-brand text-xl font-bold tracking-[0.05em] text-white">SUTAR SOLUTIONS</span>
          <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-ink-300">Admin</span>
        </span>
      </Link>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4 pt-1 [scrollbar-color:rgba(255,255,255,0.15)_transparent] [scrollbar-width:thin]" aria-label="Admin">
        {groups.map((g) => (
          <div key={g.group}>
            <p className="px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-300">{g.group}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    end={it.end}
                    onClick={onNavigate}
                    className={({ isActive }) => cn('flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition lg:min-h-[34px] lg:text-sm', isActive ? 'bg-white/10 text-white' : 'text-ink-200 hover:bg-white/5 hover:text-white')}
                  >
                    {({ isActive }) => (
                      <>
                        <it.icon className={cn('h-[18px] w-[18px]', isActive ? 'text-spark' : 'text-ink-300')} />
                        <span className="flex-1">{it.label}</span>
                        {!!it.badge && <span className="rounded-full bg-flame-500 px-1.5 py-px text-[12px] font-bold tabular-nums text-ink-950">{it.badge}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex gap-1 border-t border-white/10 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-[13px] text-ink-200 hover:bg-white/5 hover:text-white"><ExternalLink className="h-4 w-4" />View website</a>
        <button type="button" onClick={signOut} className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-[13px] text-ink-200 hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" />Sign out</button>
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
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
      <input
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Name, phone or number"
        enterKeyHint="search"
        autoComplete="off"
        className="h-11 w-full rounded-full border border-ink-900/[0.1] bg-mist-50 pl-9 pr-3 text-[16px] placeholder:text-ink-400 focus:border-flame-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-flame-500/15 sm:pr-14 lg:h-10 lg:text-sm"
        aria-label="Search the admin panel"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-ink-900/[0.1] bg-white px-1.5 text-[12px] text-ink-500 sm:block">Ctrl K</kbd>
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-ink-900/[0.1] bg-white shadow-lift">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-[15px] sm:text-sm text-ink-500">No matches.</p>
          ) : (
            results.map((r) => (
              <button key={r.id} type="button" onMouseDown={() => { nav(r.to); setQ(''); }} className="block w-full px-4 py-2.5 text-left hover:bg-mist-50">
                <span className="block text-[15px] font-semibold text-ink-900">{r.title}</span>
                <span className="block text-[13px] text-ink-500">{r.sub}</span>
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
  // The bell lists what happened. The WhatsApp messages and emails about it are under Alerts.
  const events = notices.filter((n) => n.channel === 'push');
  const unread = notices.filter((n) => !n.read).length;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="relative grid h-11 w-11 place-items-center rounded-full text-ink-800 hover:bg-mist-100" aria-label={`Alerts, ${unread} unread`} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-flame-500 px-1 text-[12px] font-bold leading-none text-ink-950">{unread > 99 ? '99+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute right-0 top-full z-40 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-ink-900/[0.1] bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-ink-900/[0.07] px-4 py-3">
              <p className="font-semibold">Alerts to you</p>
              {unread > 0 && <button type="button" onClick={markRead} className="-my-2 h-11 text-[15px] sm:text-sm font-semibold text-flame-700 hover:underline">Mark all read</button>}
            </div>
            {events.length === 0 && <p className="px-4 py-8 text-center text-[15px] sm:text-sm text-ink-500">New enquiries and updates appear here.</p>}
            <ul className="max-h-[min(24rem,55dvh)] divide-y divide-ink-900/[0.07] overflow-y-auto">
              {events.slice(0, 10).map((n) => (
                <li key={n.id}>
                  <Link to={n.link ?? '/admin/alerts'} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-mist-50">
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-flame-500')} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] sm:text-sm font-semibold text-ink-900">{n.title}</span>
                      <span className="line-clamp-2 text-[13px] leading-snug text-ink-500">{n.body}</span>
                      <span className="mt-0.5 block text-[12px] text-ink-400">{timeAgo(n.at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/admin/alerts" onClick={() => setOpen(false)} className="block border-t border-ink-900/[0.07] px-4 py-3 text-center text-[15px] sm:text-sm font-semibold text-ink-900 hover:bg-mist-50">See all alerts</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Phones and tablets: the places used every day, always under the thumb. */
function TabBar({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const newLeads = useDB((s) => s.leads.filter((l) => l.status === 'new').length);
  const tab = (active: boolean) => cn('relative flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium transition', active ? 'text-ink-950' : 'text-ink-500');
  const tabs: NavItem[] = [
    { to: '/admin', label: 'Home', icon: LayoutDashboard, end: true },
    { to: '/admin/enquiries', label: 'Enquiries', icon: Inbox, badge: newLeads },
    { to: '/admin/quotes', label: 'Quotes', icon: FileText },
    { to: '/admin/jobs', label: 'Jobs', icon: Wrench },
  ];
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-ink-900/[0.08] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" aria-label="Quick links">
      <div className="mx-auto flex max-w-xl px-1">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => tab(isActive && !menuOpen)}>
            {({ isActive }) => (
              <>
                {isActive && !menuOpen && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-flame-500" />}
                <span className="relative">
                  <t.icon className="h-[22px] w-[22px]" strokeWidth={isActive && !menuOpen ? 2.2 : 1.8} />
                  {!!t.badge && <span className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-flame-500 px-1 text-[12px] font-bold leading-none text-ink-950">{t.badge}</span>}
                </span>
                {t.label}
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={onMenu} aria-expanded={menuOpen} className={tab(menuOpen)}>
          <Menu className="h-[22px] w-[22px]" strokeWidth={1.8} />
          More
        </button>
      </div>
    </nav>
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
    <div className="admin-shell min-h-dvh bg-mist-50">
      <PageProgress />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><Sidebar /></aside>
      <AnimatePresence>
        {mobile && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-ink-950/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.div className="absolute inset-y-0 right-0 w-[min(20rem,86vw)]" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 320 }}>
              <Sidebar onNavigate={() => setMobile(false)} />
              <button type="button" onClick={() => setMobile(false)} className="absolute right-2 top-[max(0.625rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full text-ink-200 hover:bg-white/10" aria-label="Close menu"><X className="h-5 w-5" /></button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-ink-900/[0.07] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6">
            <Link to="/admin" className="shrink-0 pr-1 lg:hidden" aria-label="Dashboard"><LogoMark className="h-9" /></Link>
            <GlobalSearch />
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {!PREVIEW && <SaveStatus />}
              {PREVIEW && <span className="hidden rounded-full bg-amber-50 px-2.5 py-1 text-[13px] font-semibold text-amber-800 ring-1 ring-amber-200 md:inline">Demo data</span>}
              <button
                type="button"
                onClick={() => { const q = createQuote(); nav(`/admin/quotes/${q.id}`); }}
                className="hidden h-10 items-center gap-2 rounded-full bg-ink-900 px-4 text-[15px] sm:text-sm font-semibold text-white hover:bg-ink-800 sm:inline-flex"
              >
                <Plus className="h-4 w-4" />Quotation
              </button>
              <BellMenu />
              <span className="hidden h-9 w-9 place-items-center rounded-full bg-flame-500 text-[15px] sm:text-sm font-bold text-ink-950 sm:grid" title={owner}>{owner.split(' ').map((p) => p[0]).join('').slice(0, 2)}</span>
            </div>
          </div>
          {!PREVIEW && <SaveProblem />}
        </header>
        <main className="mx-auto max-w-[1400px] px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-8 lg:pb-10">
          <Outlet />
        </main>
      </div>
      <TabBar onMenu={() => setMobile(true)} menuOpen={mobile} />
    </div>
  );
}
