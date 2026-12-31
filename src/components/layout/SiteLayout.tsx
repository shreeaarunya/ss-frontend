import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronRight, Mail, MapPin, Menu, Phone, Siren, X } from 'lucide-react';
import { Logo, LogoMark, InstagramIcon, WhatsAppIcon } from '@/components/brand/Brand';
import { GlowBackdrop } from '@/components/brand/Art';
import { ButtonA, buttonClass, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { PageProgress } from '@/components/ui/PageProgress';
import { PromoBar, PromoPopup } from '@/components/site/Promo';
import { HelpNowDialog } from './HelpNow';
import { SERVICES } from '@/data/content';
import { useDB } from '@/store/db';
import { useUI } from '@/store/ui';
import { cn, telHref, waLink } from '@/lib/utils';
import { PREVIEW } from '@/lib/config';
import { usePageInfo } from '@/lib/head';
import type { ServiceId } from '@/types';

const SHORT: Record<ServiceId, string> = { cctv: 'CCTV', electrical: 'Electrical', security: 'Security' };

const NAV = [
  { to: '/cctv-builder', label: 'CCTV builder' },
  { to: '/work', label: 'Our work' },
  { to: '/offers', label: 'Offers' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

/** Only in the preview, on wide screens. On phones the way to the admin panel is in the menu. */
function PreviewPill() {
  const hidden = useUI((s) => s.bannerHidden);
  const hide = useUI((s) => s.hideBanner);
  if (hidden) return null;
  return (
    <div className="no-print fixed bottom-5 left-5 z-30 hidden items-center gap-2 rounded-full bg-white/90 py-1.5 pl-3 pr-1.5 text-[12px] text-ink-700 shadow-float ring-1 ring-ink-900/10 backdrop-blur lg:flex">
      <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
      <span>Preview with sample data</span>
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

const MENU = [
  { to: '/cctv-builder', label: 'Build your CCTV system' },
  { to: '/offers', label: 'Offers and packages' },
  { to: '/work', label: 'Our work' },
  { to: '/about', label: 'Our story' },
  { to: '/refer', label: 'Refer a friend' },
  { to: '/support', label: 'Service request' },
  { to: '/faq', label: 'Questions and answers' },
  { to: '/contact', label: 'Contact' },
];

/** Full-screen menu for phones, rendered into <body> so the header's blur can't trap it. */
function MobileMenu({ open, top, onClose, onHelp }: { open: boolean; top: number; onClose: () => void; onHelp: () => void }) {
  const services = useDB((s) => s.site.services);
  const s = useDB((st) => st.settings);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.nav aria-label="Menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} style={{ top }} className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain bg-mist-50 lg:hidden">
          <div className="container-wide pb-[max(2rem,env(safe-area-inset-bottom))] pt-4">
            <div className="grid grid-cols-3 gap-2.5">
              {SERVICES.map((sv) => (
                <Link key={sv.id} to={`/services/${sv.id}`} onClick={onClose} className="group relative aspect-[4/5] overflow-hidden rounded-[20px] bg-ink-900 sm:aspect-[16/10]">
                  <Media src={services[sv.id].image} alt="" sizes="33vw" className="absolute inset-0 h-full w-full" fallback={<span className="absolute inset-0 grid place-items-center bg-ink-800"><sv.icon className="h-7 w-7 text-flame-300" /></span>} />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/25 to-transparent" />
                  <span className="absolute inset-x-0 bottom-0 p-3 text-[14px] font-semibold leading-tight tracking-[-0.01em] text-white">{SHORT[sv.id]}</span>
                </Link>
              ))}
            </div>
            <ul className="mt-4 divide-y divide-ink-900/[0.07]">
              {MENU.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} onClick={onClose} className={({ isActive }) => cn('flex h-[52px] items-center justify-between text-[18px] font-medium tracking-[-0.015em]', isActive ? 'text-flame-700' : 'text-ink-950')}>
                    {l.label}
                    <ChevronRight className="h-5 w-5 text-ink-300" />
                  </NavLink>
                </li>
              ))}
            </ul>
            <button type="button" onClick={onHelp} className="mt-4 flex w-full items-center gap-3 rounded-[20px] bg-red-50 p-4 text-left ring-1 ring-red-200">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-600 text-white"><Siren className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-red-900">Need help now?</span>
                <span className="block text-[14px] leading-snug text-red-800">Power cut, sparking or cameras down</span>
              </span>
              <ChevronRight className="h-5 w-5 text-red-400" />
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <ButtonA href={telHref(s.phone)} variant="outline" size="lg" icon={<Phone className="h-[18px] w-[18px]" />}>Call</ButtonA>
              <ButtonA href={waLink(s.whatsapp, 'Hi Sutar Solutions, I need help with ')} variant="outline" size="lg" icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>WhatsApp</ButtonA>
              <ButtonLink to="/estimate" variant="accent" size="xl" full className="col-span-2" onClick={onClose}>Get an instant price</ButtonLink>
            </div>
            <p className="mt-5 text-center text-[14px] text-ink-500">{s.hours} · {s.phone}</p>
            {PREVIEW && <Link to="/admin" className="mx-auto mt-2 flex h-11 w-fit items-center gap-1.5 text-[14px] font-medium text-ink-700">Preview with sample data: open the admin panel <ArrowUpRight className="h-4 w-4" /></Link>}
          </div>
        </motion.nav>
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
          <button type="button" onClick={() => openHelp(true)} className="hidden h-11 items-center gap-2 rounded-full px-3.5 text-[14px] font-medium text-ink-800 transition hover:bg-red-50 hover:text-red-700 sm:inline-flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-red-500" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
            Need help now
          </button>
          <ButtonLink to="/estimate" variant="accent" size="sm" className="hidden px-5 sm:inline-flex lg:h-10">Get a price</ButtonLink>
          <button
            type="button"
            onClick={() => {
              setMenuTop(Math.max(0, headerRef.current?.getBoundingClientRect().bottom ?? 64));
              setMobile((m) => !m);
            }}
            className={cn('-mr-1 grid h-11 w-11 place-items-center rounded-full transition lg:hidden', mobile ? 'bg-ink-900 text-white' : 'bg-white text-ink-950 shadow-soft ring-1 ring-ink-900/[0.07]')}
            aria-label={mobile ? 'Close menu' : 'Open menu'}
            aria-expanded={mobile}
          >
            {mobile ? <X className="h-[22px] w-[22px]" /> : <Menu className="h-[22px] w-[22px]" />}
          </button>
        </div>
      </div>
      <AnimatePresence>{flyout && <ServicesFlyout onClose={() => setFlyout(false)} />}</AnimatePresence>
      <MobileMenu open={mobile} top={menuTop} onClose={() => setMobile(false)} onHelp={() => { setMobile(false); openHelp(true); }} />
    </header>
  );
}

/** On phones: the three ways to reach us, always under the thumb once you scroll. */
function ActionBar() {
  const s = useDB((st) => st.settings);
  const { pathname } = useLocation();
  const [shown, setShown] = useState(false);
  // The estimator and the builder have a price bar of their own, private pages have their own buttons,
  // and on pages with a form the bar would only cover the fields.
  const quiet = ['/estimate', '/cctv-builder', '/q/', '/contact', '/support', '/business'].some((p) => pathname.startsWith(p));
  useEffect(() => {
    const on = () => setShown(window.scrollY > 420);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [pathname]);
  const round = 'grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full transition active:scale-95';
  return (
    <AnimatePresence>
      {shown && !quiet && (
        <motion.div
          initial={{ y: 96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 96, opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-2 rounded-full bg-white/90 p-2 shadow-[0_12px_40px_-8px_rgba(11,45,54,0.35)] ring-1 ring-ink-900/[0.08] backdrop-blur-xl">
            <a href={telHref(s.phone)} className={cn(round, 'bg-mist-100 text-ink-950')} aria-label={`Call ${s.phone}`}><Phone className="h-[21px] w-[21px]" /></a>
            <a href={waLink(s.whatsapp, 'Hi Sutar Solutions, I would like help with ')} target="_blank" rel="noopener noreferrer" className={cn(round, 'bg-[#15803d] text-white')} aria-label="Chat with us on WhatsApp"><WhatsAppIcon className="h-6 w-6" /></a>
            <Link to="/estimate" className={buttonClass('accent', 'lg', false, 'h-[52px] min-w-0 flex-1 !px-3')}>Get <span className="-mx-1 max-[359px]:hidden">an instant</span> price</Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SiteFooter({ className }: { className?: string }) {
  const s = useDB((st) => st.settings);
  const blurb = useDB((st) => st.site.footer.blurb);
  const [q1, q2] = s.tagline.includes('?') ? [s.tagline.split('?')[0] + '?', s.tagline.split('?').slice(1).join('?').trim()] : [s.tagline, ''];
  const col = (title: string, links: [string, string][]) => (
    <div>
      <p className="text-[14px] font-semibold text-white">{title}</p>
      <ul className="mt-2 text-[15px] text-white/75 lg:mt-3 lg:text-[14px]">
        {links.map(([to, label]) => (
          <li key={to + label}>
            <Link className="flex min-h-[40px] items-center leading-snug transition hover:text-white lg:min-h-[32px]" to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className={cn('surface-dark relative overflow-hidden', className)}>
      <GlowBackdrop position="top" className="opacity-70" />
      {/* The space at the bottom keeps the last lines clear of the action bar on phones. */}
      <div className="container-wide relative pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-14 sm:pt-20 md:pb-10">
        <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
          <h2 className="title-2 max-w-3xl text-white lg:text-[clamp(2.35rem,4.6vw,4rem)] lg:leading-[1.05]">
            <span className="block">{q1}</span>
            {q2 && <em className="accent-light block">{q2}</em>}
          </h2>
          <div className="hidden flex-wrap gap-3 sm:flex">
            <ButtonLink to="/estimate" variant="accent" size="lg">Get an instant price</ButtonLink>
            <ButtonA href={waLink(s.whatsapp, 'Hi Sutar Solutions, I need help with ')} variant="glass" size="lg" icon={<WhatsAppIcon className="h-4 w-4" />}>WhatsApp us</ButtonA>
          </div>
        </div>
        <div className="mt-10 grid grid-cols-[1.2fr_0.8fr] gap-x-4 gap-y-9 border-t border-white/10 pt-10 sm:grid-cols-2 sm:mt-16 sm:gap-10 sm:pt-12 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.3fr]">
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center gap-3">
              <LogoMark light className="h-11" />
              <span className="font-brand text-[22px] font-bold tracking-[0.05em] text-white">SUTAR SOLUTIONS</span>
            </div>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/75 lg:max-w-xs lg:text-[14px]">{blurb}</p>
            <div className="mt-5 flex gap-2.5">
              {[
                { href: telHref(s.phone), label: 'Call', icon: <Phone className="h-[18px] w-[18px]" /> },
                { href: waLink(s.whatsapp, 'Hi Sutar Solutions, I need help with'), label: 'WhatsApp', icon: <WhatsAppIcon className="h-[18px] w-[18px]" /> },
                { href: `https://instagram.com/${s.instagram}`, label: 'Instagram', icon: <InstagramIcon className="h-[18px] w-[18px]" /> },
                { href: `mailto:${s.email}`, label: 'Email', icon: <Mail className="h-[18px] w-[18px]" /> },
              ].map((x) => (
                <a key={x.label} href={x.href} {...(x.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20" aria-label={x.label}>
                  {x.icon}
                </a>
              ))}
            </div>
          </div>
          {col('Services', [...SERVICES.map((sv) => [`/services/${sv.id}`, sv.name] as [string, string]), ['/business', 'For businesses'], ['/support', 'Service request']])}
          {col('Explore', [['/estimate', 'Instant price'], ['/cctv-builder', 'CCTV builder'], ['/offers', 'Offers'], ['/work', 'Our work'], ['/about', 'Our story']])}
          <div className="hidden lg:block">{col('Help', [['/faq', 'FAQ'], ['/contact', 'Contact'], ['/refer', 'Refer a friend'], ['/privacy', 'Privacy'], ['/terms', 'Terms']])}</div>
          <div className="col-span-2 lg:col-span-1">
            <p className="text-[14px] font-semibold text-white">Talk to us</p>
            <ul className="mt-2 text-[15px] text-white/75 lg:mt-3 lg:text-[14px]">
              <li><a href={telHref(s.phone)} className="flex min-h-[40px] items-center gap-2.5 hover:text-white lg:min-h-[32px]"><Phone className="h-4 w-4 shrink-0 text-flame-300" /><span>{s.phone}<span className="lg:hidden"> · </span><span className="lg:block">{s.hours}</span></span></a></li>
              <li><a href={`mailto:${s.email}`} className="flex min-h-[40px] items-center gap-2.5 break-all hover:text-white lg:min-h-[32px]"><Mail className="h-4 w-4 shrink-0 text-flame-300" />{s.email}</a></li>
              <li className="flex min-h-[40px] items-center gap-2.5 lg:min-h-[32px]"><MapPin className="h-4 w-4 shrink-0 text-flame-300" />{s.address.split(',').slice(-2).join(',').trim()}</li>
            </ul>
          </div>
        </div>
        <div className="mt-9 border-t border-white/10 pt-5 text-[13px] text-white/60 sm:mt-12 lg:flex lg:items-center lg:justify-between">
          <p className="flex flex-wrap items-center gap-x-5 lg:order-2 lg:pr-16">
            {[['/faq', 'FAQ', true], ['/contact', 'Contact', true], ['/privacy', 'Privacy', true], ['/terms', 'Terms', true], ['/admin', 'Staff sign-in', false]].map(([to, label, phoneOnly]) => (
              <Link key={to as string} to={to as string} className={cn('inline-flex h-11 items-center hover:text-white', phoneOnly && 'lg:hidden')}>{label as string}</Link>
            ))}
          </p>
          <p className="mt-2 leading-relaxed lg:mt-0">© {new Date().getFullYear()} {s.businessName}. Founded by {s.ownerName} on 17 September 2017.</p>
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
      className="no-print fixed bottom-5 right-5 z-40 hidden h-14 w-14 place-items-center rounded-full bg-[#15803d] text-white shadow-float transition hover:scale-105 hover:bg-[#166534] md:grid"
      aria-label="Chat with us on WhatsApp"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}

export function SiteLayout() {
  const { pathname } = useLocation();
  // Pricing a job and a customer's own page have one thing to do: no sale strip above it, and on
  // phones the bar with the next step ends the page, not a long footer.
  const focused = ['/estimate', '/cctv-builder', '/q/'].some((p) => pathname.startsWith(p));
  usePageInfo();
  return (
    <div className="flex min-h-dvh flex-col bg-mist-50">
      <PageProgress />
      <a href="#main" className="sr-only z-[100] rounded-full bg-ink-900 px-5 py-3 font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to the content</a>
      {!focused && <PromoBar />}
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter className={focused ? 'max-lg:hidden' : undefined} />
      <ActionBar />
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
    <div className={cn('max-w-3xl', align === 'center' && 'sm:mx-auto sm:text-center', className)}>
      {eyebrow && <p className={light ? 'eyebrow-dark' : 'eyebrow'}>{eyebrow}</p>}
      <h2 className={cn('title-2 mt-4', light ? 'text-white' : 'text-ink-950')}>
        {title}
        {accent && <> <em className={light ? 'accent-light' : 'accent'}>{accent}</em></>}
      </h2>
      {text && <p className={cn('lede mt-3.5 sm:mt-4', light ? 'text-white/75' : 'text-ink-500')}>{text}</p>}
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
