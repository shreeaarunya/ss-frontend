import { Fragment, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck, Check, ChevronLeft, ChevronRight, ClipboardList, IndianRupee, MapPin, ShieldCheck, Wrench } from 'lucide-react';
import type { HomeSectionId, Project } from '@/types';
import { useDB } from '@/store/db';
import { usePricing } from '@/lib/hooks';
import { cn, formatRange, waLink } from '@/lib/utils';
import { estimate } from '@/lib/pricing/engine';
import { defaultInput } from '@/lib/pricing/defaults';
import { breakdown } from '@/lib/quote';
import { HOW_IT_WORKS, SERVICES } from '@/data/content';
import { ON_THE_JOB, PHOTOS, WORK } from '@/data/photos';
import { homeSections } from '@/data/site';
import { ArrowLink, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { PortraitPlaceholder } from '@/components/brand/Art';
import { JobPhoto } from '@/components/site/PageParts';
import { HeroButtons, PhotoHero } from '@/components/site/PhotoHero';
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
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Live</span>
      </div>
      <p className="mt-1 text-[15px] font-semibold text-ink-950">{e.summary}, house</p>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.035em] text-ink-950 tabular-nums">{formatRange(e.low, e.high)}</p>
      <div className="mt-4 flex h-2 gap-[3px] overflow-hidden rounded-full">
        {groups.map((g) => <span key={g.id} className={cn('h-full rounded-full', colors[g.id])} style={{ width: `${(g.amount / Math.max(e.subtotal, 1)) * 100}%` }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-ink-600">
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
  return (
    <PhotoHero
      eyebrow={home.eyebrow}
      title={home.title}
      accent={home.titleAccent}
      text={home.text}
      image={home.image}
      alt="A house in Goa lit up at night"
      crop="object-[50%_42%] sm:object-[50%_62%]"
      fallback={<img src={PHOTOS.heroVilla} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      floats={
        <>
          <motion.div className="absolute -left-12 bottom-8" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.5, ease: EASE }}>
            <div className="animate-float-y">
              <HeroEstimateCard />
            </div>
          </motion.div>
          <motion.div className="absolute -right-4 top-8 xl:-right-8" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.7, ease: EASE }}>
            <div className="animate-float-y-slow flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-float ring-1 ring-ink-900/5 backdrop-blur">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 text-white"><ShieldCheck className="h-5 w-5" /></span>
              <span>
                <span className="block text-[14px] font-semibold text-ink-950">Trusted since 2017</span>
                <span className="block text-[12px] text-ink-500">Homes and businesses in Goa</span>
              </span>
            </div>
          </motion.div>
        </>
      }
    >
      <HeroButtons price={home.primaryCta} whatsapp={waLink(whatsapp, 'Hi Sutar Solutions, I need help with ')} label={home.secondaryCta} />
      <ul className="mt-8 grid max-w-xl grid-cols-3 gap-4 border-t border-ink-900/10 pt-6 lg:mt-12 lg:pt-7">
        {home.stats.slice(0, 3).map((st, i) => (
          <li key={st.label + i}>
            <p className="text-[clamp(1.4rem,2.4vw,2rem)] font-semibold leading-none tracking-[-0.035em] text-ink-950">{st.value}</p>
            <p className="mt-1.5 text-[13px] leading-snug text-ink-500">{st.label}</p>
          </li>
        ))}
      </ul>
    </PhotoHero>
  );
}

function TrustStrip() {
  return (
    <div className="border-y border-ink-900/[0.07] bg-white/60 py-3.5 sm:py-5">
      <Marquee
        className="text-[14px] font-medium text-ink-600 sm:text-[15px]"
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
      <Reveal className="swipe-row mt-8 md:mt-14 md:grid md:grid-cols-3 md:gap-6">
        {SERVICES.map((sv) => (
          <article key={sv.id} className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
            <div className="relative aspect-[4/3] overflow-hidden">
              <Media src={content[sv.id].image} alt={sv.name} sizes="(min-width: 768px) 33vw, 84vw" className="absolute inset-0 h-full w-full" imgClassName="transition duration-700 ease-out group-hover:scale-[1.05]" fallback={<div className="absolute inset-0 grid place-items-center bg-mist-100"><sv.icon className="h-10 w-10 text-flame-600" strokeWidth={1.5} /></div>} />
              <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-semibold text-ink-800 backdrop-blur">
                <sv.icon className="h-3.5 w-3.5 text-flame-600" />
                {sv.name}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-5 sm:p-7">
              <h3 className="title-3 text-ink-950">{content[sv.id].headline}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-ink-500">{content[sv.id].text}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-6">
                <ButtonLink to={`/estimate?service=${sv.id}`} size="md">Get a price</ButtonLink>
                <ArrowLink to={`/services/${sv.id}`} className="h-11">Learn more</ArrowLink>
              </div>
            </div>
          </article>
        ))}
      </Reveal>
    </section>
  );
}

