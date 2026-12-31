import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useInView } from 'framer-motion';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Images, Plus, Star, X } from 'lucide-react';
import type { EstimateInput, Faq, Package, Project, PropertyType, SecuritySystem, ServiceId, Testimonial, ElectricalJob } from '@/types';
import { estimateAllTiers } from '@/lib/pricing/engine';
import { defaultInput, PROPERTY_TYPES, SERVICE_NAMES, suggestCameras, suggestPoints } from '@/lib/pricing/defaults';
import { usePricing } from '@/lib/hooks';
import { cn, formatINR, formatRange } from '@/lib/utils';
import { AnimatedINR } from '@/components/ui/Feedback';
import { Chip, Segmented, Stepper } from '@/components/ui/Controls';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { PropertyArt } from '@/components/brand/Brand';
import { SoftBackdrop, WorkPlaceholder } from '@/components/brand/Art';
import { SERVICE_BY_ID } from '@/data/content';
import { PHOTOS } from '@/data/photos';
import { useDB } from '@/store/db';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Content rises gently into place, starting just before it scrolls into view so nothing ever looks empty. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px 12% 0px' }} transition={{ duration: 0.6, delay, ease: EASE }}>
      {children}
    </motion.div>
  );
}

/** A number that counts up once it is visible. Years, hours such as "9–6" and words show as they are. */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const match = /^(\D*)(\d+)([+%]?)$/.exec(value.trim());
  const target = match ? Number(match[2]) : 0;
  const [shown, setShown] = useState(match && target > 1000 ? target : 0);
  useEffect(() => {
    if (!inView || !match || target > 1000) return undefined;
    const c = animate(0, target, { duration: 1.2, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, target]);
  return (
    <span ref={ref} className={className}>
      {match ? `${match[1]}${shown}${match[3]}` : value}
    </span>
  );
}

/** A slow, endless line of words. */
export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = (
    <div className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((t) => (
        <span key={t} className="flex items-center gap-10 whitespace-nowrap">
          <span>{t}</span>
          <span className="h-1.5 w-1.5 rounded-full bg-flame-500" aria-hidden />
        </span>
      ))}
    </div>
  );
  return (
    <div className={cn('mask-fade-x flex overflow-hidden', className)} aria-label={items.join(', ')}>
      <div className="flex animate-marquee" aria-hidden>
        {row}
        {row}
      </div>
    </div>
  );
}

// ---- quick estimate -------------------------------------------------------------

const QUICK_TYPES: PropertyType[] = ['flat', 'house', 'shop', 'office'];
const QUICK_JOBS: { id: ElectricalJob; label: string }[] = [
  { id: 'wiring', label: 'New wiring' },
  { id: 'rewiring', label: 'Rewiring' },
  { id: 'inverter', label: 'Inverter' },
  { id: 'testing', label: 'Safety test' },
];
const QUICK_SYSTEMS: { id: SecuritySystem; label: string }[] = [
  { id: 'alarm', label: 'Alarm' },
  { id: 'vdp', label: 'Video door phone' },
  { id: 'access', label: 'Access control' },
  { id: 'epabx', label: 'EPABX' },
];

