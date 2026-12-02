import { useMemo, useState } from 'react';
import { Trash } from 'lucide-react';
import type { MediaItem } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { useTitle } from '@/lib/hooks';
import { formatDate } from '@/lib/utils';
import { formatBytes, refFor } from '@/lib/media';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { Media } from '@/components/ui/Media';
import { PageHeader, StatCard } from '../ui';
import { DropZone, useUpload } from '../media';

/** Where a photo is used, so the owner knows before deleting it. */
function usage(state: ReturnType<typeof useDB.getState>, ref: string): string[] {
  const out: string[] = [];
  if (state.site.home.image === ref) out.push('Home page background');
  if (state.site.about.photo === ref) out.push('Your photo on About');
  if (state.site.about.gallery.includes(ref)) out.push('About page gallery');
  for (const [id, s] of Object.entries(state.site.services)) if (s.image === ref) out.push(`${id === 'cctv' ? 'CCTV' : id === 'electrical' ? 'Electrical' : 'Security'} page`);
  for (const p of state.projects) if (p.images.includes(ref)) out.push(`Job: ${p.title}`);
  for (const p of state.promotions) if (p.image === ref) out.push(`Promotion: ${p.title}`);
  if (state.site.seo.image === ref) out.push('Share image');
  return out;
}

export default function MediaLibrary() {
  useTitle('Photo library');
  const state = useDB();
  const { upload, busy } = useUpload();
  const [view, setView] = useState<MediaItem | null>(null);
  const total = useMemo(() => state.media.reduce((a, m) => a + m.size, 0), [state.media]);
  const used = view ? usage(state, refFor(view.id)) : [];

  return (
    <>
      <PageHeader title="Photo library" description="Every photo you upload, ready to use on any page. Photos are resized for the web automatically." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Photos" value={state.media.length} />
        <StatCard label="Space used" value={formatBytes(total)} sub="In this browser for the preview. Online storage once the backend is live." />
        <StatCard label="Jobs with photos" value={state.projects.filter((p) => p.images.length > 0).length} sub={`of ${state.projects.length} jobs`} />
      </div>
      <DropZone busy={busy} onFiles={(f) => void upload(f)} className="py-10" />
      {state.media.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {state.media.map((m) => (
            <button key={m.id} type="button" onClick={() => setView(m)} className="group overflow-hidden rounded-2xl bg-white text-left ring-1 ring-black/[0.06] transition hover:shadow-soft">
              <Media src={refFor(m.id)} alt={m.name} className="aspect-square w-full" imgClassName="transition duration-500 group-hover:scale-[1.04]" />
              <p className="truncate px-3 py-2 text-[12px] text-mist-600">{m.name}</p>
            </button>
          ))}
        </div>
      )}
      <Modal open={!!view} onClose={() => setView(null)} size="lg" title={view?.name ?? ''} description={view ? `${view.width} × ${view.height} · ${formatBytes(view.size)} · added ${formatDate(view.createdAt)}` : ''} footer={view && <>
        <Button
          variant="ghost"
          className="mr-auto text-red-600"
          icon={<Trash className="h-4 w-4" />}
          onClick={() => {
            state.removeMedia(view.id);
            setView(null);
            toast({ title: 'Photo deleted', description: used.length ? 'It was also removed from the pages that used it.' : undefined });
          }}
        >
          Delete photo
        </Button>
        <Button onClick={() => setView(null)}>Done</Button>
      </>}>
        {view && (
          <>
            <Media src={refFor(view.id)} alt={view.name} className="max-h-[60vh] w-full rounded-2xl" imgClassName="object-contain" />
            <p className="mt-4 text-sm font-medium">Used on</p>
            <p className="mt-1 text-sm text-mist-600">{used.length ? used.join(' · ') : 'Not used anywhere yet. Add it to a job, the About page or a promotion.'}</p>
          </>
        )}
      </Modal>
    </>
  );
}
