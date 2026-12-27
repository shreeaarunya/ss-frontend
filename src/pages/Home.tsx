import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, CalendarCheck, Check, ChevronLeft, ChevronRight, ClipboardList, IndianRupee, MapPin, ShieldCheck, Wrench } from 'lucide-react';
import type { HomeSectionId, Project } from '@/types';
import { useDB } from '@/store/db';
import { usePricing, useTitle } from '@/lib/hooks';
import { cn, formatRange, waLink } from '@/lib/utils';
import { estimate } from '@/lib/pricing/engine';
import { defaultInput } from '@/lib/pricing/defaults';
import { breakdown } from '@/lib/quote';
import { HOW_IT_WORKS, SERVICES } from '@/data/content';
import { PHOTOS, WORK } from '@/data/photos';
import { homeSections } from '@/data/site';
import { ArrowLink, ButtonA, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { PortraitPlaceholder, SoftBackdrop } from '@/components/brand/Art';
import { PromoCarousel, useLivePromos } from '@/components/site/Promo';
import { BuilderBand } from '@/components/site/BuilderBand';
import { CountUp, CtaBand, FaqList, Marquee, PackageCard, ProjectCard, ProjectLightbox, QuickEstimate, Reveal, TestimonialCard } from '@/components/site/SiteBits';
import { SectionHeading } from '@/components/layout/SiteLayout';

const EASE = [0.22, 1, 0.36, 1] as const;

// ---- hero ---------------------------------------------------------------------------

function HeroEstimateCard() {
  const ctx = usePricing();
  const e = useMemo(() => estimate(defaultInput('cctv'), ctx), [ctx]);
  const groups = breakdown(e.lines);
  const colors: Record<string, string> = { equipment: 'bg-ink-900', materials: 'bg-flame-500', labour: 'bg-ink-300', travel: 'bg-mist-300', other: 'bg-mist-300' };
  return (
    <div className="w-[270px] rounded-3xl bg-white/95 p-5 shadow-float ring-1 ring-ink-900/5 backdrop-blur">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-ink-500">Instant estimate</p>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Live</span>
      </div>
      <p className="mt-1 text-[15px] font-semibold text-ink-950">{e.summary}, house</p>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.035em] text-ink-950 tabular-nums">{formatRange(e.low, e.high)}</p>
      <div className="mt-4 flex h-2 gap-[3px] overflow-hidden rounded-full">
        {groups.map((g) => <span key={g.id} className={cn('h-full rounded-full', colors[g.id])} style={{ width: `${(g.amount / Math.max(e.subtotal, 1)) * 100}%` }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-600">
        {groups.map((g) => (
          <span key={g.id} className="inline-flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', colors[g.id])} />{g.label.split(' ')[0]}</span>
        ))}
      </div>
    </div>
  );
}

function Hero() {
  const home = useDB((s) => s.site.home);
  const whatsapp = useDB((s) => s.settings.whatsapp);
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const words = (t: string) => t.split(' ');
  return (
    <section ref={ref} className="relative overflow-hidden">
      <SoftBackdrop />
      <div className="container-wide relative grid items-center gap-14 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:pb-24">
        <div>
          <motion.p className="eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
            {home.eyebrow}
          </motion.p>
          <h1 className="title-xl mt-6 text-ink-950">
            <span className="block">
              {words(home.title).map((w, i) => (
                <motion.span key={i} className="mr-[0.22em] inline-block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE }}>
                  {w}
                </motion.span>
              ))}
            </span>
            <motion.em className="accent block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.35, ease: EASE }}>
              {home.titleAccent}
            </motion.em>
          </h1>
          <motion.p className="lede mt-7 max-w-xl text-ink-600" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.55 }}>
            {home.text}
          </motion.p>
          <motion.div className="mt-9 flex flex-wrap gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.7, ease: EASE }}>
            <ButtonLink to="/estimate" variant="accent" size="xl" iconRight={<ArrowRight className="h-4 w-4 transition group-hover/btn:translate-x-0.5" />}>{home.primaryCta}</ButtonLink>
            <ButtonA href={waLink(whatsapp, 'Hi Sutar Solutions, I need help with ')} variant="outline" size="xl" icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>{home.secondaryCta}</ButtonA>
          </motion.div>
          <motion.ul className="mt-12 grid max-w-xl grid-cols-3 gap-4 border-t border-ink-900/10 pt-7" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.9 }}>
            {home.stats.slice(0, 3).map((st, i) => (
              <li key={st.label + i}>
                <p className="text-[clamp(1.5rem,2.4vw,2rem)] font-semibold leading-none tracking-[-0.035em] text-ink-950">{st.value}</p>
                <p className="mt-2 text-[13px] leading-snug text-ink-500">{st.label}</p>
              </li>
            ))}
          </motion.ul>
        </div>

        <div className="relative mx-auto w-full max-w-[540px] lg:mx-0 lg:ml-auto">
          <motion.div style={{ y: imgY }} className="relative aspect-[4/5] overflow-hidden rounded-[40px] bg-ink-900 shadow-lift" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: EASE }}>
            <Media
              src={home.image}
              alt="A home in Goa secured by Sutar Solutions"
              eager
              className="absolute inset-0 h-full w-full"
              imgClassName="animate-ken-burns"
              fallback={<img src={PHOTOS.heroVilla} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-950/50 to-transparent" />
          </motion.div>
          <motion.div className="absolute -left-3 bottom-8 sm:-left-12" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.8, ease: EASE }}>
            <div className="animate-float-y">
              <HeroEstimateCard />
            </div>
          </motion.div>
          <motion.div className="absolute -right-2 top-8 sm:-right-8" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 1, ease: EASE }}>
            <div className="animate-float-y-slow flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-float ring-1 ring-ink-900/5 backdrop-blur">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 text-white"><ShieldCheck className="h-5 w-5" /></span>
              <span>
                <span className="block text-[14px] font-semibold text-ink-950">Trusted since 2017</span>
                <span className="block text-[12px] text-ink-500">Homes and businesses in Goa</span>
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  return (
    <div className="border-y border-ink-900/[0.07] bg-white/60 py-5">
      <Marquee
        className="text-[15px] font-medium text-ink-600"
        items={['CCTV installation', 'IP and HD cameras', 'New wiring', 'Rewiring', 'Inverters and batteries', 'Video door phones', 'Access control', 'Biometric attendance', 'Boom barriers', 'EPABX', 'Annual maintenance']}
      />
    </div>
  );
}