function EstimateSection() {
  return (
    <section className="bg-mist-100 py-14 lg:container-wide sm:py-20 lg:bg-transparent lg:py-0 lg:pb-4">
      <div className="relative overflow-hidden px-5 sm:px-8 lg:rounded-[40px] lg:bg-mist-100 lg:px-16 lg:py-20">
        <div className="pointer-events-none absolute -right-24 -top-24 hidden h-80 w-80 rounded-full bg-flame-200/50 blur-[90px] lg:block" aria-hidden />
        <div className="relative mx-auto grid max-w-[620px] items-center gap-7 lg:max-w-none lg:grid-cols-[1fr_minmax(0,460px)] lg:gap-12">
          <Reveal>
            <SectionHeading eyebrow="Instant price" title="Know the price" accent="before we visit." text="Pick a service, your property and what you need. You see every camera, metre of cable and hour of labour, itemised, with GST." />
            <ul className="mt-8 hidden space-y-3.5 text-[16px] text-ink-800 lg:block">
              {['Built from our current rates', 'Wiring, fittings and labour included', 'Three options, from essential to premium', 'No sign-up to see your price'].map((t) => (
                <li key={t} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-flame-500 text-ink-950"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
            <ArrowLink to="/estimate" className="mt-9 hidden lg:inline-flex">Open the full estimator</ArrowLink>
          </Reveal>
          <Reveal delay={0.05}>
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
        <div className="surface-dark relative overflow-hidden rounded-[30px] px-6 py-10 sm:rounded-[40px] sm:px-12 sm:py-20 lg:px-16">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <Reveal>
              <p className="eyebrow-dark">Our story</p>
              <p className="title-2 mt-4 text-white sm:mt-5">{home.statement}</p>
              <p className="lede mt-4 max-w-xl text-white/75 sm:mt-6">{home.statementSub}</p>
              <ArrowLink to="/about" light className="mt-4 h-11 sm:mt-6">Read our story</ArrowLink>
            </Reveal>
            <Reveal delay={0.05} className="hidden sm:block">
              <Media src={PHOTOS.electrician} alt="Electrical work in progress" sizes="(min-width: 1024px) 40vw, 80vw" className="aspect-[5/4] rounded-[28px] ring-1 ring-white/10" />
            </Reveal>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-7 border-t border-white/15 pt-7 sm:mt-14 sm:gap-y-10 sm:pt-10 lg:grid-cols-4">
            {home.stats.map((st, i) => (
              <div key={st.label + i}>
                <CountUp value={st.value} className="block whitespace-nowrap text-[clamp(1.9rem,4.5vw,3.4rem)] font-semibold leading-none tracking-[-0.04em] text-white" />
                <p className="mt-2 text-[14px] leading-snug text-white/70 sm:mt-3 sm:text-[15px]">{st.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Finished jobs. Until the owner adds some, his real photos from the site. */
function WorkSection() {
  const projects = useDB((s) => s.projects);
  const list = useMemo(() => projects.filter((p) => p.published).sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || b.date.localeCompare(a.date)).slice(0, 8), [projects]);
  const rail = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const scroll = (dir: number) => rail.current?.scrollBy({ left: dir * Math.min(440, rail.current.clientWidth * 0.8), behavior: 'smooth' });
  const card = 'w-[78vw] max-w-[320px] shrink-0 snap-start sm:w-[380px] sm:max-w-none';
  return (
    <section className="section overflow-hidden">
      <div className="container-wide flex items-end justify-between gap-6">
        {list.length ? (
          <SectionHeading eyebrow="Recent work" title="Built across" accent="Goa." text="Homes, shops, schools and offices. Tap a job to see the photos." />
        ) : (
          <SectionHeading eyebrow="On the job" title="Neat work," accent="done with care." text="Our own team at work on homes across Goa." />
        )}
        <div className="hidden items-center gap-2 sm:flex">
          <button type="button" onClick={() => scroll(-1)} className="grid h-12 w-12 place-items-center rounded-full bg-white text-ink-900 shadow-soft ring-1 ring-ink-900/10 transition hover:bg-mist-100" aria-label="Scroll back"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => scroll(1)} className="grid h-12 w-12 place-items-center rounded-full bg-ink-900 text-white shadow-soft transition hover:bg-ink-800" aria-label="Scroll on"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div ref={rail} className="scrollbar-none mt-7 flex snap-x snap-mandatory scroll-px-5 gap-3.5 overflow-x-auto overscroll-x-contain px-5 pb-6 sm:mt-12 sm:scroll-px-8 sm:gap-5 sm:px-8 xl:scroll-px-[max(2rem,calc((100vw-1360px)/2+2rem))] xl:px-[max(2rem,calc((100vw-1360px)/2+2rem))]">
        {list.map((p) => (
          <div key={p.id} className={card}>
            <ProjectCard project={p} tall onOpen={() => setOpen(p)} />
          </div>
        ))}
        {!list.length &&
          ON_THE_JOB.map((x) => (
            <JobPhoto key={x.src} {...x} className={card} sizes="(min-width: 640px) 380px, 78vw" />
          ))}
        <div className="grid w-[56vw] max-w-[300px] shrink-0 snap-start place-items-center rounded-[24px] border border-dashed border-ink-900/20 bg-white/60 sm:rounded-[28px]">
          <ArrowLink to={list.length ? '/work' : '/about'} className="h-11">{list.length ? 'See all work' : 'Meet the team'}</ArrowLink>
        </div>
      </div>
      <ProjectLightbox project={open} onClose={() => setOpen(null)} />
    </section>
  );
}

function BuilderSection() {
  return (
    <section className="container-wide pt-14 sm:pt-20 lg:pt-24">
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
        <ol className="relative mt-8 md:mt-16 md:grid md:grid-cols-2 md:gap-6 lg:grid-cols-4">
          <span className="absolute left-[12%] right-[12%] top-7 hidden h-px bg-gradient-to-r from-transparent via-ink-900/15 to-transparent lg:block" aria-hidden />
          {HOW_IT_WORKS.map((st, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <li key={st.title} className="relative flex gap-4 pb-7 last:pb-0 md:flex-col md:items-center md:gap-0 md:rounded-[28px] md:bg-mist-50 md:p-8 md:text-center md:ring-1 md:ring-ink-900/[0.06] md:last:pb-8">
                {/* On phones a line joins the steps. */}
                {i < HOW_IT_WORKS.length - 1 && <span className="absolute bottom-0 left-6 top-12 w-px bg-ink-900/12 md:hidden" aria-hidden />}
                <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink-900 text-white shadow-soft md:h-14 md:w-14">
                  <Icon className="h-[22px] w-[22px] md:h-6 md:w-6" strokeWidth={1.7} />
                  <span className="absolute -right-1 -top-1 grid h-[22px] w-[22px] place-items-center rounded-full bg-flame-500 text-[12px] font-bold text-ink-950">{i + 1}</span>
                </span>
                <div className="min-w-0 pt-0.5 md:pt-6">
                  <p className="text-[18px] font-semibold tracking-[-0.02em] text-ink-950 md:text-[19px]">{st.title}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-500 md:mt-2">{st.text}</p>
                </div>
              </li>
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
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-6">
        <SectionHeading eyebrow="Ready packages" title="Popular setups," accent="priced upfront." text="Start from a package and change anything. Prices include equipment, wiring, labour and GST." />
        <ArrowLink to="/offers" className="h-11 shrink-0">All packages</ArrowLink>
      </div>
      <Reveal className="swipe-row-lg mt-5 md:mt-10 lg:mt-12 lg:grid lg:grid-cols-3 lg:gap-6">
        {list.map((p) => <PackageCard key={p.id} pkg={p} />)}
      </Reveal>
    </section>
  );
}

function FounderSection() {
  const about = useDB((s) => s.site.about);
  const owner = useDB((s) => s.settings.ownerName);
  const business = useDB((s) => s.settings.businessName);
  const initials = owner.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <section className="container-wide pb-14 sm:pb-24">
      <Reveal className="card grid items-center overflow-hidden lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:p-14">
        <div className="relative aspect-square overflow-hidden bg-ink-900 sm:aspect-[16/10] lg:aspect-[4/5] lg:rounded-[28px]">
          <Media src={about.photo} alt={owner} sizes="(min-width: 1024px) 40vw, 100vw" className="absolute inset-0 h-full w-full" imgClassName="object-[50%_35%]" fallback={<PortraitPlaceholder initials={initials} className="absolute inset-0" />} />
        </div>
        <div className="p-6 sm:p-10 lg:p-0">
          <p className="eyebrow">The founder</p>
          <blockquote className="mt-4 font-serif text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.15] text-ink-950 sm:mt-6">
            <span className="text-flame-600">“</span>{about.quote}<span className="text-flame-600">”</span>
          </blockquote>
          <p className="mt-5 line-clamp-4 text-[16px] leading-relaxed text-ink-600 sm:line-clamp-none sm:text-[17px] lg:mt-7">{about.story[0]}</p>
          <div className="mt-6 flex items-center justify-between gap-4 lg:mt-8">
            <span>
              <span className="block text-[17px] font-semibold text-ink-950">{owner}</span>
              <span className="block text-[14px] text-ink-500">Founder, {business}</span>
            </span>
            <ArrowLink to="/about" className="h-11 shrink-0">Our story</ArrowLink>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function ReviewsSection() {
  const testimonials = useDB((s) => s.testimonials);
  const list = useMemo(() => testimonials.filter((t) => t.published).slice(0, 3), [testimonials]);
  if (!list.length) return null;
  return (
    <section className="overflow-hidden bg-mist-100">
      <div className="container-wide section">
        <SectionHeading align="center" eyebrow="Customers" title="Trusted by" accent="neighbours." text="Most of our work comes from people recommending us to their friends and family." />
        <Reveal className="swipe-row-lg mt-7 md:mt-10 lg:mt-14 lg:grid lg:grid-cols-3 lg:gap-6">
          {list.map((t) => <TestimonialCard key={t.id} t={t} />)}
        </Reveal>
      </div>
    </section>
  );
}

function FaqSection() {
  const faqs = useDB((s) => s.faqs);
  const areas = useDB((s) => s.areas);
  const general = useMemo(() => faqs.filter((f) => f.category === 'General').slice(0, 4), [faqs]);
  const districts = ['North Goa', 'South Goa'].map((d) => ({ name: d, towns: areas.filter((a) => a.district === d).map((a) => a.name) }));
  return (
    <section className="container-wide section">
      <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <SectionHeading eyebrow="Questions" title="Good to know" accent="before you call." />
          <FaqList items={general} className="mt-6 sm:mt-9" />
          <ArrowLink to="/faq" className="mt-4 h-11">More questions</ArrowLink>
        </div>
        <div className="card self-start p-6 sm:p-9">
          <SectionHeading eyebrow="Where we work" title="Serving all of" accent="Goa." />
          {districts.map((d) => (
            <div key={d.name} className="mt-5 border-t border-ink-900/[0.07] pt-5">
              <p className="flex items-center gap-2 text-[16px] font-semibold text-ink-950"><MapPin className="h-[18px] w-[18px] text-flame-600" />{d.name}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{d.towns.slice(0, 12).join(', ')}{d.towns.length > 12 && ' and nearby'}</p>
            </div>
          ))}
        </div>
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
  const sections = useDB((s) => s.site.home.sections);
  const promos = useLivePromos('hero');
  return (
    <>
      <Hero />
      <TrustStrip />
      {promos.length > 0 && (
        <section className="container-wide pt-10 sm:pt-20">
          <PromoCarousel promos={promos} />
        </section>
      )}
      {homeSections(sections).filter((s) => s.visible && SECTION[s.id]).map((s) => <Fragment key={s.id}>{SECTION[s.id]()}</Fragment>)}
    </>
  );
}
