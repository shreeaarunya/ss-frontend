import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronsUpDown, MapPin } from 'lucide-react';
import type { Area } from '@/types';
import { cn } from '@/lib/utils';
import { inputBase } from './Field';

/** Searchable picker for Goa localities, grouped by district. */
export function AreaPicker({ areas, value, onChange, id, invalid }: { areas: Area[]; value: string; onChange: (v: string) => void; id?: string; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return areas.filter((a) => !t || a.name.toLowerCase().includes(t) || a.taluka.toLowerCase().includes(t));
  }, [areas, q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
    setQ('');
  };

  return (
    <div ref={box} className="relative">
      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        className={cn(inputBase, 'h-12 pl-10 pr-10', invalid && 'border-red-400')}
        placeholder="e.g. Porvorim"
        value={open ? q : value}
        onFocus={() => { setOpen(true); setQ(''); setActive(0); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && open && filtered[active]) { e.preventDefault(); choose(filtered[active].name); }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      <ChevronsUpDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1.5 max-h-[min(18rem,45dvh)] w-full overflow-auto overscroll-contain rounded-2xl border border-mist-200 bg-white p-1.5 shadow-lift">
          {filtered.length === 0 && <li className="px-3 py-2.5 text-[15px] text-ink-500">No match. Pick the nearest town.</li>}
          {filtered.map((a, i) => {
            const showHead = i === 0 || filtered[i - 1].district !== a.district;
            return (
              <li key={a.name}>
                {showHead && <div className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-wider text-ink-500">{a.district}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={a.name === value}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(a.name)}
                  className={cn('flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-[15px] lg:min-h-[36px] lg:text-sm', i === active ? 'bg-mist-100' : '', a.name === value && 'font-semibold')}
                >
                  <span>
                    {a.name}
                    <span className="ml-2 text-[13px] text-ink-500">{a.taluka}</span>
                  </span>
                  {a.name === value && <Check className="h-4 w-4 text-flame-500" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