// ---- sections ---------------------------------------------------------------------

function ServicesSection() {
  const content = useDB((s) => s.site.services);
  return (
    <section className="container-wide section">
      <SectionHeading align="center" eyebrow="What we do" title="Three trades." accent="One trusted team." text="Cameras, wiring and security systems, planned together, installed neatly and supported for years." />
      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {SERVICES.map((sv, i) => (
          <Reveal key={sv.id} delay={i * 0.08}>
            <article className="card group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
              <div className="relative aspect-[4/3] overflow-hidden">
                <Media src={content[sv.id].image} alt={sv.name} className="absolute inset-0 h-full w-full" imgClassName="transition duration-700 ease-out group-hover:scale-[1.05]" fallback={<div className="absolute inset-0 grid place-items-center bg-mist-100"><sv.icon className="h-10 w-10 text-flame-600" strokeWidth={1.5} /></div>} />
                <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-ink-800 backdrop-blur">
                  <sv.icon className="h-3.5 w-3.5 text-flame-600" />
                  {sv.name}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-7">
                <h3 className="title-3 text-ink-950">{content[sv.id].headline}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-500">{content[sv.id].text}</p>
                <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-7">
                  <ButtonLink to={`/estimate?service=${sv.id}`} size="md">Get a price</ButtonLink>
                  <ArrowLink to={`/services/${sv.id}`}>Learn more</ArrowLink>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function EstimateSection() {
  return (
    <section className="container-wide pb-4">
      <div className="relative overflow-hidden rounded-[40px] bg-mist-100 px-6 py-14 sm:px-12 sm:py-20 lg:px-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-flame-200/50 blur-[90px]" aria-hidden />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,460px)]">
          <Reveal>
            <SectionHeading eyebrow="Instant price" title="Know the price" accent="before we visit." text="Pick a service, your property and what you need. You see every camera, metre of cable and hour of labour, itemised, with GST." />
            <ul className="mt-8 space-y-3.5 text-[16px] text-ink-800">
              {['Built from our current rates', 'Wiring, fittings and labour included', 'Three options, from essential to premium', 'No sign-up to see your price'].map((t) => (
                <li key={t} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-flame-500 text-ink-950"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
            <ArrowLink to="/estimate" className="mt-9">Open the full estimator</ArrowLink>
          </Reveal>
          <Reveal delay={0.1}>
            <QuickEstimate />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function StorySection() {
  const home = useDB((s) => s.site.home);
  return (
    <section className="section">
      <div className="container-wide">
        <div className="surface-dark relative overflow-hidden rounded-[40px] px-6 py-14 sm:px-12 sm:py-20 lg:px-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <Reveal>
              <p className="eyebrow-dark">Our story</p>
              <p className="title-2 mt-5 text-white">{home.statement}</p>
              <p className="lede mt-6 max-w-xl text-white/75">{home.statementSub}</p>
              <ArrowLink to="/about" light className="mt-8">Read our story</ArrowLink>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] ring-1 ring-white/10">
                <img src={PHOTOS.electrician} alt="Electrical work in progress" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              </div>
            </Reveal>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 border-t border-white/15 pt-10 lg:grid-cols-4">
            {home.stats.map((st, i) => (
              <Reveal key={st.label + i} delay={i * 0.06}>
                <CountUp value={st.value} className="block whitespace-nowrap text-[clamp(2.2rem,4.5vw,3.4rem)] font-semibold leading-none tracking-[-0.04em] text-white" />
                <p className="mt-3 text-[15px] text-white/70">{st.label}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function WorkSection() {
  const projects = useDB((s) => s.projects);
  const list = useMemo(() => projects.filter((p) => p.published).sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.date.localeCompare(a.date)).slice(0, 8), [projects]);
  const rail = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const scroll = (dir: number) => rail.current?.scrollBy({ left: dir * Math.min(440, rail.current.clientWidth * 0.8), behavior: 'smooth' });
  if (!list.length) return null;
  return (
    <section className="section overflow-hidden">
      <div className="container-wide flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <SectionHeading eyebrow="Recent work" title="Built across" accent="Goa." text="Homes, shops, schools and offices. Tap a job to see the photos." />
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scroll(-1)} className="grid h-12 w-12 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 transition hover:bg-mist-100" aria-label="Scroll back"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => scroll(1)} className="grid h-12 w-12 place-items-center rounded-full bg-ink-900 text-white shadow-soft transition hover:bg-ink-800" aria-label="Scroll on"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div ref={rail} className="scrollbar-none mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-5 pb-6 sm:px-8 xl:px-[max(2rem,calc((100vw-1360px)/2+2rem))]">
        {list.map((p) => (
          <div key={p.id} className="w-[80vw] shrink-0 snap-start sm:w-[380px]">
            <ProjectCard project={p} tall onOpen={() => setOpen(p)} />
          </div>
        ))}
        <div className="grid w-[60vw] shrink-0 snap-start place-items-center rounded-[28px] border border-dashed border-ink-900/15 bg-white/60 sm:w-[300px]">
          <ArrowLink to="/work">See all work</ArrowLink>
        </div>
      </div>
      <ProjectLightbox project={open} onClose={() => setOpen(null)} />
    </section>
  );
}

function BuilderSection() {
  return (
    <section className="container-wide pb-20 sm:pb-28">
      <BuilderBand image={WORK.cableRoofline} />
    </section>
  );
}

const STEP_ICONS = [ClipboardList, IndianRupee, CalendarCheck, Wrench];

function ProcessSection() {
  return (
    <section className="bg-white">
      <div className="container-wide section">
        <SectionHeading align="center" eyebrow="How it works" title="Price first." accent="No surprises later." />
        <ol className="relative mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <span className="absolute left-[12%] right-[12%] top-7 hidden h-px bg-gradient-to-r from-transparent via-ink-900/15 to-transparent lg:block" aria-hidden />
          {HOW_IT_WORKS.map((st, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <Reveal key={st.title} delay={i * 0.08}>
                <li className="relative flex h-full flex-col items-center rounded-[28px] bg-mist-50 p-8 text-center ring-1 ring-ink-900/[0.06]">
                  <span className="relative grid h-14 w-14 place-items-center rounded-full bg-ink-900 text-white shadow-soft">
                    <Icon className="h-6 w-6" strokeWidth={1.7} />
                    <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-flame-500 text-[12px] font-bold text-ink-950">{i + 1}</span>
                  </span>
                  <p className="mt-6 text-[19px] font-semibold tracking-[-0.02em] text-ink-950">{st.title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{st.text}</p>
                </li>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function PackagesSection() {
  const packages = useDB((s) => s.packages);
  const list = useMemo(() => packages.filter((p) => p.active).slice(0, 3), [packages]);
  if (!list.length) return null;
  return (
    <section className="container-wide section">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <SectionHeading eyebrow="Ready packages" title="Popular setups," accent="priced upfront." text="Start from a package and change anything. Prices include equipment, wiring, labour and GST." />
        <ArrowLink to="/offers">All offers and packages</ArrowLink>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {list.map((p, i) => (
          <Reveal key={p.id} delay={i * 0.08}>
            <PackageCard pkg={p} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function FounderSection() {
  const about = useDB((s) => s.site.about);
  const owner = useDB((s) => s.settings.ownerName);
  const business = useDB((s) => s.settings.businessName);
  const initials = owner.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <section className="container-wide pb-20 sm:pb-28">
      <div className="card grid items-center gap-10 overflow-hidden p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:p-14">
        <Reveal>
          <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-ink-900">
            <Media src={about.photo} alt={owner} className="absolute inset-0 h-full w-full" fallback={<PortraitPlaceholder initials={initials} className="absolute inset-0" />} />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="eyebrow">The founder</p>
          <blockquote className="mt-6 font-serif text-[clamp(1.9rem,3.2vw,2.75rem)] leading-[1.15] text-ink-950">
            <span className="text-flame-600">“</span>{about.quote}<span className="text-flame-600">”</span>
          </blockquote>
          <p className="mt-7 text-[17px] leading-relaxed text-ink-600">{about.story[0]}</p>
          <div className="mt-8 flex items-center gap-4">
            <span className="h-px w-10 bg-flame-500" />
            <span>
              <span className="block text-[17px] font-semibold text-ink-950">{owner}</span>
              <span className="block text-[14px] text-ink-500">Founder, {business}</span>
            </span>
          </div>
          <ArrowLink to="/about" className="mt-8">Read our story</ArrowLink>
        </Reveal>
      </div>
    </section>
  );
}

function ReviewsSection() {
  const testimonials = useDB((s) => s.testimonials);
  const list = useMemo(() => testimonials.filter((t) => t.published).slice(0, 3), [testimonials]);
  if (!list.length) return null;
  return (
    <section className="bg-mist-100">
      <div className="container-wide section">
        <SectionHeading align="center" eyebrow="Customers" title="Trusted by" accent="neighbours." text="Most of our work comes from people recommending us to their friends and family." />
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {list.map((t, i) => (
            <Reveal key={t.id} delay={i * 0.08}>
              <TestimonialCard t={t} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  const faqs = useDB((s) => s.faqs);
  const areas = useDB((s) => s.areas);
  const general = useMemo(() => faqs.filter((f) => f.category === 'General').slice(0, 4), [faqs]);
  const north = areas.filter((a) => a.district === 'North Goa');
  const south = areas.filter((a) => a.district === 'South Goa');
  return (
    <section className="container-wide section">
      <div className="grid gap-14 lg:grid-cols-[0.85fr_1.15fr]">
        <Reveal>
          <SectionHeading eyebrow="Where we work" title="Serving all of" accent="Goa." />
          {[['North Goa', north], ['South Goa', south]].map(([label, list]) => (
            <div key={label as string} className="mt-8">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-900"><MapPin className="h-4 w-4 text-flame-600" />{label as string}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(list as typeof areas).map((a) => <span key={a.name} className="rounded-full bg-white px-3 py-1.5 text-[13px] text-ink-700 ring-1 ring-ink-900/[0.08]">{a.name}</span>)}
              </div>
            </div>
          ))}
        </Reveal>
        <Reveal delay={0.08}>
          <FaqList items={general} />
          <ArrowLink to="/faq" className="mt-8">More questions</ArrowLink>
        </Reveal>
      </div>
    </section>
  );
}

const SECTION: Record<HomeSectionId, () => ReactNode> = {
  estimate: () => <EstimateSection />,
  builder: () => <BuilderSection />,
  services: () => <ServicesSection />,
  story: () => <StorySection />,
  work: () => <WorkSection />,
  process: () => <ProcessSection />,
  packages: () => <PackagesSection />,
  founder: () => <FounderSection />,
  reviews: () => <ReviewsSection />,
  faq: () => <FaqSection />,
  cta: () => <CtaBand />,
};

export default function Home() {
  useTitle('');
  const sections = useDB((s) => s.site.home.sections);
  const promos = useLivePromos('hero');
  return (
    <>
      <Hero />
      <TrustStrip />
      {promos.length > 0 && (
        <section className="container-wide pt-14 sm:pt-20">
          <PromoCarousel promos={promos} />
        </section>
      )}
      {homeSections(sections).filter((s) => s.visible && SECTION[s.id]).map((s) => <Fragment key={s.id}>{SECTION[s.id]()}</Fragment>)}
    </>
  );
}
