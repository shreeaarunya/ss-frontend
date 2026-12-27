import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, ExternalLink, Eye, EyeOff, Plus, Star, Trash, X } from 'lucide-react';
import type { AccentId, Faq, Project, PropertyType, ServiceId, SiteContent, Testimonial } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { cn, dayKey, uid } from '@/lib/utils';
import { PROPERTY_TYPES, SERVICE_NAMES } from '@/lib/pricing/defaults';
import { ACCENTS, DEFAULT_SITE, HOME_SECTIONS, homeSections } from '@/data/site';
import { Tabs } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Feedback';
import { Drawer } from '@/components/ui/Overlay';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { Media } from '@/components/ui/Media';
import { WorkPlaceholder } from '@/components/brand/Art';
import { PageHeader, Section } from '../ui';
import { GalleryField, ImageField } from '../media';

type Tab = 'home' | 'about' | 'services' | 'work' | 'reviews' | 'faqs' | 'look';
const SERVICE_OPTS = (['cctv', 'electrical', 'security'] as ServiceId[]).map((s) => ({ value: s, label: SERVICE_NAMES[s] }));

function ViewLink({ to }: { to: string }) {
  return (
    <a href={to} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium ring-1 ring-inset ring-black/[0.12] hover:bg-mist-50">
      <ExternalLink className="h-4 w-4" />View on website
    </a>
  );
}

/** Edits one section of the site content as a draft, with a save bar while there are changes. */
function useDraft<K extends keyof SiteContent>(key: K) {
  const saved = useDB((s) => s.site[key]);
  const updateSite = useDB((s) => s.updateSite);
  const [draft, setDraft] = useState<SiteContent[K]>(() => structuredClone(saved));
  useEffect(() => {
    setDraft(structuredClone(saved));
    // reset only when the saved value changes from elsewhere (another tab, reset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(saved)]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const save = () => {
    updateSite({ [key]: draft } as Partial<SiteContent>);
    toast({ title: 'Published', description: 'The website shows your changes now.' });
  };
  const discard = () => setDraft(structuredClone(saved));
  return { draft, setDraft, dirty, save, discard };
}

function SaveBar({ dirty, onSave, onDiscard }: { dirty: boolean; onSave: () => void; onDiscard: () => void }) {
  if (!dirty) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white/90 backdrop-blur-xl lg:left-64">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <p className="text-sm font-medium text-ink-900">Unsaved changes</p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onDiscard}>Discard</Button>
          <Button icon={<Check className="h-4 w-4" />} onClick={onSave}>Save and publish</Button>
        </div>
      </div>
    </div>
  );
}

function Rows<T>({ items, onChange, render, blank, addLabel }: { items: T[]; onChange: (v: T[]) => void; render: (item: T, set: (v: T) => void) => ReactNode; blank: T; addLabel: string }) {
  const move = (i: number, d: number) => {
    const next = [...items];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="flex gap-3 rounded-2xl border border-black/[0.08] p-3">
          <div className="min-w-0 flex-1">{render(it, (v) => onChange(items.map((x, k) => (k === i ? v : x))))}</div>
          <div className="flex flex-col gap-1">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-full text-mist-500 hover:bg-ink-900/[0.06] disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="grid h-8 w-8 place-items-center rounded-full text-mist-500 hover:bg-ink-900/[0.06] disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" onClick={() => onChange(items.filter((_, k) => k !== i))} className="grid h-8 w-8 place-items-center rounded-full text-mist-500 hover:bg-red-50 hover:text-red-600" aria-label="Remove"><X className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      <Button size="sm" variant="outline" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => onChange([...items, structuredClone(blank)])}>{addLabel}</Button>
    </div>
  );
}

// ---- home --------------------------------------------------------------------------

