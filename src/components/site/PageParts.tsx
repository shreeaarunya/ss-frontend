// Pieces shared by the inner pages: feature lists, the package list for phones, photos of the team
// at work, and what people see after sending a form.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import type { Package } from '@/types';
import { estimateAllTiers } from '@/lib/pricing/engine';
import { usePricing } from '@/lib/hooks';
import { cn, formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';

/** Points with an icon: one joined list on phones, cards side by side on wider screens. */
export function FeatureGrid({ items, className }: { items: { icon: LucideIcon; title: string; text: string }[]; className?: string }) {
  return (
    <ul className={cn('divide-y divide-ink-900/[0.07] overflow-hidden rounded-[24px] bg-white shadow-soft ring-1 ring-ink-900/[0.06] sm:grid sm:grid-cols-2 sm:gap-5 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:bg-transparent sm:shadow-none sm:ring-0 lg:grid-cols-3', className)}>
      {items.map((o) => (
        <li key={o.title} className="flex gap-4 p-5 sm:block sm:rounded-[28px] sm:bg-white sm:p-7 sm:shadow-soft sm:ring-1 sm:ring-ink-900/[0.06]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-flame-50 ring-1 ring-flame-200 sm:h-12 sm:w-12">
            <o.icon className="h-[22px] w-[22px] text-flame-700 sm:h-6 sm:w-6" strokeWidth={1.7} />
          </span>
          <div className="min-w-0 sm:mt-5">
            <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.015em] text-ink-950 sm:text-[19px] sm:tracking-[-0.02em]">{o.title}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-500 sm:mt-2">{o.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Packages as a list to scan with a thumb. Tapping one shows what is in it. */
export function PackageRows({ items, className }: { items: Package[]; className?: string }) {
  const ctx = usePricing();
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  const priced = useMemo(() => items.map((p) => ({ p, e: estimateAllTiers(p.input, ctx)[p.input.tier] })), [items, ctx]);
  return (
    <ul className={cn('space-y-3', className)}>
      {priced.map(({ p, e }) => {
        const isOpen = open === p.id;
        return (
          <li key={p.id} className={cn('overflow-hidden rounded-[24px] bg-white shadow-soft ring-1 transition', isOpen ? 'ring-ink-900/15' : 'ring-ink-900/[0.06]')}>
            <button type="button" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} className="flex w-full items-start gap-3 p-5 text-left">
              <span className="min-w-0 flex-1">
                {p.badge && <span className="mb-2 inline-flex rounded-full bg-flame-100 px-2.5 py-0.5 text-[12px] font-semibold text-flame-800">{p.badge}</span>}
                <span className="block text-[19px] font-semibold leading-tight tracking-[-0.025em] text-ink-950">{p.name}</span>
                <span className="mt-1.5 block text-[14px] leading-snug text-ink-500">{p.tagline}</span>
                <span className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-[22px] font-semibold leading-none tracking-[-0.035em] text-ink-950 tabular-nums">{formatINR(e.low)}</span>
                  <span className="text-[13px] text-ink-500">onwards, with GST</span>
                </span>
              </span>
              <span className={cn('mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full transition', isOpen ? 'rotate-180 bg-ink-900 text-white' : 'bg-mist-100 text-ink-700')}><ChevronDown className="h-[18px] w-[18px]" /></span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                  <div className="mx-5 border-t border-ink-900/[0.07] pb-5 pt-4">
                    <ul className="space-y-2.5 text-[15px] text-ink-700">
                      {e.highlights.slice(0, 5).map((h) => (
                        <li key={h} className="flex gap-2.5"><Check className="mt-[3px] h-4 w-4 shrink-0 text-flame-600" strokeWidth={2.75} />{h}</li>
                      ))}
                    </ul>
                    <div className="mt-5 grid grid-cols-2 gap-2">
                      <Button variant="outline" size="lg" className="!px-3" onClick={() => navigate(`/estimate?service=${p.service}`, { state: { input: p.input, step: 2 } })}>Customise</Button>
                      <Button size="lg" className="!px-3" onClick={() => navigate(`/estimate?service=${p.service}`, { state: { input: p.input, step: 4, packageName: p.name } })}>Get this</Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}

/** One of our own photos with a line on what is happening in it. */
export function JobPhoto({ src, caption, className, sizes = '(min-width: 1024px) 420px, 90vw' }: { src: string; caption: string; className?: string; sizes?: string }) {
  return (
    <figure className={cn('relative aspect-[4/5] overflow-hidden rounded-[24px] bg-ink-900 shadow-soft sm:rounded-[28px]', className)}>
      <Media src={src} alt={caption} sizes={sizes} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-5 pt-16">
        <figcaption className="text-[17px] font-semibold leading-snug tracking-[-0.015em] text-white">{caption}</figcaption>
      </div>
    </figure>
  );
}

/** What people see after sending a form: a clear yes, the reference and what happens next. */
export function SentCard({ title, text, children }: { title: string; text: ReactNode; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // The form it replaces is much taller, so on a phone this could end up above or below the screen.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, []);
  return (
    <div ref={ref} role="status" className="py-6 text-center sm:py-10">
      <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 14, stiffness: 220 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-600 text-white shadow-soft ring-8 ring-emerald-50">
        <Check className="h-8 w-8" strokeWidth={2.75} />
      </motion.span>
      <h2 className="title-3 mt-6 text-ink-950">{title}</h2>
      <p className="mx-auto mt-2.5 max-w-md text-[16px] leading-relaxed text-ink-600">{text}</p>
      {children && <div className="mt-7 grid gap-2.5 sm:flex sm:flex-wrap sm:justify-center">{children}</div>}
    </div>
  );
}
