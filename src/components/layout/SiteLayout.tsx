import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, ChevronDown, Mail, Menu, Phone, X } from 'lucide-react';
import { Logo, LogoMark, InstagramIcon, WhatsAppIcon } from '@/components/brand/Brand';
import { GlowBackdrop } from '@/components/brand/Art';
import { ButtonA, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { PromoBar, PromoPopup } from '@/components/site/Promo';
import { HelpNowDialog } from './HelpNow';
import { SERVICES } from '@/data/content';
import { useDB } from '@/store/db';
import { useUI } from '@/store/ui';
import { cn, telHref, waLink } from '@/lib/utils';
import { PREVIEW } from '@/lib/config';

const NAV = [
  { to: '/cctv-builder', label: 'CCTV builder' },
  { to: '/work', label: 'Our work' },
  { to: '/offers', label: 'Offers' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function PreviewPill() {
  const hidden = useUI((s) => s.bannerHidden);
  const hide = useUI((s) => s.hideBanner);
  const { pathname } = useLocation();
  if (hidden) return null;
  // On phones these pages keep a price bar at the bottom of the screen.
  const priceBar = ['/estimate', '/cctv-builder'].some((p) => pathname.startsWith(p));
  return (
    <div className={cn('no-print fixed bottom-5 left-5 z-40 items-center', priceBar ? 'hidden lg:flex' : 'flex', 'gap-2 rounded-full bg-white/90 py-1.5 pl-3 pr-1.5 text-[12px] text-ink-700 shadow-float ring-1 ring-ink-900/10 backdrop-blur')}>
      <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
      <span className="hidden sm:inline">Preview with sample data</span>
      <span className="sm:hidden">Preview</span>
      <Link to="/admin" className="rounded-full bg-ink-900 px-2.5 py-1 font-medium text-white hover:bg-ink-800">Admin</Link>
      <button type="button" onClick={hide} className="grid h-6 w-6 place-items-center rounded-full text-ink-400 hover:bg-ink-900/5 hover:text-ink-900" aria-label="Hide preview note">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function ServicesFlyout({ onClose }: { onClose: () => void }) {
  const services = useDB((s) => s.site.services);
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-x-0 top-full border-b border-ink-900/[0.07] bg-mist-50 shadow-float"
      onMouseLeave={onClose}
    >
      <div className="container-wide grid gap-6 py-8 lg:grid-cols-[repeat(3,1fr)_0.8fr]">
        {SERVICES.map((s) => (
          <Link key={s.id} to={`/services/${s.id}`} onClick={onClose} className="group flex gap-4 rounded-3xl p-3 transition hover:bg-white hover:shadow-soft">
            <Media src={services[s.id].image} alt="" className="h-24 w-24 shrink-0 rounded-2xl" imgClassName="transition duration-500 group-hover:scale-105" fallback={<span className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-white"><s.icon className="h-7 w-7 text-flame-600" /></span>} />
            <span className="min-w-0 py-1">
              <span className="block text-[17px] font-semibold tracking-[-0.02em] text-ink-950">{s.name}</span>
              <span className="mt-1 block text-[13px] leading-relaxed text-ink-500">{s.short}</span>
              <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-flame-700">Explore <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
            </span>
          </Link>
        ))}
        <div className="space-y-2.5 py-3 text-[14px] lg:border-l lg:border-ink-900/10 lg:pl-8">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-400">Quick links</p>
          {[
            ['/estimate', 'Get an instant price'],
            ['/cctv-builder', 'Build your CCTV system'],
            ['/offers', 'Packages and offers'],
            ['/support', 'Raise a service request'],
            ['/business', 'Schools, offices and hotels'],
            ['/faq', 'Questions and answers'],
          ].map(([to, label]) => (
            <Link key={to} to={to} onClick={onClose} className="block font-medium text-ink-800 transition hover:text-flame-700">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

/** Full-screen menu for phones, rendered into <body> so the header's blur can't trap it. */
function MobileMenu({ open, top, onClose, onHelp }: { open: boolean; top: number; onClose: () => void; onHelp: () => void }) {
  const links = [...SERVICES.map((s) => ({ to: `/services/${s.id}`, label: s.name })), ...NAV, { to: '/support', label: 'Service request' }, { to: '/faq', label: 'FAQ' }];
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ top }} className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto bg-mist-50 lg:hidden">
          <div className="container-wide pb-10 pt-6">
            <ul className="divide-y divide-ink-900/[0.07]">
              {links.map((l, i) => (
                <motion.li key={l.to} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.025 * i, duration: 0.25 }}>
                  <Link to={l.to} onClick={onClose} className="flex items-center justify-between py-3.5 text-[22px] font-semibold tracking-[-0.025em] text-ink-950">
                    {l.label}
                    <ArrowRight className="h-5 w-5 text-ink-300" />
                  </Link>
                </motion.li>
              ))}
            </ul>
            <div className="mt-8 grid gap-3">
              <ButtonLink to="/estimate" variant="accent" size="lg" full onClick={onClose}>Get an instant price</ButtonLink>
              <button type="button" onClick={onHelp} className="h-12 rounded-full bg-white text-[16px] font-medium text-ink-900 ring-1 ring-inset ring-ink-900/15">
                Need help now
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function SiteHeader() {
  const [flyout, setFlyout] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menuTop, setMenuTop] = useState(64);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const openHelp = useUI((s) => s.setHelpOpen);
  const loc = useLocation();
  useEffect(() => {
    setMobile(false);
    setFlyout(false);
  }, [loc.pathname]);
  useEffect(() => {
    document.body.style.overflow = mobile ? 'hidden' : '';
  }, [mobile]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const link = (active: boolean) => cn('whitespace-nowrap rounded-full px-2.5 py-2 text-[14px] xl:px-3.5 font-medium transition', active ? 'bg-ink-900/[0.06] text-ink-950' : 'text-ink-600 hover:bg-ink-900/[0.04] hover:text-ink-950');

  return (
    <header ref={headerRef} className={cn('sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300', scrolled || mobile || flyout ? 'glass-light border-ink-900/[0.07]' : 'border-transparent bg-mist-50')}>
      <div className="container-wide flex h-16 items-center justify-between gap-4 whitespace-nowrap xl:gap-6">
        <Logo compact />
        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1" aria-label="Main">
          <button type="button" onMouseEnter={() => setFlyout(true)} onClick={() => setFlyout((f) => !f)} aria-expanded={flyout} className={cn(link(loc.pathname.startsWith('/services') || flyout), 'inline-flex items-center gap-1')}>
            Services <ChevronDown className={cn('h-3.5 w-3.5 transition', flyout && 'rotate-180')} />
          </button>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} onMouseEnter={() => setFlyout(false)} className={({ isActive }) => link(isActive)}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => openHelp(true)} className="hidden items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium text-ink-800 transition hover:bg-red-50 hover:text-red-700 sm:inline-flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-red-500" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            Need help now
          </button>
          <ButtonLink to="/estimate" variant="accent" size="sm" className="hidden h-10 px-5 sm:inline-flex">Get a price</ButtonLink>
          <button
            type="button"
            onClick={() => {
              setMenuTop(Math.max(0, headerRef.current?.getBoundingClientRect().bottom ?? 64));
              setMobile((m) => !m);
            }}
            className="grid h-10 w-10 place-items-center rounded-full text-ink-900 hover:bg-ink-900/[0.06] lg:hidden"
            aria-label={mobile ? 'Close menu' : 'Open menu'}
            aria-expanded={mobile}
          >
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>{flyout && <ServicesFlyout onClose={() => setFlyout(false)} />}</AnimatePresence>
      <MobileMenu open={mobile} top={menuTop} onClose={() => setMobile(false)} onHelp={() => { setMobile(false); openHelp(true); }} />
    </header>
  );
}

function SiteFooter() {
  const s = useDB((st) => st.settings);
  const blurb = useDB((st) => st.site.footer.blurb);
  const [q1, q2] = s.tagline.includes('?') ? [s.tagline.split('?')[0] + '?', s.tagline.split('?').slice(1).join('?').trim()] : [s.tagline, ''];
  const col = (title: string, links: [string, string][]) => (
    <div>
      <p className="text-[13px] font-semibold text-white">{title}</p>
      <ul className="mt-4 space-y-3 text-[14px] text-white/65">
        {links.map(([to, label]) => (
          <li key={to + label}>
            <Link className="transition hover:text-white" to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="surface-dark relative overflow-hidden">
      <GlowBackdrop position="top" className="opacity-70" />
      <div className="container-wide relative pb-10 pt-20">
        <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
          <h2 className="title-1 max-w-3xl text-white">
            <span className="block">{q1}</span>
            {q2 && <em className="accent-light block">{q2}</em>}
          </h2>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to="/estimate" variant="accent" size="lg">Get an instant price</ButtonLink>
            <ButtonA href={waLink(s.whatsapp, 'Hi Sutar Solutions, I need help with ')} variant="glass" size="lg" icon={<WhatsAppIcon className="h-4 w-4" />}>WhatsApp us</ButtonA>
          </div>
        </div>
        <div className="mt-16 grid gap-10 border-t border-white/10 pt-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.3fr]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark light className="h-11" />
              <span className="font-brand text-[22px] font-bold tracking-[0.05em] text-white">SUTAR SOLUTIONS</span>
            </div>
            <p className="mt-5 max-w-xs text-[14px] leading-relaxed text-white/65">{blurb}</p>
            <div className="mt-6 flex gap-2">
              {[
                { href: waLink(s.whatsapp, 'Hi Sutar Solutions, I need help with'), label: 'WhatsApp', icon: <WhatsAppIcon className="h-4 w-4" /> },
                { href: `https://instagram.com/${s.instagram}`, label: 'Instagram', icon: <InstagramIcon className="h-4 w-4" /> },
                { href: `mailto:${s.email}`, label: 'Email', icon: <Mail className="h-4 w-4" /> },
              ].map((x) => (
                <a key={x.label} href={x.href} {...(x.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20" aria-label={x.label}>
                  {x.icon}
                </a>
              ))}
            </div>
          </div>
          {col('Services', [...SERVICES.map((sv) => [`/services/${sv.id}`, sv.name] as [string, string]), ['/business', 'For businesses']])}
          {col('Explore', [['/work', 'Our work'], ['/offers', 'Offers and packages'], ['/about', 'Our story'], ['/estimate', 'Instant price'], ['/cctv-builder', 'CCTV package builder']])}
          {col('Help', [['/support', 'Service request'], ['/faq', 'FAQ'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/terms', 'Terms']])}
          <div>
            <p className="text-[13px] font-semibold text-white">Talk to us</p>
            <ul className="mt-4 space-y-3 text-[14px] text-white/65">
              <li><a href={telHref(s.phone)} className="inline-flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4 text-flame-300" />{s.phone}</a></li>
              <li><a href={`mailto:${s.email}`} className="inline-flex items-center gap-2 break-all hover:text-white"><Mail className="h-4 w-4 shrink-0 text-flame-300" />{s.email}</a></li>
              <li>{s.hours}</li>
              <li>{s.address.split(',').slice(-2).join(',').trim()}</li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-[13px] text-white/50 sm:flex-row">
          <p>© {new Date().getFullYear()} {s.businessName}. Founded by {s.ownerName}, 17 September 2017.</p>
          <Link to="/admin" className="inline-flex items-center gap-1 hover:text-white">Staff sign-in <ArrowUpRight className="h-3.5 w-3.5" /></Link>
        </div>
      </div>
    </footer>
  );
}

function WhatsAppFab() {
  const s = useDB((st) => st.settings);
  const loc = useLocation();
  if (['/estimate', '/cctv-builder', '/q/'].some((p) => loc.pathname.startsWith(p))) return null;
  return (
    <a
      href={waLink(s.whatsapp, 'Hi Sutar Solutions, I would like help with ')}
      target="_blank"
      rel="noopener noreferrer"
      className="no-print fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-[#15803d] text-white shadow-float transition hover:scale-105 hover:bg-[#166534]"
      aria-label="Chat with us on WhatsApp"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}

export function SiteLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-mist-50">
      <PromoBar />
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <WhatsAppFab />
      {PREVIEW && <PreviewPill />}
      <PromoPopup />
      <HelpNowDialog />
      <ScrollRestoration />
    </div>
  );
}

/** Section title block. Pass `light` on dark backgrounds. `accent` adds an italic serif phrase after the title. */
export function SectionHeading({ eyebrow, title, accent, text, align = 'left', light, className }: { eyebrow?: string; title: string; accent?: string; text?: string; align?: 'left' | 'center'; light?: boolean; className?: string }) {
  return (
    <div className={cn('max-w-3xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && <p className={light ? 'eyebrow-dark' : 'eyebrow'}>{eyebrow}</p>}
      <h2 className={cn('title-2 mt-4', light ? 'text-white' : 'text-ink-950')}>
        {title}
        {accent && <> <em className={light ? 'accent-light' : 'accent'}>{accent}</em></>}
      </h2>
      {text && <p className={cn('lede mt-4', light ? 'text-white/75' : 'text-ink-500')}>{text}</p>}
    </div>
  );
}

export function CallButton({ phone, label = 'Call', variant = 'outline' as const }: { phone: string; label?: string; variant?: 'outline' | 'dark' | 'glass' }) {
  return (
    <ButtonA href={telHref(phone)} variant={variant} icon={<Phone className="h-4 w-4" />}>
      {label}
    </ButtonA>
  );
}