function HomeTab() {
  const { draft, setDraft, dirty, save, discard } = useDraft('home');
  const d = { ...draft, sections: homeSections(draft.sections) };
  const set = (p: Partial<SiteContent['home']>) => setDraft({ ...d, ...p });
  const moveSection = (i: number, dir: number) => {
    const next = [...d.sections];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    set({ sections: next });
  };
  return (
    <div className="grid gap-6 pb-24 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-6">
        <Section title="Top of the home page" description="The first thing every visitor sees.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Small line above the headline" htmlFor="h-eb" className="sm:col-span-2"><Input id="h-eb" value={d.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} /></Field>
            <Field label="Headline, first line" htmlFor="h-t1"><Input id="h-t1" value={d.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field label="Headline, second line (glowing)" htmlFor="h-t2"><Input id="h-t2" value={d.titleAccent} onChange={(e) => set({ titleAccent: e.target.value })} /></Field>
            <Field label="Text under the headline" htmlFor="h-tx" className="sm:col-span-2"><Textarea id="h-tx" rows={3} value={d.text} onChange={(e) => set({ text: e.target.value })} /></Field>
            <Field label="Main button" htmlFor="h-b1"><Input id="h-b1" value={d.primaryCta} onChange={(e) => set({ primaryCta: e.target.value })} /></Field>
            <Field label="WhatsApp button" htmlFor="h-b2"><Input id="h-b2" value={d.secondaryCta} onChange={(e) => set({ secondaryCta: e.target.value })} /></Field>
          </div>
          <div className="mt-6">
            <p className="mb-2 text-sm font-medium text-ink-900">Main photo</p>
            <ImageField value={d.image} onChange={(image) => set({ image })} empty="Add the main photo" hint="The large photo beside the headline. A tall photo of a home or job you have done looks best." />
          </div>
        </Section>

        <Section title="Statement and numbers" description="A bold line about you, followed by your key figures.">
          <Field label="Statement" htmlFor="h-st"><Textarea id="h-st" rows={2} value={d.statement} onChange={(e) => set({ statement: e.target.value })} /></Field>
          <Field label="Supporting text" htmlFor="h-ss" className="mt-4"><Textarea id="h-ss" rows={2} value={d.statementSub} onChange={(e) => set({ statementSub: e.target.value })} /></Field>
          <p className="mb-2 mt-6 text-sm font-medium text-ink-900">Numbers</p>
          <Rows
            items={d.stats}
            onChange={(stats) => set({ stats })}
            blank={{ value: '', label: '' }}
            addLabel="Add a number"
            render={(st, setSt) => (
              <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
                <Input aria-label="Value" placeholder="e.g. 500+" value={st.value} onChange={(e) => setSt({ ...st, value: e.target.value })} />
                <Input aria-label="Label" placeholder="e.g. Cameras installed" value={st.label} onChange={(e) => setSt({ ...st, label: e.target.value })} />
              </div>
            )}
          />
        </Section>
      </div>

      <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
        <Section title="Sections and order" description="Show, hide and reorder the parts of the home page.">
          <ul className="space-y-2">
            {d.sections.map((s, i) => {
              const meta = HOME_SECTIONS.find((h) => h.id === s.id);
              return (
                <li key={s.id} className={cn('flex items-center gap-3 rounded-2xl border border-black/[0.08] px-3 py-2.5', !s.visible && 'bg-mist-50')}>
                  <div className="flex flex-col">
                    <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0} className="text-mist-400 hover:text-ink-900 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => moveSection(i, 1)} disabled={i === d.sections.length - 1} className="text-mist-400 hover:text-ink-900 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                  </div>
                  <div className={cn('min-w-0 flex-1', !s.visible && 'opacity-50')}>
                    <p className="text-sm font-semibold">{meta?.label ?? s.id}</p>
                    <p className="truncate text-xs text-mist-500">{meta?.hint}</p>
                  </div>
                  <button type="button" onClick={() => set({ sections: d.sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)) })} className="grid h-9 w-9 place-items-center rounded-full text-mist-500 hover:bg-ink-900/[0.06] hover:text-ink-900" aria-label={s.visible ? 'Hide section' : 'Show section'}>
                    {s.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="link mt-4 text-sm" onClick={() => set({ sections: structuredClone(DEFAULT_SITE.home.sections) })}>Restore the default order</button>
        </Section>
      </div>
      <SaveBar dirty={dirty} onSave={save} onDiscard={discard} />
    </div>
  );
}

// ---- about -------------------------------------------------------------------------

function AboutTab() {
  const { draft: d, setDraft, dirty, save, discard } = useDraft('about');
  const set = (p: Partial<SiteContent['about']>) => setDraft({ ...d, ...p });
  return (
    <div className="grid gap-6 pb-24 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="space-y-6">
        <Section title="Your photo" description="Shown large on the About page and next to your quote on the home page.">
          <ImageField value={d.photo} onChange={(photo) => set({ photo })} aspect="aspect-[4/5]" empty="Add your photo" hint="A portrait in good light works best. Until you add one, your initials show." />
          <Field label="Caption" htmlFor="a-cap" className="mt-4"><Input id="a-cap" value={d.photoCaption} onChange={(e) => set({ photoCaption: e.target.value })} /></Field>
        </Section>
        <Section title="Behind the scenes" description="Photos of you and the team at work, shown in a grid on the About page.">
          <GalleryField value={d.gallery} onChange={(gallery) => set({ gallery })} coverLabel="Large" />
        </Section>
      </div>
      <div className="space-y-6">
        <Section title="Story">
          <div className="grid gap-4">
            <Field label="Headline" htmlFor="a-h"><Input id="a-h" value={d.headline} onChange={(e) => set({ headline: e.target.value })} /></Field>
            <Field label="Opening line" htmlFor="a-i"><Input id="a-i" value={d.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
            <Field label="Your story" htmlFor="a-s" hint="Leave an empty line between paragraphs. The first paragraph is shown large.">
              <Textarea id="a-s" rows={10} value={d.story.join('\n\n')} onChange={(e) => set({ story: e.target.value.split(/\n\s*\n/) })} />
            </Field>
            <Field label="Main quote" htmlFor="a-q"><Textarea id="a-q" rows={2} value={d.quote} onChange={(e) => set({ quote: e.target.value })} /></Field>
            <Field label="Second quote" htmlFor="a-q2"><Textarea id="a-q2" rows={2} value={d.quote2} onChange={(e) => set({ quote2: e.target.value })} /></Field>
            <Field label="Mission" htmlFor="a-m"><Textarea id="a-m" rows={3} value={d.mission} onChange={(e) => set({ mission: e.target.value })} /></Field>
          </div>
        </Section>
        <Section title="Timeline" description="Milestones, shown as cards you can scroll through.">
          <Rows
            items={d.timeline}
            onChange={(timeline) => set({ timeline })}
            blank={{ when: '', title: '', text: '' }}
            addLabel="Add a milestone"
            render={(t, setT) => (
              <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
                <Input aria-label="When" placeholder="2019" value={t.when} onChange={(e) => setT({ ...t, when: e.target.value })} />
                <Input aria-label="Title" placeholder="Title" value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} />
                <Textarea aria-label="Text" rows={2} className="sm:col-span-2" value={t.text} onChange={(e) => setT({ ...t, text: e.target.value })} />
              </div>
            )}
          />
        </Section>
      </div>
      <SaveBar dirty={dirty} onSave={save} onDiscard={discard} />
    </div>
  );
}

// ---- services ----------------------------------------------------------------------

function ServicesTab() {
  const { draft: d, setDraft, dirty, save, discard } = useDraft('services');
  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-3">
      {(['cctv', 'electrical', 'security'] as ServiceId[]).map((id) => (
        <Section key={id} title={SERVICE_NAMES[id]} actions={<a href={`/services/${id}`} target="_blank" rel="noopener noreferrer" className="link text-sm">View</a>}>
          <div className="space-y-4">
            <ImageField value={d[id].image} onChange={(image) => setDraft({ ...d, [id]: { ...d[id], image } })} aspect="aspect-[4/3]" empty="Add a photo" hint="Shown on the home page tile and at the top of the service page." />
            <Field label="Headline" htmlFor={`s-h-${id}`}><Input id={`s-h-${id}`} value={d[id].headline} onChange={(e) => setDraft({ ...d, [id]: { ...d[id], headline: e.target.value } })} /></Field>
            <Field label="Text" htmlFor={`s-t-${id}`}><Textarea id={`s-t-${id}`} rows={4} value={d[id].text} onChange={(e) => setDraft({ ...d, [id]: { ...d[id], text: e.target.value } })} /></Field>
          </div>
        </Section>
      ))}
      <SaveBar dirty={dirty} onSave={save} onDiscard={discard} />
    </div>
  );
}

// ---- our work ----------------------------------------------------------------------

function WorkTab() {
  const state = useDB();
  const [project, setProject] = useState<Project | null>(null);
  const blank = (): Project => ({ id: '', title: '', area: state.areas[0]?.name ?? '', type: 'house', service: 'cctv', summary: '', highlights: [], date: dayKey(), images: [], featured: true, sample: false, published: true });
  const photos = state.projects.reduce((n, p) => n + p.images.length, 0);
  return (
    <>
      <div className="mb-5 flex flex-col justify-between gap-3 rounded-[24px] bg-mist-50 p-5 sm:flex-row sm:items-center">
        <p className="text-sm text-ink-700"><span className="font-semibold">{state.projects.length} jobs</span>, {photos} photos. Add a job with photos and it appears on the home page and the Our work page straight away.</p>
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => setProject(blank())}>Add a job</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {state.projects.map((p) => (
          <button key={p.id} type="button" onClick={() => setProject(structuredClone(p))} className="group overflow-hidden rounded-[24px] bg-white text-left ring-1 ring-black/[0.06] transition hover:shadow-soft">
            <div className="relative aspect-[16/10]">
              <Media src={p.images[0]} alt={p.title} className="absolute inset-0 h-full w-full" fallback={<WorkPlaceholder type={p.type} service={p.service} className="absolute inset-0" label={p.images.length ? 'Photo missing' : 'No photos yet'} />} />
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-1.5">
                {p.sample && <Badge tone="amber">Sample</Badge>}
                {!p.published && <Badge>Hidden</Badge>}
                {p.featured && <Badge tone="flame">On home page</Badge>}
                <Badge>{p.images.length} photo{p.images.length === 1 ? '' : 's'}</Badge>
              </div>
              <p className="mt-2 font-semibold">{p.title}</p>
              <p className="text-sm text-mist-500">{p.area} · {SERVICE_NAMES[p.service]}</p>
            </div>
          </button>
        ))}
      </div>

      <Drawer open={!!project} onClose={() => setProject(null)} title={project?.id ? 'Edit job' : 'Add a job'} size="lg" footer={project && <>
        {project.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { state.deleteProject(project.id); setProject(null); }}>Delete</Button>}
        <Button variant="ghost" onClick={() => setProject(null)}>Cancel</Button>
        <Button onClick={() => { if (!project.title.trim()) return toast({ tone: 'warning', title: 'Give the job a title' }); state.upsertProject({ ...project, id: project.id || uid('pj_'), highlights: project.highlights.map((h) => h.trim()).filter(Boolean) }); setProject(null); toast({ title: 'Saved', description: 'Shown on the website now.' }); }}>Save</Button>
      </>}>
        {project && (
          <div className="grid gap-5">
            <div>
              <p className="mb-2 text-sm font-medium text-ink-900">Photos</p>
              <GalleryField value={project.images} onChange={(images) => setProject({ ...project, images })} />
            </div>
            <Field label="Title" htmlFor="pj-t"><Input id="pj-t" placeholder="e.g. 8-camera system for a villa" value={project.title} onChange={(e) => setProject({ ...project, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Area" htmlFor="pj-a"><Select id="pj-a" value={project.area} onChange={(e) => setProject({ ...project, area: e.target.value })} options={state.areas.map((a) => ({ value: a.name, label: a.name }))} /></Field>
              <Field label="Date" htmlFor="pj-d"><Input id="pj-d" type="date" value={project.date} onChange={(e) => setProject({ ...project, date: e.target.value })} /></Field>
              <Field label="Service" htmlFor="pj-s"><Select id="pj-s" value={project.service} onChange={(e) => setProject({ ...project, service: e.target.value as ServiceId })} options={SERVICE_OPTS} /></Field>
              <Field label="Property" htmlFor="pj-p"><Select id="pj-p" value={project.type} onChange={(e) => setProject({ ...project, type: e.target.value as PropertyType })} options={PROPERTY_TYPES.map((p) => ({ value: p.id, label: p.label }))} /></Field>
            </div>
            <Field label="What you did" htmlFor="pj-su"><Textarea id="pj-su" rows={3} value={project.summary} onChange={(e) => setProject({ ...project, summary: e.target.value })} /></Field>
            <Field label="Highlights" htmlFor="pj-h" hint="One per line, e.g. 8 × 4 MP IP cameras"><Textarea id="pj-h" rows={3} value={project.highlights.join('\n')} onChange={(e) => setProject({ ...project, highlights: e.target.value.split('\n') })} /></Field>
            <Switch checked={project.published} onChange={(v) => setProject({ ...project, published: v })} label="Show on the website" />
            <Switch checked={!!project.featured} onChange={(v) => setProject({ ...project, featured: v })} label="Show on the home page" description="Featured jobs come first in Recent work." />
            <Switch checked={project.sample} onChange={(v) => setProject({ ...project, sample: v })} label="Mark as sample" description="Shows a Sample label. Turn off for your real jobs." />
          </div>
        )}
      </Drawer>
    </>
  );
}

// ---- reviews and FAQs ----------------------------------------------------------------

function ReviewsTab() {
  const state = useDB();
  const [review, setReview] = useState<Testimonial | null>(null);
  return (
    <>
      <div className="mb-5 flex justify-end"><Button icon={<Plus className="h-4 w-4" />} onClick={() => setReview({ id: '', name: '', area: state.areas[0]?.name ?? '', service: 'cctv', rating: 5, text: '', sample: false, published: true })}>Add review</Button></div>
      <div className="grid gap-4 md:grid-cols-2">
        {state.testimonials.map((t) => (
          <button type="button" key={t.id} onClick={() => setReview({ ...t })} className="rounded-[24px] bg-white p-6 text-left ring-1 ring-black/[0.06] hover:shadow-soft">
            <div className="flex items-center justify-between"><span className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={i < t.rating ? 'h-4 w-4 fill-flame-500 text-flame-500' : 'h-4 w-4 text-mist-200'} />)}</span><span className="flex gap-1.5">{t.sample && <Badge tone="amber">Sample</Badge>}{!t.published && <Badge>Hidden</Badge>}</span></div>
            <p className="mt-3 line-clamp-3 text-sm text-ink-800">{t.text}</p>
            <p className="mt-3 text-sm font-semibold">{t.name} <span className="font-normal text-mist-500">· {t.area}</span></p>
          </button>
        ))}
      </div>
      <Drawer open={!!review} onClose={() => setReview(null)} title={review?.id ? 'Edit review' : 'Add review'} footer={review && <>
        {review.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { state.deleteTestimonial(review.id); setReview(null); }}>Delete</Button>}
        <Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button>
        <Button onClick={() => { if (!review.text.trim() || !review.name.trim()) return toast({ tone: 'warning', title: 'Add the name and the review' }); state.upsertTestimonial({ ...review, id: review.id || uid('ts_') }); setReview(null); toast({ title: 'Review saved' }); }}>Save</Button>
      </>}>
        {review && (
          <div className="grid gap-4">
            <Field label="Customer name or description" htmlFor="rv-n" hint="Ask the customer before using their name."><Input id="rv-n" value={review.name} onChange={(e) => setReview({ ...review, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Area" htmlFor="rv-a"><Select id="rv-a" value={review.area} onChange={(e) => setReview({ ...review, area: e.target.value })} options={state.areas.map((a) => ({ value: a.name, label: a.name }))} /></Field>
              <Field label="Service" htmlFor="rv-s"><Select id="rv-s" value={review.service} onChange={(e) => setReview({ ...review, service: e.target.value as ServiceId })} options={SERVICE_OPTS} /></Field>
            </div>
            <Field label="Rating"><div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" onClick={() => setReview({ ...review, rating: n })} aria-label={`${n} stars`}><Star className={n <= review.rating ? 'h-7 w-7 fill-flame-500 text-flame-500' : 'h-7 w-7 text-mist-300'} /></button>)}</div></Field>
            <Field label="Review" htmlFor="rv-t"><Textarea id="rv-t" rows={5} value={review.text} onChange={(e) => setReview({ ...review, text: e.target.value })} /></Field>
            <Switch checked={review.published} onChange={(v) => setReview({ ...review, published: v })} label="Show on the website" />
            <Switch checked={review.sample} onChange={(v) => setReview({ ...review, sample: v })} label="Mark as sample" />
          </div>
        )}
      </Drawer>
    </>
  );
}

function FaqsTab() {
  const state = useDB();
  const [faq, setFaq] = useState<Faq | null>(null);
  return (
    <>
      <div className="mb-5 flex justify-end"><Button icon={<Plus className="h-4 w-4" />} onClick={() => setFaq({ id: '', category: 'General', q: '', a: '' })}>Add question</Button></div>
      <div className="divide-y divide-black/[0.06] rounded-[24px] bg-white ring-1 ring-black/[0.06]">
        {state.faqs.map((f) => (
          <button type="button" key={f.id} onClick={() => setFaq({ ...f })} className="flex w-full items-start gap-4 px-5 py-4 text-left hover:bg-mist-50">
            <Badge tone="ink">{f.category}</Badge>
            <span className="min-w-0"><span className="block font-semibold">{f.q}</span><span className="block truncate text-sm text-mist-500">{f.a}</span></span>
          </button>
        ))}
      </div>
      <Drawer open={!!faq} onClose={() => setFaq(null)} title={faq?.id ? 'Edit question' : 'Add question'} footer={faq && <>
        {faq.id && <Button variant="ghost" className="mr-auto text-red-600" icon={<Trash className="h-4 w-4" />} onClick={() => { state.deleteFaq(faq.id); setFaq(null); }}>Delete</Button>}
        <Button variant="ghost" onClick={() => setFaq(null)}>Cancel</Button>
        <Button onClick={() => { if (!faq.q.trim() || !faq.a.trim()) return toast({ tone: 'warning', title: 'Add the question and the answer' }); state.upsertFaq({ ...faq, id: faq.id || uid('fq_') }); setFaq(null); toast({ title: 'Question saved' }); }}>Save</Button>
      </>}>
        {faq && (
          <div className="grid gap-4">
            <Field label="Category" htmlFor="fq-c"><Select id="fq-c" value={faq.category} onChange={(e) => setFaq({ ...faq, category: e.target.value as Faq['category'] })} options={['General', 'CCTV', 'Electrical', 'Security', 'Payments'].map((c) => ({ value: c, label: c }))} /></Field>
            <Field label="Question" htmlFor="fq-q"><Input id="fq-q" value={faq.q} onChange={(e) => setFaq({ ...faq, q: e.target.value })} /></Field>
            <Field label="Answer" htmlFor="fq-a"><Textarea id="fq-a" rows={6} value={faq.a} onChange={(e) => setFaq({ ...faq, a: e.target.value })} /></Field>
          </div>
        )}
      </Drawer>
    </>
  );
}

// ---- look and search ---------------------------------------------------------------

function LookTab() {
  const theme = useDraft('theme');
  const seo = useDraft('seo');
  const footer = useDraft('footer');
  const dirty = theme.dirty || seo.dirty || footer.dirty;
  const accents = useMemo(() => Object.entries(ACCENTS) as [AccentId, (typeof ACCENTS)[AccentId]][], []);
  return (
    <div className="grid gap-6 pb-24 xl:grid-cols-2">
      <Section title="Accent colour" description="Used for buttons, highlights and the glowing headline across the website and admin.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {accents.map(([id, a]) => (
            <button key={id} type="button" onClick={() => theme.setDraft({ accent: id })} aria-pressed={theme.draft.accent === id} className={cn('rounded-2xl p-3 text-left ring-2 transition', theme.draft.accent === id ? 'ring-ink-950' : 'ring-black/[0.06] hover:ring-black/20')}>
              <span className="block h-14 rounded-xl" style={{ background: `linear-gradient(90deg, ${a.gradient[0]}, ${a.gradient[1]}, ${a.gradient[2]})` }} />
              <span className="mt-2 flex items-center justify-between text-sm font-medium">{a.name}{theme.draft.accent === id && <Check className="h-4 w-4" />}</span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-[13px] text-mist-500">Logo amber matches your logo. Save to see the new colour everywhere.</p>
      </Section>
      <div className="space-y-6">
        <Section title="Google and sharing" description="How the website appears in Google results and when a link is shared on WhatsApp.">
          <div className="grid gap-4">
            <Field label="Title" htmlFor="seo-t" hint={`${seo.draft.title.length} characters. Around 60 is ideal.`}><Input id="seo-t" value={seo.draft.title} onChange={(e) => seo.setDraft({ ...seo.draft, title: e.target.value })} /></Field>
            <Field label="Description" htmlFor="seo-d" hint={`${seo.draft.description.length} characters. Around 155 is ideal.`}><Textarea id="seo-d" rows={3} value={seo.draft.description} onChange={(e) => seo.setDraft({ ...seo.draft, description: e.target.value })} /></Field>
            <div>
              <p className="mb-2 text-sm font-medium text-ink-900">Share image</p>
              <ImageField value={seo.draft.image} onChange={(image) => seo.setDraft({ ...seo.draft, image })} aspect="aspect-[1200/630]" empty="Add a share image" hint="Shown when someone shares your website link. Used once the site is live." />
            </div>
            <div className="rounded-2xl bg-mist-50 p-4">
              <p className="text-[13px] text-mist-500">Preview in Google</p>
              <p className="mt-1 truncate text-[17px] text-[#1a0dab]">{seo.draft.title}</p>
              <p className="line-clamp-2 text-[13px] text-mist-700">{seo.draft.description}</p>
            </div>
          </div>
        </Section>
        <Section title="Footer">
          <Field label="Short description" htmlFor="ft-b"><Textarea id="ft-b" rows={3} value={footer.draft.blurb} onChange={(e) => footer.setDraft({ blurb: e.target.value })} /></Field>
        </Section>
      </div>
      <SaveBar
        dirty={dirty}
        onSave={() => {
          if (theme.dirty) theme.save();
          if (seo.dirty) seo.save();
          if (footer.dirty) footer.save();
        }}
        onDiscard={() => {
          theme.discard();
          seo.discard();
          footer.discard();
        }}
      />
    </div>
  );
}

const TABS: { value: Tab; label: string; view: string }[] = [
  { value: 'home', label: 'Home page', view: '/' },
  { value: 'about', label: 'About and your photo', view: '/about' },
  { value: 'services', label: 'Services', view: '/services/cctv' },
  { value: 'work', label: 'Our work photos', view: '/work' },
  { value: 'reviews', label: 'Reviews', view: '/' },
  { value: 'faqs', label: 'FAQs', view: '/faq' },
  { value: 'look', label: 'Look and search', view: '/' },
];

export default function WebsiteAdmin() {
  useTitle('Website');
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'home') as Tab;
  const current = TABS.find((t) => t.value === tab)!;
  return (
    <>
      <PageHeader title="Pages and content" description="Everything visitors see: text, photos, sections, colour. Changes go live when you save." actions={<ViewLink to={current.view} />} />
      <Tabs value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} items={TABS.map((t) => ({ value: t.value, label: t.label }))} />
      <div className="mt-6">
        {tab === 'home' && <HomeTab />}
        {tab === 'about' && <AboutTab />}
        {tab === 'services' && <ServicesTab />}
        {tab === 'work' && <WorkTab />}
        {tab === 'reviews' && <ReviewsTab />}
        {tab === 'faqs' && <FaqsTab />}
        {tab === 'look' && <LookTab />}
      </div>
    </>
  );
}
