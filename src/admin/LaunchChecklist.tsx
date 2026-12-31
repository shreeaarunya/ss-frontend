// The live dashboard shows what is still open before the website is really finished.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Trash } from 'lucide-react';
import { useDB } from '@/store/db';
import { emailFirst, useFeatures } from '@/store/features';
import { toast } from '@/store/ui';
import { SAMPLE_TEAM } from '@/data/content';
import { cn, plural } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

const HIDDEN = 'sutar-launch-list-hidden';
const isSampleMember = (id: string) => SAMPLE_TEAM.some((m) => m.id === id);

export function LaunchChecklist() {
  const s = useDB((x) => x.settings);
  const priceItems = useDB((x) => x.priceItems);
  const projects = useDB((x) => x.projects);
  const testimonials = useDB((x) => x.testimonials);
  const features = useFeatures();
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(HIDDEN) === '1';
    } catch {
      return false;
    }
  });

  const samples = {
    jobs: projects.filter((p) => p.sample).length,
    reviews: testimonials.filter((t) => t.sample).length,
    team: s.team.filter((m) => isSampleMember(m.id)).length,
  };
  const made = [samples.jobs && plural(samples.jobs, 'job'), samples.reviews && plural(samples.reviews, 'review'), samples.team && plural(samples.team, 'technician')].filter(Boolean).join(', ');
  const toCheck = priceItems.filter((p) => p.check).length;

  const items = [
    { title: 'Connect email', text: 'Alerts to you, and every message to customers until WhatsApp works.', to: '/admin/settings#connections', done: features.email },
    { title: 'Connect WhatsApp', text: emailFirst(features) ? 'Until then, everything goes by email.' : 'Messages go out by themselves.', to: '/admin/settings#connections', done: features.whatsapp },
    { title: 'Add your UPI ID', text: 'Quotations and invoices get a scan-to-pay code.', to: '/admin/settings#payments', done: !!s.upiId },
    { title: toCheck ? `Confirm ${plural(toCheck, 'price')}` : 'Confirm the prices', text: 'These rates are estimates until you check them.', to: '/admin/prices', done: toCheck === 0 },
    { title: 'Add your technicians', text: 'To give them jobs and send job cards.', to: '/admin/settings#team', done: s.team.some((m, i) => i > 0 && !isSampleMember(m.id)) },
    { title: 'Add photos of a finished job', text: 'Real work wins customers.', to: '/admin/website?tab=work', done: projects.some((p) => !p.sample && p.published) },
    { title: 'Add your Google review link', text: 'Goes to customers when a job is done.', to: '/admin/settings#reviews', done: !!s.googleReviewUrl },
  ];
  const open = items.filter((i) => !i.done);
  if (!made && (hidden || !open.length)) return null;

  const removeSamples = () => {
    const db = useDB.getState();
    projects.filter((p) => p.sample).forEach((p) => db.deleteProject(p.id));
    testimonials.filter((t) => t.sample).forEach((t) => db.deleteTestimonial(t.id));
    if (samples.team) db.updateSettings({ team: s.team.filter((m) => !isSampleMember(m.id)) });
    toast({ title: 'Samples removed', description: 'Your website only shows real work now.' });
  };
  const hide = () => {
    try {
      localStorage.setItem(HIDDEN, '1');
    } catch {
      /* private mode: it comes back next time */
    }
    setHidden(true);
  };

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-ink-900/[0.1] bg-white">
      {made && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 px-5 py-4 text-amber-950">
          <p className="min-w-0 flex-1 basis-60 text-[14px] leading-relaxed"><span className="font-semibold">Your website still shows made-up samples</span> ({made}). Remove them before customers see it.</p>
          <Button variant="dark" icon={<Trash className="h-4 w-4" />} onClick={removeSamples}>Remove samples</Button>
        </div>
      )}
      {!hidden && open.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-4 px-5 pb-1 pt-4">
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-ink-950">Finish your set-up</h2>
              <div className="mt-2 flex items-center gap-3">
                <span className="h-1.5 max-w-[220px] flex-1 overflow-hidden rounded-full bg-mist-200"><span className="block h-full rounded-full bg-flame-500" style={{ width: `${((items.length - open.length) / items.length) * 100}%` }} /></span>
                <span className="text-[13px] tabular-nums text-ink-500">{items.length - open.length} of {items.length}</span>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={hide}>Hide</Button>
          </div>
          <ul className="grid p-2 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((i) => (
              <li key={i.title}>
                <Link to={i.to} className="flex min-h-[56px] items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-mist-50">
                  <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full', i.done ? 'bg-emerald-600 text-white' : 'ring-2 ring-inset ring-ink-900/15')}>{i.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[15px] font-medium', i.done ? 'text-ink-400 line-through' : 'text-ink-950')}>{i.title}</span>
                    {!i.done && <span className="block text-[13px] leading-snug text-ink-500">{i.text}</span>}
                  </span>
                  {!i.done && <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" />}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
