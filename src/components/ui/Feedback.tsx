import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { CircleCheck, CircleExclamationPoint, Info, TriangleExclamationPoint, X } from 'lucide-react';
import { useUI } from '@/store/ui';
import { cn, formatINR } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'flame' | 'ink' | 'green' | 'red' | 'amber' | 'blue' | 'violet';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-mist-100 text-ink-700 ring-mist-200',
  flame: 'bg-flame-50 text-flame-700 ring-flame-200',
  ink: 'bg-ink-50 text-ink-800 ring-ink-100',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
};

const dots: Record<BadgeTone, string> = {
  neutral: 'bg-mist-400',
  flame: 'bg-flame-500',
  ink: 'bg-ink-700',
  green: 'bg-emerald-500',
  red: 'bg-red-500',
  amber: 'bg-amber-500',
  blue: 'bg-sky-500',
  violet: 'bg-violet-500',
};

export function Badge({ tone = 'neutral', dot, children, className }: { tone?: BadgeTone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', tones[tone], className)}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dots[tone])} />}
      {children}
    </span>
  );
}

export function EmptyState({ icon, title, text, action, className }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-900/15 px-6 py-12 text-center', className)}>
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-mist-100 text-ink-500">{icon}</div>}
      <p className="font-semibold text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[15px] leading-relaxed text-ink-500 sm:text-sm">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const toastIcon = {
  success: <CircleCheck className="h-5 w-5 text-emerald-500" />,
  info: <Info className="h-5 w-5 text-sky-500" />,
  warning: <TriangleExclamationPoint className="h-5 w-5 text-amber-500" />,
  error: <CircleExclamationPoint className="h-5 w-5 text-red-500" />,
};

export function Toaster() {
  const { toasts, dismiss } = useUI();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-5 sm:left-auto sm:right-5 sm:top-auto sm:items-end" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-mist-200 bg-white p-4 shadow-lift"
          >
            {toastIcon[t.tone]}
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-snug text-ink-950">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm leading-snug text-ink-600">{t.description}</p>}
              {t.action && (
                <a
                  href={t.action.href}
                  target={t.action.href.startsWith('http') ? '_blank' : undefined}
                  rel="noopener noreferrer"
                  onClick={() => { t.action?.onClick?.(); dismiss(t.id); }}
                  className="-mb-2 inline-flex h-11 items-center text-[15px] font-semibold text-flame-700 hover:underline"
                >
                  {t.action.label}
                </a>
              )}
            </div>
            <button type="button" onClick={() => dismiss(t.id)} className="-m-3 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-400 hover:text-ink-900" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Smoothly animates between rupee amounts. */
export function AnimatedINR({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  const still = useReducedMotion();
  useEffect(() => {
    const controls = animate(prev.current, value, { duration: still ? 0 : 0.45, ease: 'easeOut', onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => controls.stop();
  }, [value, still]);
  return <span className={cn('tabular-nums', className)}>{formatINR(shown)}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-mist-100', className)} />;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-2xl border border-mist-200 bg-white shadow-soft', className)}>{children}</div>;
}
