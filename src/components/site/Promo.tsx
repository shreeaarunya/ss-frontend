// Sale banners and offers, managed in Admin → Promotions: a strip above the menu, a banner
// carousel under the home page hero, a popup, and banners on the Offers page.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Copy, X } from 'lucide-react';
import type { PromoPlacement, Promotion } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { promoStatus } from '@/data/site';
import { cn, copyText } from '@/lib/utils';
import { Media } from '@/components/ui/Media';

/** Re-renders every `ms` so countdowns and start/end times stay current. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function useLivePromos(placement: PromoPlacement): Promotion[] {
  const all = useDB((s) => s.promotions);
  const now = useNow(30000);
  return useMemo(
    () => all.filter((p) => p.placements.includes(placement) && promoStatus(p, now) === 'live').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [all, placement, now],
  );
}

const isDark = (p: Promotion) => p.style === 'midnight';

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const two = (n: number) => String(n).padStart(2, '0');

/** "Ends in 3d 04:12:09", or ticking boxes. */
export function Countdown({ to, className, boxed, dark }: { to: string; className?: string; boxed?: boolean; dark?: boolean; light?: boolean }) {
  const now = useNow(1000);
  const left = new Date(to).getTime() - now;
  if (left <= 0) return <span className={className}>Offer ended</span>;
  const p = parts(left);
  if (!boxed) {
    return (
      <span className={cn('tabular-nums', className)}>
        Ends in {p.d > 0 && `${p.d}d `}
        {two(p.h)}:{two(p.m)}:{two(p.s)}
      </span>
    );
  }
  const cells: [string, number][] = [['days', p.d], ['hrs', p.h], ['min', p.m], ['sec', p.s]];
  return (
    <div className={cn('flex gap-2', className)} aria-label={`Ends in ${p.d} days ${p.h} hours`}>
      {cells.map(([label, v]) => (
        <div key={label} className={cn('min-w-0 flex-1 rounded-2xl px-1 py-2 text-center backdrop-blur sm:min-w-[60px] sm:flex-none sm:px-2', dark ? 'bg-white/[0.12] text-white ring-1 ring-inset ring-white/20' : 'bg-white/85 text-ink-950 ring-1 ring-inset ring-ink-900/10')}>
          <div className="text-[22px] font-semibold tabular-nums tracking-[-0.03em]">{two(v)}</div>
          <div className={cn('text-[12px] font-medium', dark ? 'text-white/70' : 'text-ink-500')}>{label}</div>
        </div>
      ))}
    </div>
  );
}

export function PromoLink({ promo, className, children, onClick }: { promo: Promotion; className?: string; children: ReactNode; onClick?: () => void }) {
  const external = /^https?:\/\//.test(promo.ctaLink);
  if (external) return <a href={promo.ctaLink} target="_blank" rel="noopener noreferrer" className={className} onClick={onClick}>{children}</a>;
  return <Link to={promo.ctaLink || '/estimate'} className={className} onClick={onClick}>{children}</Link>;
}

export function CouponChip({ code, dark }: { code: string; dark?: boolean; light?: boolean }) {
  return (
    <button
      type="button"
      onClick={async () => toast({ title: (await copyText(code)) ? 'Code copied' : 'Copy failed', description: `${code} applies automatically from the offer link.` })}
      className={cn('inline-flex h-12 items-center gap-2 rounded-full border border-dashed px-4 font-mono text-sm font-semibold tracking-wider transition', dark ? 'border-white/45 text-white hover:bg-white/10' : 'border-ink-900/30 text-ink-900 hover:bg-white/60')}
      aria-label={`Copy code ${code}`}
    >
      {code}
      <Copy className="h-3.5 w-3.5 opacity-70" />
    </button>
  );
}

const sessionKey = (kind: string, id: string) => `sutar-promo-${kind}-${id}`;
const seen = (k: string) => {
  try {
    return sessionStorage.getItem(k) === '1';
  } catch {
    return false;
  }
};
const markSeen = (k: string) => {
  try {
    sessionStorage.setItem(k, '1');
  } catch {
    /* private mode: show it again next time */
  }
};

