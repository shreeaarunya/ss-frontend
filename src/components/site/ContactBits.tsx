// Pieces shared by the forms that end the price estimator and the package builder.
import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Optional fields, folded away so the form asks for a name and a number first. */
export function MoreDetails({ label = 'Add an address, email or note', hint = 'Optional', open: startOpen = false, children, className }: { label?: string; hint?: string; open?: boolean; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <div className={cn('rounded-2xl bg-white ring-1 ring-inset ring-ink-900/[0.1]', className)}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id} className="flex min-h-[54px] w-full items-center gap-3 px-4 text-left">
        <span className="min-w-0 flex-1 text-[16px] font-medium leading-snug text-ink-950 sm:text-[15px]">{label}</span>
        <span className="text-[14px] text-ink-500">{hint}</span>
        <ChevronDown className={cn('h-[18px] w-[18px] shrink-0 text-ink-400 transition', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="grid gap-5 border-t border-ink-900/[0.07] px-4 pb-5 pt-4 sm:grid-cols-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** What happens after sending: three short promises. Only what really happens is listed. */
export function NextSteps({ items, className }: { items: { icon: typeof ChevronDown; title: string; text: ReactNode }[]; className?: string }) {
  return (
    <ul className={cn('grid gap-4 sm:grid-cols-3 sm:gap-5', className)}>
      {items.map((x) => (
        <li key={x.title} className="flex gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-flame-50 text-flame-700 ring-1 ring-flame-200"><x.icon className="h-[18px] w-[18px]" strokeWidth={1.9} /></span>
          <div className="min-w-0 text-[15px] leading-snug sm:text-sm"><p className="font-semibold text-ink-950">{x.title}</p><p className="mt-0.5 text-ink-500">{x.text}</p></div>
        </li>
      ))}
    </ul>
  );
}
