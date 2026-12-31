import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

function useOverlay(open: boolean, onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-running the effect. Callers usually pass an inline
  // arrow, and re-running on every render would pull focus back to the first field while typing.
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    // Once, when the panel opens: the first field, or the panel itself when there is nothing to fill in.
    const t = setTimeout(() => {
      const el = panel.current?.querySelector<HTMLElement>('input:not([type=file]):not([type=checkbox]), select, textarea');
      (el ?? panel.current)?.focus();
    }, 60);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
  }, [open]);
  return panel;
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

function OverlayHead({ title, description, onClose, className }: Pick<OverlayProps, 'title' | 'description' | 'onClose'> & { className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-ink-900/[0.07] px-5 pb-4 pt-5 sm:px-6', className)}>
      <div className="min-w-0">
        <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">{title}</h2>
        {description && <p className="mt-1.5 text-[15px] leading-snug text-ink-500 sm:text-sm">{description}</p>}
      </div>
      <button data-close type="button" onClick={onClose} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-ink-900/[0.06] hover:text-ink-900" aria-label="Close">
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

/** The buttons fill the width on phones. */
function OverlayFoot({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ink-900/[0.07] bg-mist-50/60 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 max-sm:[&>*]:h-12 max-sm:[&>*]:flex-1 sm:px-6">{children}</div>;
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: OverlayProps) {
  const panel = useOverlay(open, onClose);
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-ink-950/45 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            className={cn('relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-lift outline-none sm:rounded-[28px]', width)}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
          >
            <OverlayHead title={title} description={description} onClose={onClose} />
            <div className="overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
            {footer ? <OverlayFoot>{footer}</OverlayFoot> : <div className="pb-[env(safe-area-inset-bottom)]" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, description, children, footer, size = 'md' }: OverlayProps) {
  const panel = useOverlay(open, onClose);
  const width = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-3xl' }[size];
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <motion.div className="absolute inset-0 bg-ink-950/35 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            className={cn('relative flex h-full w-full flex-col bg-white shadow-lift outline-none', width)}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
          >
            <OverlayHead title={title} description={description} onClose={onClose} className="pt-[max(1.25rem,env(safe-area-inset-top))]" />
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
            {footer ? <OverlayFoot>{footer}</OverlayFoot> : <div className="pb-[env(safe-area-inset-bottom)]" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
