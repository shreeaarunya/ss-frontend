import { useMemo, useState } from 'react';
import type { Project, ServiceId } from '@/types';
import { ON_THE_JOB } from '@/data/photos';
import { useDB } from '@/store/db';
import { SERVICE_NAMES } from '@/lib/pricing/defaults';
import { Tabs } from '@/components/ui/Controls';
import { JobPhoto } from '@/components/site/PageParts';
import { CtaBand, PageHero, ProjectCard, ProjectLightbox, Reveal } from '@/components/site/SiteBits';

const FILTERS: ('all' | ServiceId)[] = ['all', 'cctv', 'electrical', 'security'];

export default function ProjectsPage() {
  const projects = useDB((s) => s.projects);
  const [filter, setFilter] = useState<'all' | ServiceId>('all');
  const [open, setOpen] = useState<Project | null>(null);
  const published = useMemo(() => projects.filter((p) => p.published).sort((a, b) => b.date.localeCompare(a.date)), [projects]);
  const list = filter === 'all' ? published : published.filter((p) => p.service === filter);
  const filters = FILTERS.filter((f) => f === 'all' || published.some((p) => p.service === f));

  return (
    <>
      <PageHero wide eyebrow="Our work" title={<>Work we are <em className="accent">proud to sign.</em></>} text="Cameras, wiring and security systems installed for homes, shops, schools and offices across Goa.">
        {filters.length > 2 && <Tabs value={filter} onChange={setFilter} items={filters.map((f) => ({ value: f, label: f === 'all' ? 'All work' : SERVICE_NAMES[f], count: f === 'all' ? published.length : published.filter((p) => p.service === f).length }))} />}
      </PageHero>

      <section className="container-wide pb-2 sm:pb-6">
        <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
          {published.length > 0
            ? list.map((p, i) => (
                <Reveal key={p.id} className="mb-4 break-inside-avoid sm:mb-6">
                  <ProjectCard project={p} tall={i % 3 !== 1} onOpen={() => setOpen(p)} />
                </Reveal>
              ))
            : // Until the owner adds finished jobs: his own photos from the site.
              ON_THE_JOB.map((x, i) => (
                <Reveal key={x.src} className="mb-4 break-inside-avoid sm:mb-6">
                  <JobPhoto {...x} className={i % 3 === 1 ? 'aspect-square' : undefined} />
                </Reveal>
              ))}
        </div>
      </section>
      <CtaBand title="Want this" accent="at your place?" text="See an itemised price for a job like these in about a minute, then book a site visit." />
      <ProjectLightbox project={open} onClose={() => setOpen(null)} />
    </>
  );
}
