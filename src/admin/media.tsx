// Photo picking for the admin panel: upload (or drag in) photos, choose from the library,
// and fields for a single image or a gallery.
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, ImagePlus, LoaderCircle, Trash, Upload } from 'lucide-react';
import type { MediaRef } from '@/types';
import { useDB } from '@/store/db';
import { toast } from '@/store/ui';
import { importPhotos, refFor } from '@/lib/media';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlay';
import { Media } from '@/components/ui/Media';

/** Uploads photos into the library. Returns the new references. */
export function useUpload() {
  const addMedia = useDB((s) => s.addMedia);
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | File[] | null | undefined): Promise<MediaRef[]> => {
    const list = Array.from(files ?? []);
    if (!list.length) return [];
    setBusy(true);
    try {
      const { items, failed } = await importPhotos(list);
      if (items.length) addMedia(items);
      if (failed.length) toast({ tone: 'warning', title: `${failed.length} file${failed.length > 1 ? 's' : ''} skipped`, description: 'Only photos up to 30 MB can be added.' });
      else if (items.length) toast({ title: `${items.length} photo${items.length > 1 ? 's' : ''} added`, description: 'Resized for the web and saved in your photo library.' });
      return items.map((i) => refFor(i.id));
    } finally {
      setBusy(false);
    }
  };
  return { upload, busy };
}

/** A drop zone that also opens the file chooser. */
export function DropZone({ onFiles, busy, multiple = true, children, className }: { onFiles: (files: FileList) => void; busy?: boolean; multiple?: boolean; children?: ReactNode; className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files);
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={cn('grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-6 text-center transition', over ? 'border-flame-500 bg-flame-50' : 'border-black/15 hover:border-black/30 hover:bg-ink-900/[0.02]', className)}
    >
      <input ref={input} type="file" accept="image/*" multiple={multiple} className="sr-only" onChange={(e) => e.target.files && onFiles(e.target.files)} />
      {busy ? (
        <span className="inline-flex items-center gap-2 text-[15px] sm:text-sm font-medium text-ink-600"><LoaderCircle className="h-4 w-4 animate-spin" />Preparing photos…</span>
      ) : (
        children ?? (
          <span className="text-[15px] sm:text-sm text-ink-600">
            <Upload className="mx-auto mb-2 h-6 w-6 text-ink-500" />
            <span className="font-semibold text-ink-900">Choose photos</span><span className="hidden sm:inline"> or drop them here</span>
            <span className="mt-1 block text-[13px] text-ink-500">JPG, PNG, HEIC from your phone. They are resized for the web automatically.</span>
          </span>
        )
      )}
    </div>
  );
}