export function QuickEstimate({ className }: { className?: string }) {
  const ctx = usePricing();
  const tiers = useDB((s) => s.estimator.tiers);
  const navigate = useNavigate();
  const [service, setService] = useState<ServiceId>('cctv');
  const [type, setType] = useState<PropertyType>('house');
  const [cams, setCams] = useState(4);
  const [job, setJob] = useState<ElectricalJob>('wiring');
  const [systems, setSystems] = useState<SecuritySystem[]>(['alarm', 'vdp']);

  const input = useMemo<EstimateInput>(() => {
    const i = defaultInput(service);
    i.property = { ...i.property, type, size: 'm' };
    if (service === 'cctv') {
      const sug = suggestCameras(i.property);
      const outdoor = Math.min(cams, Math.max(1, Math.round((cams * sug.outdoor) / Math.max(1, sug.indoor + sug.outdoor))));
      i.cctv = { ...i.cctv, indoor: cams - outdoor, outdoor };
    }
    if (service === 'electrical') i.electrical = { ...i.electrical, job, points: suggestPoints(i.property) };
    if (service === 'security') i.security = { ...i.security, systems: systems.length ? systems : ['alarm'] };
    return i;
  }, [service, type, cams, job, systems]);

  const all = useMemo(() => estimateAllTiers(input, ctx), [input, ctx]);
  const main = all.better;

  return (
    <div className={cn('card p-5 sm:p-8', className)}>
      <div className="flex items-center justify-between">
        <p className="text-[18px] font-semibold tracking-[-0.02em] text-ink-950">Instant price</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[13px] font-medium text-emerald-800">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-emerald-500" />
          Live rates
        </span>
      </div>
      <Segmented className="mt-5" full ariaLabel="Service" value={service} onChange={setService} options={[{ value: 'cctv', label: 'CCTV' }, { value: 'electrical', label: 'Electrical' }, { value: 'security', label: 'Security' }]} />
      <div className="mt-5 grid grid-cols-4 gap-2">
        {QUICK_TYPES.map((t) => {
          const label = PROPERTY_TYPES.find((p) => p.id === t)!.label.split(' /')[0];
          return (
            <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t} className={cn('flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-[13px] font-medium transition', type === t ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-900/10 bg-white text-ink-600 hover:border-ink-900/25')}>
              <PropertyArt type={t} className="h-7 w-7" />
              {label}
            </button>
          );
        })}
      </div>
      <div className="mt-4 min-h-[64px]">
        {service === 'cctv' && (
          <div className="flex items-center justify-between rounded-2xl bg-mist-100 px-4 py-3">
            <div>
              <p className="font-medium text-ink-950">Cameras</p>
              <p className="text-[13px] text-ink-500">Indoor and outdoor</p>
            </div>
            <Stepper value={cams} onChange={setCams} min={1} max={32} label="cameras" />
          </div>
        )}
        {service === 'electrical' && (
          <div className="flex flex-wrap gap-2">
            {QUICK_JOBS.map((j) => <Chip key={j.id} active={job === j.id} onClick={() => setJob(j.id)}>{j.label}</Chip>)}
          </div>
        )}
        {service === 'security' && (
          <div className="flex flex-wrap gap-2">
            {QUICK_SYSTEMS.map((s) => (
              <Chip key={s.id} active={systems.includes(s.id)} onClick={() => setSystems((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))}>
                {systems.includes(s.id) && <Check className="h-3.5 w-3.5" />}
                {s.label}
              </Chip>
            ))}
          </div>
        )}
      </div>
      <div className="mt-5 rounded-2xl bg-ink-900 p-5 text-white">
        <p className="text-[13px] font-medium text-white/75">{tiers.better.name} option · incl. GST, wiring and labour</p>
        <p className="mt-2 whitespace-nowrap text-[clamp(1.55rem,7.4vw,2.4rem)] lg:text-[clamp(1.85rem,3.6vw,2.4rem)] font-semibold leading-none tracking-[-0.04em] tabular-nums">
          <AnimatedINR value={main.low} /> <span className="text-white/40">–</span> <AnimatedINR value={main.high} />
        </p>
        <p className="mt-2.5 text-[13px] leading-snug text-white/70">
          {tiers.good.name} from {formatINR(all.good.low)} · {tiers.best.name} up to {formatINR(all.best.high)}
        </p>
      </div>
      <Button variant="accent" full size="lg" className="mt-4" iconRight={<ArrowRight className="h-4 w-4 transition group-hover/btn:translate-x-0.5" />} onClick={() => navigate(`/estimate?service=${service}`, { state: { input } })}>
        See the full breakdown
      </Button>
    </div>
  );
}

// ---- cards -----------------------------------------------------------------------

export function PackageCard({ pkg }: { pkg: Package }) {
  const ctx = usePricing();
  const navigate = useNavigate();
  const all = useMemo(() => estimateAllTiers(pkg.input, ctx), [pkg.input, ctx]);
  const e = all[pkg.input.tier];
  return (
    <div className="card group relative flex h-full flex-col p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-ink-50 px-3 py-1 text-[13px] font-medium text-ink-700">{SERVICE_NAMES[pkg.service]}</span>
        {pkg.badge && <span className="rounded-full bg-flame-100 px-3 py-1 text-[13px] font-semibold text-flame-800">{pkg.badge}</span>}
      </div>
      <h3 className="mt-4 text-[23px] sm:mt-5 sm:text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink-950">{pkg.name}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{pkg.tagline}</p>
      <ul className="mt-5 space-y-2.5 text-[14px] text-ink-700">
        {e.highlights.slice(0, 4).map((h) => (
          <li key={h} className="flex gap-2.5"><span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-flame-100"><Check className="h-2.5 w-2.5 text-flame-700" strokeWidth={3.5} /></span>{h}</li>
        ))}
      </ul>
      <div className="mt-auto pt-6 sm:pt-7">
        <div className="border-t border-ink-900/[0.07] pt-5">
          <p className="text-[13px] text-ink-500">From, incl. GST, wiring and labour</p>
          <p className="mt-1 text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink-950 tabular-nums">{formatINR(e.low)}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="md" className="!px-3" onClick={() => navigate(`/estimate?service=${pkg.service}`, { state: { input: pkg.input, step: 2 } })}>Customise</Button>
          <Button size="md" onClick={() => navigate(`/estimate?service=${pkg.service}`, { state: { input: pkg.input, step: 4, packageName: pkg.name } })}>Get this</Button>
        </div>
      </div>
    </div>
  );
}

export function ProjectCover({ project, className, index = 0, sizes = '(min-width: 1024px) 420px, 90vw' }: { project: Project; className?: string; index?: number; sizes?: string }) {
  return (
    <Media
      src={project.images[index]}
      alt={project.title}
      sizes={sizes}
      className={cn('h-full w-full', className)}
      imgClassName="transition duration-700 ease-out group-hover:scale-[1.05]"
      fallback={<WorkPlaceholder type={project.type} service={project.service} className={className} label="" />}
    />
  );
}

export function ProjectCard({ project, onOpen, tall }: { project: Project; onOpen?: () => void; tall?: boolean }) {
  const hasPhoto = project.images.length > 0;
  return (
    <button type="button" onClick={onOpen} className={cn('group relative block w-full overflow-hidden rounded-[24px] bg-mist-100 text-left shadow-soft sm:rounded-[28px] ring-1 ring-ink-900/5 transition duration-300 hover:-translate-y-1 hover:shadow-lift', tall ? 'aspect-[4/5]' : 'aspect-[4/3]')}>
      <ProjectCover project={project} className="absolute inset-0" />
      {hasPhoto && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/20 to-transparent" />}
      <div className="absolute left-4 top-4 flex gap-1.5">
        {project.sample && <span className="rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-semibold text-ink-800 backdrop-blur">Sample</span>}
        {project.images.length > 1 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-semibold text-ink-800 backdrop-blur"><Images className="h-3 w-3" />{project.images.length}</span>
        )}
      </div>
      <div className={cn('absolute inset-x-0 bottom-0 p-5 sm:p-6', hasPhoto ? 'text-white' : 'text-ink-950')}>
        <p className={cn('text-[13px] font-medium', hasPhoto ? 'text-white/85' : 'text-ink-500')}>{project.area} · {SERVICE_NAMES[project.service]}</p>
        <h3 className="mt-1.5 text-[20px] font-semibold leading-snug tracking-[-0.02em]">{project.title}</h3>
      </div>
    </button>
  );
}

/** Full-screen view of a job: its photos, story and highlights. */
export function ProjectLightbox({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const [i, setI] = useState(0);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    setI(0);
  }, [project?.id]);
  useEffect(() => {
    if (!project) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, Math.max(0, project.images.length - 1)));
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [project]);
  return (
    <AnimatePresence>
      {project && (
        <motion.div role="dialog" aria-modal="true" aria-label={project.title} className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-ink-900/95 text-white backdrop-blur-xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" onClick={onClose} className="fixed right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 grid h-12 w-12 place-items-center rounded-full bg-white text-ink-950 shadow-float hover:bg-mist-100" aria-label="Close" autoFocus>
            <X className="h-5 w-5" />
          </button>
          <div className="container-wide grid gap-7 pb-10 pt-20 lg:grid-cols-[1.6fr_1fr] lg:items-center lg:gap-10 lg:py-24">
            <div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-[24px] bg-ink-800 sm:aspect-[4/3] sm:rounded-[28px]">
                <ProjectCover project={project} index={i} sizes="(min-width: 1024px) 60vw, 100vw" className="absolute inset-0" />
                {project.images.length > 1 && (
                  <>
                    <button type="button" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-950 shadow-soft hover:bg-white disabled:opacity-30" aria-label="Previous photo"><ChevronLeft className="h-5 w-5" /></button>
                    <button type="button" onClick={() => setI((x) => Math.min(project.images.length - 1, x + 1))} disabled={i === project.images.length - 1} className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-950 shadow-soft hover:bg-white disabled:opacity-30" aria-label="Next photo"><ChevronRight className="h-5 w-5" /></button>
                  </>
                )}
              </div>
              {project.images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-none">
                  {project.images.map((src, k) => (
                    <button key={src + k} type="button" onClick={() => setI(k)} className={cn('h-16 w-24 shrink-0 overflow-hidden rounded-xl ring-2 transition', k === i ? 'ring-white' : 'ring-transparent opacity-60 hover:opacity-100')}>
                      <Media src={src} alt="" className="h-full w-full" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="text-[14px] font-medium text-white/70">{project.area} · {SERVICE_NAMES[project.service]}</p>
              <h2 className="title-3 mt-2 text-white">{project.title}</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-white/80 sm:mt-4 sm:text-[17px]">{project.summary}</p>
              <ul className="mt-6 space-y-2.5">
                {project.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 text-[15px] text-white/90"><Check className="mt-0.5 h-4 w-4 shrink-0 text-flame-300" strokeWidth={2.5} />{h}</li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink to={`/estimate?service=${project.service}`} variant="accent" size="lg" className="w-full sm:w-auto" onClick={onClose}>Price a job like this</ButtonLink>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span role="img" className={cn('flex gap-0.5', className)} aria-label={`${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn('h-4 w-4', i < rating ? 'fill-flame-500 text-flame-500' : 'fill-mist-200 text-mist-200')} />
      ))}
    </span>
  );
}

export function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="card flex h-full flex-col p-6 sm:p-8">
      <div className="flex items-center justify-between">
        <Stars rating={t.rating} />
        {t.sample && <span className="rounded-full bg-mist-100 px-2.5 py-0.5 text-[12px] font-medium text-ink-600">Sample review</span>}
      </div>
      <blockquote className="mt-5 flex-1 font-serif text-[22px] leading-[1.32] text-ink-950 sm:mt-6 sm:text-[23px]">“{t.text}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3 border-t border-ink-900/[0.07] pt-5 text-[14px]">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 text-[13px] font-semibold text-white">{t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
        <span>
          <span className="block font-semibold text-ink-950">{t.name}</span>
          <span className="text-ink-500">{t.area} · {SERVICE_BY_ID[t.service].name}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export function FaqList({ items, className }: { items: Faq[]; className?: string }) {
  const [open, setOpen] = useState<string | null>(items[0]?.id ?? null);
  return (
    <div className={cn('space-y-2.5 sm:space-y-3', className)}>
      {items.map((f) => {
        const isOpen = open === f.id;
        return (
          <div key={f.id} className={cn('rounded-[20px] bg-white ring-1 transition sm:rounded-3xl', isOpen ? 'shadow-soft ring-ink-900/10' : 'ring-ink-900/[0.06]')}>
            <button type="button" onClick={() => setOpen(isOpen ? null : f.id)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:gap-6 sm:px-6 sm:py-5">
              <span className="text-[16px] font-semibold leading-snug tracking-[-0.015em] text-ink-950 sm:text-[17px]">{f.q}</span>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full transition duration-300', isOpen ? 'rotate-45 bg-ink-900 text-white' : 'bg-mist-100 text-ink-700')}>
                <Plus className="h-4 w-4" />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                  <p className="max-w-3xl px-5 pb-5 text-[15px] leading-relaxed text-ink-600 sm:px-6 sm:pb-6 sm:text-[16px]">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

export function CtaBand({ title = 'Know your price', accent = 'before anyone visits.', text = 'Answer a few questions and see an itemised estimate with equipment, wiring and labour. Then book a visit at a time that suits you.', image = PHOTOS.villaEntrance }: { title?: string; accent?: string; text?: string; image?: string }) {
  return (
    <section className="container-wide py-12 sm:py-24">
      <div className="relative overflow-hidden rounded-[30px] bg-ink-900 sm:rounded-[36px]">
        <Media src={image} alt="" sizes="(min-width: 1360px) 1300px, 100vw" className="absolute inset-0 h-full w-full" />
        {/* On phones the photo shows at the top and the text sits at the bottom. */}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/75 to-ink-950/10 sm:bg-gradient-to-r sm:from-ink-950/95 sm:via-ink-950/80 sm:to-ink-950/30" />
        <div className="relative max-w-2xl px-6 pb-6 pt-44 sm:px-14 sm:py-24">
          <h2 className="title-1 text-white">
            {title} <em className="accent-light">{accent}</em>
          </h2>
          <p className="lede mt-3 text-white/85 sm:mt-5">{text}</p>
          <div className="mt-6 grid gap-2.5 sm:mt-9 sm:flex sm:flex-wrap sm:gap-3">
            <ButtonLink to="/estimate" variant="accent" size="xl" iconRight={<ArrowRight className="h-4 w-4 transition group-hover/btn:translate-x-0.5" />}>Get an instant price</ButtonLink>
            <ButtonLink to="/contact" size="xl" variant="glass">Talk to us</ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/** `wide` lines the headline up with content that uses the full width, like the photo wall. */
export function PageHero({ eyebrow, title, text, wide, children }: { eyebrow: string; title: ReactNode; text?: string; wide?: boolean; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden">
      <SoftBackdrop />
      <div className={cn(wide ? 'container-wide' : 'container-x', 'relative pb-8 pt-7 sm:pb-16 sm:pt-20')}>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="title-1 mt-4 max-w-4xl text-ink-950 sm:mt-5">{title}</h1>
        {text && <p className="lede mt-4 max-w-2xl text-ink-500 sm:mt-6">{text}</p>}
        {children && <div className="mt-6 sm:mt-9">{children}</div>}
      </div>
    </section>
  );
}

export function RangeText({ low, high, className }: { low: number; high: number; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{formatRange(low, high)}</span>;
}