/** Slim strip above the menu. */
export function PromoBar() {
  const promos = useLivePromos('topbar');
  const promo = promos[0];
  const [hidden, setHidden] = useState(false);
  if (!promo || hidden || seen(sessionKey('bar', promo.id))) return null;
  return (
    <div className="relative z-[60] bg-ink-900 text-[14px] text-white sm:text-[13px]">
      <div className="container-wide flex h-11 items-center gap-3 pr-12 sm:h-10 sm:justify-center sm:text-center">
        <span className="hidden rounded-full bg-flame-500 px-2.5 py-0.5 text-[12px] font-semibold text-ink-950 sm:inline">{promo.badge || 'Offer'}</span>
        <PromoLink promo={promo} className="group inline-flex h-full min-w-0 items-center gap-2">
          <span className="truncate font-medium">{promo.title}</span>
          {promo.countdown && <Countdown to={promo.endsAt} className="hidden text-white/70 md:inline" />}
          <span className="inline-flex shrink-0 items-center font-semibold text-flame-300 group-hover:underline">
            <span className="sm:hidden">See offer</span>
            <span className="hidden sm:inline">{promo.ctaLabel || 'See offer'}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </PromoLink>
      </div>
      <button
        type="button"
        onClick={() => {
          markSeen(sessionKey('bar', promo.id));
          setHidden(true);
        }}
        className="absolute right-1 top-0 grid h-11 w-11 place-items-center rounded-full text-white/70 hover:text-white sm:h-10 sm:w-10"
        aria-label="Hide offer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function PromoBackground({ promo }: { promo: Promotion }) {
  const plain = { midnight: 'surface-dark', accent: 'bg-gradient-to-br from-flame-100 via-flame-200 to-flame-300', light: 'bg-mist-100' }[promo.style];
  const overlay = {
    midnight: 'bg-gradient-to-t sm:bg-gradient-to-r from-ink-950 via-ink-950/80 to-ink-950/5 sm:from-ink-950/95 sm:via-ink-950/75 sm:to-ink-950/10',
    accent: 'bg-gradient-to-t sm:bg-gradient-to-r from-flame-100 via-flame-100/95 via-65% sm:via-50% to-flame-100/0 sm:via-flame-100/90',
    light: 'bg-gradient-to-t sm:bg-gradient-to-r from-mist-50 via-mist-50/95 via-65% sm:via-50% to-mist-50/0 sm:via-mist-50/90',
  }[promo.style];
  return (
    <>
      <Media src={promo.image} alt="" sizes="(min-width: 1360px) 1300px, 100vw" className="absolute inset-0 h-full w-full" imgClassName="max-sm:!h-[70%] max-sm:object-top" fallback={<div className={cn('absolute inset-0', plain)} />} />
      {promo.image && <div className={cn('absolute inset-0', overlay)} />}
    </>
  );
}

function PromoCta({ promo, dark, onClick }: { promo: Promotion; dark: boolean; onClick?: () => void }) {
  return (
    <PromoLink promo={promo} onClick={onClick} className={cn('inline-flex h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 font-medium transition sm:flex-none sm:px-6', dark ? 'bg-flame-500 text-ink-950 hover:bg-flame-400' : 'bg-ink-900 text-white hover:bg-ink-800')}>
      {promo.ctaLabel || 'See offer'}
      <ChevronRight className="h-4 w-4" />
    </PromoLink>
  );
}

/** A wide banner, for the Offers page, the home page carousel and the admin preview. */
export function PromoBanner({ promo, compact, className }: { promo: Promotion; compact?: boolean; className?: string }) {
  const dark = isDark(promo);
  return (
    <div className={cn('relative overflow-hidden rounded-[28px] shadow-soft sm:rounded-[32px]', dark ? 'bg-ink-950 text-white' : promo.style === 'accent' ? 'bg-flame-100 text-ink-950' : 'bg-mist-50 text-ink-950', className)}>
      <PromoBackground promo={promo} />
      <div className={cn('relative flex flex-col', compact ? 'gap-6 p-6 sm:p-7' : 'h-full min-h-[400px] justify-end gap-5 p-5 sm:min-h-[320px] sm:justify-center sm:gap-6 sm:p-12 lg:max-w-[62%]')}>
        <div>
          {promo.badge && <p className={cn('inline-flex rounded-full px-3 py-1 text-[13px] font-semibold', dark ? 'bg-flame-500 text-ink-950' : 'bg-ink-900 text-white')}>{promo.badge}</p>}
          <h3 className={cn('mt-3 font-semibold tracking-[-0.03em]', compact ? 'text-[24px] leading-tight' : 'title-2')}>{promo.title}</h3>
          {promo.subtitle && <p className={cn('mt-2 sm:mt-3', compact ? 'text-[15px]' : 'lede', dark ? 'text-white/85' : 'text-ink-700')}>{promo.subtitle}</p>}
        </div>
        {promo.countdown && !compact && <Countdown to={promo.endsAt} boxed dark={dark} />}
        {promo.countdown && compact && <Countdown to={promo.endsAt} className={cn('text-sm font-medium', dark ? 'text-white/75' : 'text-ink-600')} />}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <PromoCta promo={promo} dark={dark} />
          {promo.coupon && <CouponChip code={promo.coupon} dark={dark} />}
        </div>
      </div>
    </div>
  );
}

/** Rotating sale banners for the home page, like the big shopping sites. */
export function PromoCarousel({ promos, className }: { promos: Promotion[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = promos.length;
  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);
  useEffect(() => {
    if (count < 2 || paused) return undefined;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), 7000);
    return () => clearTimeout(t);
  }, [index, count, paused]);
  if (!count) return null;
  const promo = promos[Math.min(index, count - 1)];
  return (
    <div className={cn('relative', className)} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel">
      {/* Slides share one grid cell, so the carousel is always as tall as the current banner. */}
      <div className="grid">
        <AnimatePresence initial={false}>
          <motion.div
            key={promo.id}
            className="col-start-1 row-start-1 min-w-0 touch-pan-y"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            drag={count > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={(_, d) => {
              if (Math.abs(d.offset.x) > 50) setIndex((i) => (i + (d.offset.x < 0 ? 1 : -1) + count) % count);
            }}
          >
            <PromoBanner promo={promo} className="h-full" />
          </motion.div>
        </AnimatePresence>
      </div>
      {count > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1 sm:mt-4">
          <button type="button" onClick={() => setIndex((i) => (i - 1 + count) % count)} className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 hover:bg-mist-100 lg:h-9 lg:w-9" aria-label="Previous offer"><ChevronLeft className="h-4 w-4" /></button>
          {promos.map((p, i) => (
            <button key={p.id} type="button" onClick={() => setIndex(i)} className="group grid h-11 min-w-[32px] place-items-center lg:h-9" aria-label={`Offer ${i + 1}`} aria-current={i === index}>
              <span className={cn('h-2 rounded-full transition-all', i === index ? 'w-8 bg-ink-900' : 'w-2 bg-ink-900/25 group-hover:bg-ink-900/40')} />
            </button>
          ))}
          <button type="button" onClick={() => setIndex((i) => (i + 1) % count)} className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 hover:bg-mist-100 lg:h-9 lg:w-9" aria-label="Next offer"><ChevronRight className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

/** Popup offer: once per visit, a few seconds after arriving. Never on the estimator or a customer's private page. */
export function PromoPopup() {
  const promos = useLivePromos('popup');
  const loc = useLocation();
  const promo = promos.find((p) => !seen(sessionKey('popup', p.id)));
  const [open, setOpen] = useState(false);
  const quiet = ['/estimate', '/cctv-builder', '/q/', '/support', '/privacy', '/terms'].some((p) => loc.pathname.startsWith(p));

  useEffect(() => {
    if (!promo || quiet) return undefined;
    const t = setTimeout(() => setOpen(true), 7000);
    return () => clearTimeout(t);
  }, [promo, quiet]);

  const close = () => {
    if (promo) markSeen(sessionKey('popup', promo.id));
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && promo && !quiet && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4">
          <motion.div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={promo.title}
            className="relative w-full max-w-md overflow-hidden rounded-[32px] bg-white shadow-lift"
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          >
            <div className="relative h-48 overflow-hidden text-white">
              <Media src={promo.image} alt="" eager className="absolute inset-0 h-full w-full" fallback={<div className="surface-dark absolute inset-0" />} />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/40 to-transparent" />
              <div className="relative flex h-full flex-col justify-end p-6">
                {promo.badge && <p className="text-[14px] font-semibold text-flame-300">{promo.badge}</p>}
                <p className="mt-1 text-[28px] sm:text-[30px] font-semibold leading-[1.05] tracking-[-0.035em]">{promo.title}</p>
              </div>
              <button type="button" onClick={close} className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white text-ink-950 shadow-soft hover:bg-mist-100" aria-label="Close offer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              {promo.subtitle && <p className="text-[16px] leading-relaxed text-ink-700">{promo.subtitle}</p>}
              {promo.countdown && <Countdown to={promo.endsAt} className="mt-2 block text-sm font-medium text-ink-500" />}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <PromoLink promo={promo} onClick={close} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-flame-500 px-5 font-medium text-ink-950 transition hover:bg-flame-400">
                  {promo.ctaLabel || 'See offer'}
                </PromoLink>
                {promo.coupon && <CouponChip code={promo.coupon} />}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
