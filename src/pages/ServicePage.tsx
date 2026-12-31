import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import type { Project, ServiceId } from '@/types';
import { SERVICE_BY_ID } from '@/data/content';
import { ON_THE_JOB, WORK } from '@/data/photos';
import { LINE_GROUPS } from '@/lib/quote';
import { useDB } from '@/store/db';
import { waLink } from '@/lib/utils';
import { ArrowLink, ButtonLink } from '@/components/ui/Button';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { BuilderBand } from '@/components/site/BuilderBand';
import { HeroButtons, PhotoHero } from '@/components/site/PhotoHero';
import { FeatureGrid, JobPhoto } from '@/components/site/PageParts';
import { CtaBand, FaqList, PackageCard, ProjectCard, ProjectLightbox, Reveal } from '@/components/site/SiteBits';
import NotFound from './NotFound';

const FAQ_CATEGORY: Record<ServiceId, string> = { cctv: 'CCTV', electrical: 'Electrical', security: 'Security' };

const ANCHORS = [
  ['offerings', 'What we do'],
  ['pricing', 'Pricing'],
  ['packages', 'Packages'],
  ['work', 'Work'],
  ['faq', 'FAQ'],
] as const;

export default function ServicePage() {
  const { service } = useParams();
  const sc = SERVICE_BY_ID[service as ServiceId];
  const settings = useDB((s) => s.settings);
  const content = useDB((s) => (sc ? s.site.services[sc.id] : undefined));
  const packages = useDB((s) => s.packages);
  const projects = useDB((s) => s.projects);
  const faqs = useDB((s) => s.faqs);
  const [open, setOpen] = useState<Project | null>(null);
  const myPackages = useMemo(() => (sc ? packages.filter((p) => p.active && p.service === sc.id) : []), [packages, sc]);
  const myProjects = useMemo(() => (sc ? projects.filter((p) => p.published && p.service === sc.id).slice(0, 6) : []), [projects, sc]);
  const myFaqs = useMemo(() => (sc ? faqs.filter((f) => f.category === FAQ_CATEGORY[sc.id]) : []), [faqs, sc]);
  if (!sc || !content) return <NotFound />;
  const show = (id: string) => (id === 'faq' ? myFaqs.length > 0 : id === 'packages' ? myPackages.length > 0 : true);
  const estimate = `/estimate?service=${sc.id}`;

  return (
    <>
      <PhotoHero
        eyebrow={sc.name}
        title={content.headline}
        text={content.text}
        image={content.image}
        alt={sc.name}
        fallback={<div className="absolute inset-0 grid place-items-center"><sc.icon className="h-16 w-16 text-flame-400" strokeWidth={1.3} /></div>}
      >
        <HeroButtons price={sc.estimateLabel} to={estimate} whatsapp={waLink(settings.whatsapp, `Hi, I need help with ${sc.name.toLowerCase()}.`)} />
        <ul className="mt-7 space-y-3 border-t border-ink-900/10 pt-6 sm:flex sm:flex-wrap sm:gap-2 sm:space-y-0 lg:mt-9 lg:border-0 lg:pt-0">
          {sc.heroPoints.map((p) => (
            <li key={p} className="flex items-center gap-3 text-[15px] font-medium text-ink-800 sm:gap-2 sm:rounded-full sm:bg-white sm:px-3.5 sm:py-1.5 sm:text-[14px] sm:text-ink-700 sm:ring-1 sm:ring-ink-900/[0.08]">
              <Check className="h-4 w-4 shrink-0 text-flame-600" strokeWidth={3} />
              {p}
            </li>
          ))}
        </ul>
      </PhotoHero>

      {/* local menu: phones scroll the page instead, it is short enough there */}
      <nav className="glass-light sticky top-16 z-30 hidden border-y border-ink-900/[0.07] md:block" aria-label={`${sc.name} sections`}>
        <div className="container-wide flex h-14 items-center justify-between gap-4">
          <p className="text-[15px] font-semibold tracking-[-0.015em] text-ink-950">{sc.name}</p>
          <div className="flex items-center gap-1 text-[14px]">
            {ANCHORS.filter(([id]) => show(id)).map(([id, label]) => (
              <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3.5 py-1.5 font-medium text-ink-600 transition hover:bg-ink-900/[0.06] hover:text-ink-950">{label}</a>
            ))}
            <ButtonLink to={estimate} variant="accent" size="sm" className="ml-2 shrink-0">Get a price</ButtonLink>
          </div>
        </div>
      </nav>

      <section id="offerings" className="scroll-mt-32 bg-mist-100 md:bg-transparent">
        <div className="container-wide section">
          <SectionHeading eyebrow="What we do" title="Everything," accent="under one roof." text={sc.intro} />
          <Reveal className="mt-7 sm:mt-12"><FeatureGrid items={sc.offerings} /></Reveal>
        </div>
      </section>

      <section id="pricing" className="container-wide scroll-mt-32 py-14 sm:pb-24 sm:pt-0">
        <div className="surface-dark relative overflow-hidden rounded-[30px] px-5 py-9 sm:rounded-[40px] sm:px-12 sm:py-20 lg:px-16">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
            <Reveal>
              <p className="eyebrow-dark">Pricing</p>
              <h2 className="title-2 mt-4 text-white sm:mt-5">What goes into <em className="accent-light">your price.</em></h2>
              <p className="lede mt-4 max-w-lg text-white/75 sm:mt-5">Every estimate is itemised in four parts, so you can see exactly where the money goes.</p>
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-8 sm:gap-3">
                {LINE_GROUPS.filter((g) => g.id !== 'other').map((g) => (
                  <div key={g.id} className="rounded-2xl bg-white/[0.08] p-4 ring-1 ring-inset ring-white/15 sm:p-5">
                    <p className="text-[15px] font-semibold leading-snug text-white sm:text-[16px]">{g.label}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-white/75 sm:text-[14px]">{g.hint}</p>
                  </div>
                ))}
              </div>
              <ButtonLink to={estimate} variant="accent" size="lg" className="mt-7 w-full sm:mt-9 sm:w-auto" iconRight={<ArrowRight className="h-4 w-4" />}>See your itemised price</ButtonLink>
            </Reveal>
            <Reveal delay={0.05}>
              <p className="text-[17px] font-semibold text-white lg:hidden">What changes the price</p>
              <ol className="mt-3 divide-y divide-ink-900/[0.08] rounded-[22px] bg-white text-ink-950 lg:mt-0 lg:space-y-3 lg:divide-y-0 lg:bg-transparent">
                {sc.priceFactors.map((f, i) => (
                  <li key={f.title} className="flex gap-4 p-5 lg:gap-5 lg:rounded-3xl lg:bg-white lg:p-6 lg:shadow-soft">
                    <span className="w-8 shrink-0 font-serif text-[32px] italic leading-none text-flame-600 lg:w-11 lg:text-[40px]">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block text-[17px] font-semibold tracking-[-0.015em] lg:text-[18px]">{f.title}</span>
                      <span className="mt-1 block text-[15px] leading-relaxed text-ink-500">{f.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </section>

      {sc.id === 'cctv' && (
        <section className="container-wide pb-4 sm:pb-10">
          <BuilderBand image={WORK.installCamera} />
        </section>
      )}

      {myPackages.length > 0 && (
        <section id="packages" className="container-wide scroll-mt-32 py-14 sm:py-20">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-6">
            <SectionHeading eyebrow="Packages" title="Start from a" accent="ready setup." text="Change anything once you open it. Prices include wiring, labour and GST." />
            <ArrowLink to="/offers" className="h-11 shrink-0">All packages</ArrowLink>
          </div>
          <Reveal className="swipe-row-lg mt-5 lg:mt-12 lg:grid lg:grid-cols-3 lg:gap-6">
            {myPackages.map((p) => <PackageCard key={p.id} pkg={p} />)}
          </Reveal>
        </section>
      )}

      <section id="work" className="scroll-mt-32 overflow-hidden bg-mist-100">
        <div className="container-wide section">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-6">
            {myProjects.length ? (
              <SectionHeading eyebrow="Recent work" title="Jobs we have" accent="finished." />
            ) : (
              <SectionHeading eyebrow="On the job" title="Neat work," accent="done with care." />
            )}
            <ArrowLink to="/work" className="h-11 shrink-0">See our work</ArrowLink>
          </div>
          <Reveal className="swipe-row-lg mt-5 lg:mt-12 lg:grid lg:grid-cols-3 lg:gap-6">
            {myProjects.length
              ? myProjects.map((p) => <div key={p.id}><ProjectCard project={p} tall onOpen={() => setOpen(p)} /></div>)
              : ON_THE_JOB.slice(0, 3).map((x) => <JobPhoto key={x.src} {...x} />)}
          </Reveal>
        </div>
      </section>

      {myFaqs.length > 0 && (
        <section id="faq" className="container-x scroll-mt-32 pb-2 pt-14 sm:py-24">
          <div className="grid gap-7 lg:grid-cols-[0.7fr_1.3fr] lg:gap-12">
            <SectionHeading eyebrow="Questions" title="Good to" accent="know." />
            <FaqList items={myFaqs} />
          </div>
        </section>
      )}

      <CtaBand image={content.image && !content.image.startsWith('idb:') ? content.image : undefined} />
      <ProjectLightbox project={open} onClose={() => setOpen(null)} />
    </>
  );
}