/** Choose one or more photos from the library, or upload new ones. */
export function MediaPicker({ open, onClose, onPick, multiple, title }: { open: boolean; onClose: () => void; onPick: (refs: MediaRef[]) => void; multiple?: boolean; title?: string }) {
  const media = useDB((s) => s.media);
  const { upload, busy } = useUpload();
  const [picked, setPicked] = useState<MediaRef[]>([]);
  const toggle = (ref: MediaRef) => setPicked((p) => (p.includes(ref) ? p.filter((x) => x !== ref) : multiple ? [...p, ref] : [ref]));
  const finish = (refs: MediaRef[]) => {
    if (!refs.length) return;
    onPick(refs);
    setPicked([]);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={() => {
        setPicked([]);
        onClose();
      }}
      size="xl"
      title={title ?? (multiple ? 'Choose photos' : 'Choose a photo')}
      description="Upload new photos or pick from your library."
      footer={
        <>
          <span className="mr-auto text-[15px] sm:text-sm text-ink-500">{picked.length ? `${picked.length} selected` : `${media.length} in your library`}</span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!picked.length} onClick={() => finish(picked)}>{multiple ? 'Use selected' : 'Use photo'}</Button>
        </>
      }
    >
      <DropZone busy={busy} multiple={multiple} onFiles={async (files) => {
        const refs = await upload(files);
        if (!refs.length) return;
        if (multiple) setPicked((p) => [...refs, ...p]);
        else finish(refs.slice(0, 1));
      }} />
      {media.length > 0 && (
        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {media.map((m) => {
            const ref = refFor(m.id);
            const on = picked.includes(ref);
            return (
              <button key={m.id} type="button" onClick={() => toggle(ref)} onDoubleClick={() => finish([ref])} className={cn('group relative aspect-square overflow-hidden rounded-2xl ring-2 transition', on ? 'ring-flame-500' : 'ring-transparent hover:ring-black/15')} aria-pressed={on} title={m.name}>
                <Media src={ref} alt={m.name} className="h-full w-full" />
                {on && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-flame-500 text-ink-950"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

/** One image: preview with change and remove. */
export function ImageField({ value, onChange, aspect = 'aspect-[16/9]', empty = 'No photo yet', hint }: { value?: MediaRef; onChange: (ref: MediaRef | undefined) => void; aspect?: string; empty?: string; hint?: string }) {
  const [open, setOpen] = useState(false);
  const { upload, busy } = useUpload();
  return (
    <div>
      {value ? (
        <div className={cn('group relative overflow-hidden rounded-2xl bg-mist-100', aspect)}>
          <Media src={value} alt="" className="absolute inset-0 h-full w-full" fallback={<div className="absolute inset-0 grid place-items-center text-[15px] sm:text-sm text-ink-500">Photo not found on this device</div>} />
          <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-ink-950/60 to-transparent p-3 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <Button size="sm" variant="light" icon={<ImagePlus className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>Change</Button>
            <Button size="sm" variant="light" icon={<Trash className="h-3.5 w-3.5" />} onClick={() => onChange(undefined)}>Remove</Button>
          </div>
        </div>
      ) : (
        <DropZone busy={busy} multiple={false} className={aspect} onFiles={async (files) => {
          const refs = await upload(files);
          if (refs[0]) onChange(refs[0]);
        }}>
          <span className="text-[15px] sm:text-sm text-ink-600">
            <ImagePlus className="mx-auto mb-2 h-6 w-6 text-ink-500" />
            <span className="font-semibold text-ink-900">{empty}</span>
            <span className="mt-1 block text-[13px]">Upload one, or{' '}
              <button type="button" className="link" onClick={(e) => { e.stopPropagation(); setOpen(true); }}>pick from your library</button>
            </span>
          </span>
        </DropZone>
      )}
      {hint && <p className="mt-2 text-[13px] text-ink-500">{hint}</p>}
      <MediaPicker open={open} onClose={() => setOpen(false)} onPick={(refs) => onChange(refs[0])} />
    </div>
  );
}

/** Several photos: add, reorder, remove. The first one is the cover. */
export function GalleryField({ value, onChange, coverLabel = 'Cover' }: { value: MediaRef[]; onChange: (refs: MediaRef[]) => void; coverLabel?: string }) {
  const [open, setOpen] = useState(false);
  const { upload, busy } = useUpload();
  const move = (i: number, d: number) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {value.map((ref, i) => (
          <div key={ref + i} className="group relative aspect-square overflow-hidden rounded-2xl bg-mist-100">
            <Media src={ref} alt="" className="absolute inset-0 h-full w-full" />
            {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[12px] font-medium text-white">{coverLabel}</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-ink-950/60 to-transparent p-1.5">
              <span className="flex gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-10 w-10 place-items-center sm:h-7 sm:w-7 rounded-full bg-white/90 text-ink-900 disabled:opacity-30" aria-label="Move earlier"><ArrowLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="grid h-10 w-10 place-items-center sm:h-7 sm:w-7 rounded-full bg-white/90 text-ink-900 disabled:opacity-30" aria-label="Move later"><ArrowRight className="h-3.5 w-3.5" /></button>
              </span>
              <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="grid h-10 w-10 place-items-center sm:h-7 sm:w-7 rounded-full bg-white/90 text-red-600" aria-label="Remove photo"><Trash className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
        <DropZone busy={busy} className="aspect-square p-3" onFiles={async (files) => {
          const refs = await upload(files);
          if (refs.length) onChange([...value, ...refs]);
        }}>
          <span className="text-[13px] text-ink-600">
            <ImagePlus className="mx-auto mb-1.5 h-5 w-5 text-ink-500" />
            <span className="font-semibold text-ink-900">Add photos</span>
            <span className="mt-0.5 hidden sm:block">or drop them</span>
          </span>
        </DropZone>
      </div>
      <button type="button" className="link mt-1.5 inline-flex h-11 items-center text-[15px] sm:text-sm" onClick={() => setOpen(true)}>Pick from your photo library</button>
      <MediaPicker open={open} multiple onClose={() => setOpen(false)} onPick={(refs) => onChange([...value, ...refs.filter((r) => !value.includes(r))])} />
    </div>
  );
}
