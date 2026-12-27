import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check } from 'lucide-react';
import type { Project, ServiceId } from '@/types';
import { SERVICE_BY_ID } from '@/data/content';
import { LINE_GROUPS } from '@/lib/quote';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { waLink } from '@/lib/utils';
import { ArrowLink, ButtonA, ButtonLink } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { WhatsAppIcon } from '@/components/brand/Brand';
import { SoftBackdrop } from '@/components/brand/Art';
import { SectionHeading } from '@/components/layout/SiteLayout';
import { BuilderBand } from '@/components/site/BuilderBand';
import { WORK } from '@/data/photos';
import { CtaBand, FaqList, PackageCard, ProjectCard, ProjectLightbox, Reveal } from '@/components/site/SiteBits';
import NotFound from './NotFound';

const FAQ_CATEGORY: Record<ServiceId, string> = { cctv: 'CCTV', electrical: 'Electrical', security: 'Security' };
const EASE = [0.22, 1, 0.36, 1] as const;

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
  useTitle(sc ? sc.name : 'Service');
  const myPackages = useMemo(() => (sc ? packages.filter((p) => p.active && p.service === sc.id) : []), [packages, sc]);
  const myProjects = useMemo(() => (sc ? projects.filter((p) => p.published && p.service === sc.id) : []), [projects, sc]);
  const myFaqs = useMemo(() => (sc ? faqs.filter((f) => f.category === FAQ_CATEGORY[sc.id]) : []), [faqs, sc]);
  if (!sc || !content) return <NotFound />;
  const show = (id: string) => (id === 'work' ? myProjects.length > 0 : id === 'faq' ? myFaqs.length > 0 : id === 'packages' ? myPackages.length > 0 : true);

  return (
    <>
      {/* hero */}
      <section className="relative overflow-hidden">
        <SoftBackdrop />
        <div className="container-wide relative grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-20">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <p className="eyebrow">
              <sc.icon className="h-3.5 w-3.5 text-flame-600" />
              {sc.name}
            </p>
            <h1 className="title-xl mt-6 text-ink-950">{content.headline}</h1>
            <p className="lede mt-6 max-w-xl text-ink-600">{content.text}</p>
            <ul className="mt-7 flex flex-wrap gap-2">
              {sc.heroPoints.map((p) => (
                <li key={p} className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-700 ring-1 ring-ink-900/[0.08]">
                  <Check className="h-3.5 w-3.5 text-flame-600" strokeWidth={3} />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink to={`/estimate?service=${sc.id}`} variant="accent" size="xl" iconRight={<ArrowRight className="h-4 w-4 transition group-hover/btn:translate-x-0.5" />}>{sc.estimateLabel}</ButtonLink>
              <ButtonA href={waLink(settings.whatsapp, `Hi, I need help with ${sc.name.toLowerCase()}.`)} size="xl" variant="outline" icon={<WhatsAppIcon className="h-[18px] w-[18px] text-[#15803d]" />}>WhatsApp</ButtonA>
            </div>
          </motion.div>
          <motion.div className="relative" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: EASE }}>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[520px] overflow-hidden rounded-[40px] bg-mist-100 shadow-lift lg:ml-auto lg:mr-0">
              <Media src={content.image} alt={sc.name} eager className="absolute inset-0 h-full w-full" imgClassName="animate-ken-burns" fallback={<div className="absolute inset-0 grid place-items-center"><sc.icon className="h-16 w-16 text-flame-600" strokeWidth={1.3} /></div>} />
            </div>
          </motion.div>
        </div>
      </section>

      {/* local menu */}
      <nav className="glass-light sticky top-16 z-30 border-y border-ink-900/[0.07]" aria-label={`${sc.name} sections`}>
        <div className="container-wide flex h-14 items-center justify-between gap-4">
          <p className="hidden text-[15px] font-semibold tracking-[-0.015em] text-ink-950 sm:block">{sc.name}</p>
          <div className="scrollbar-none -mx-2 flex items-center gap-1 overflow-x-auto px-2 text-[14px]">
            {ANCHORS.filter(([id]) => show(id)).map(([id, label]) => (
              <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3.5 py-1.5 font-medium text-ink-600 transition hover:bg-ink-900/[0.06] hover:text-ink-950">{label}</a>
            ))}
            <ButtonLink to={`/estimate?service=${sc.id}`} variant="accent" size="sm" className="ml-2 h-9 shrink-0">Get a price</ButtonLink>
          </div>
        </div>
      </nav>

      {/* offerings */}
      <section id="offerings" className="container-wide section scroll-mt-32">
        <SectionHeading eyebrow="What we do" title="Everything," accent="under one roof." text={sc.intro} />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sc.offerings.map((o, i) => (
            <Reveal key={o.title} delay={(i % 3) * 0.06}>
              <div className="card h-full p-7 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-flame-50 ring-1 ring-flame-200">
                  <o.icon className="h-6 w-6 text-flame-700" strokeWidth={1.7} />
                </span>
                <h3 className="mt-6 text-[19px] font-semibold tracking-[-0.02em] text-ink-950">{o.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{o.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* pricing */}
      <section id="pricing" className="container-wide scroll-mt-32 pb-20 sm:pb-28">
        <div className="surface-dark relative overflow-hidden rounded-[40px] px-6 py-14 sm:px-12 sm:py-20 lg:px-16">
          <div className="grid gap-14 lg:grid-cols-2">
            <Reveal>
              <p className="eyebrow-dark">Pricing</p>
              <h2 className="title-2 mt-5 text-white">What goes into <em className="accent-light">your price.</em></h2>
              <p className="lede mt-5 max-w-lg text-white/75">Every estimate is itemised in four parts, so you can see exactly where the money goes. Nothing hidden, nothing added later.</p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {LINE_GROUPS.filter((g) => g.id !== 'other').map((g) => (
                  <div key={g.id} className="rounded-2xl bg-white/[0.08] p-5 ring-1 ring-inset ring-white/15">
                    <p className="font-semibold text-white">{g.label}</p>
                    <p className="mt-1 text-[14px] leading-relaxed text-white/70">{g.hint}</p>
                  </div>
                ))}
              </div>
              <ButtonLink to={`/estimate?service=${sc.id}`} variant="accent" size="lg" className="mt-9" iconRight={<ArrowRight className="h-4 w-4" />}>See your itemised price</ButtonLink>
            </Reveal>
            <div className="space-y-3">
              {sc.priceFactors.map((f, i) => (
                <Reveal key={f.title} delay={i * 0.06}>
                  <div className="flex gap-5 rounded-3xl bg-white p-6 text-ink-950 shadow-soft">
                    <span className="font-serif text-[40px] italic leading-none text-flame-600">{String(i + 1).padStart(2, '0')}</span>
                    <div>
                      <p className="text-[18px] font-semibold tracking-[-0.015em]">{f.title}</p>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-ink-500">{f.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {sc.id === 'cctv' && (
        <section className="container-wide pb-20 sm:pb-28">
          <BuilderBand image={WORK.installCamera} />
        </section>
      )}

      {myPackages.length > 0 && (
        <section id="packages" className="container-wide scroll-mt-32 pb-20 sm:pb-28">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading eyebrow="Packages" title="Start from a" accent="ready setup." text="Change anything once you open it. Prices include wiring, labour and GST." />
            <ArrowLink to="/offers">All offers</ArrowLink>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {myPackages.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}><PackageCard pkg={p} /></Reveal>
            ))}
          </div>
        </section>
      )}

      {myProjects.length > 0 && (
        <section id="work" className="scroll-mt-32 bg-mist-100">
          <div className="container-wide section">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <SectionHeading eyebrow="Recent work" title="Jobs we have" accent="finished." />
              <ArrowLink to="/work">See all work</ArrowLink>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {myProjects.slice(0, 6).map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 0.06}><ProjectCard project={p} onOpen={() => setOpen(p)} /></Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {myFaqs.length > 0 && (
        <section id="faq" className="container-x section scroll-mt-32">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr]">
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
