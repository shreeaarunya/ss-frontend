import { useMemo, useState } from 'react';
import type { Project, ServiceId } from '@/types';
import { useDB } from '@/store/db';
import { useTitle } from '@/lib/hooks';
import { cn } from '@/lib/utils';
import { SERVICE_NAMES } from '@/lib/pricing/defaults';
import { CtaBand, PageHero, ProjectCard, ProjectLightbox, Reveal } from '@/components/site/SiteBits';

const FILTERS: ('all' | ServiceId)[] = ['all', 'cctv', 'electrical', 'security'];

export default function ProjectsPage() {
  useTitle('Our work');
  const projects = useDB((s) => s.projects);
  const [filter, setFilter] = useState<'all' | ServiceId>('all');
  const [open, setOpen] = useState<Project | null>(null);
  const published = useMemo(() => projects.filter((p) => p.published).sort((a, b) => b.date.localeCompare(a.date)), [projects]);
  const list = filter === 'all' ? published : published.filter((p) => p.service === filter);

  return (
    <>
      <PageHero eyebrow="Our work" title={<>Work we are <em className="accent">proud to sign.</em></>} text="Cameras, wiring and security systems installed for homes, shops, schools and offices across Goa.">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={cn('rounded-full px-4 py-2 text-[14px] font-medium transition', filter === f ? 'bg-ink-900 text-white shadow-soft' : 'bg-white text-ink-700 ring-1 ring-ink-900/10 hover:ring-ink-900/25')}>
              {f === 'all' ? `All work (${published.length})` : SERVICE_NAMES[f]}
            </button>
          ))}
        </div>
      </PageHero>

      <section className="container-wide pb-8">
        {list.length === 0 ? (
          <p className="py-16 text-center text-[17px] text-ink-500">No jobs to show here yet.</p>
        ) : (
          <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
            {list.map((p, i) => (
              <Reveal key={p.id} className="mb-6 break-inside-avoid" delay={(i % 3) * 0.06}>
                <ProjectCard project={p} tall={i % 3 !== 1} onOpen={() => setOpen(p)} />
              </Reveal>
            ))}
          </div>
        )}
      </section>
      <CtaBand title="Want this" accent="at your place?" text="See an itemised price for a job like these in about a minute, then book a site visit." />
      <ProjectLightbox project={open} onClose={() => setOpen(null)} />
    </>
  );
}
