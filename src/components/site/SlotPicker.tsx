import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { addDays, cn, dayKey } from '@/lib/utils';
import { useDB } from '@/store/db';
import { isAdminLoaded } from '@/store/sync';
import { busySlots } from '@/lib/actions';
import { PREVIEW } from '@/lib/config';

function slotHour(slot: string): number {
  const m = slot.match(/(\d+)(?::(\d+))?\s*(AM|PM)/i);
  if (!m) return 12;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h + Number(m[2] ?? 0) / 60;
}

/**
 * The next ten open days of visit slots. Closed days, fully booked days and days whose slots
 * have all passed are left out, so the first day shown always has a time to pick.
 */
export function SlotPicker({ onPick, current, busy, token }: { onPick: (date: string, slot: string) => void; current?: { date: string; slot: string }; busy?: boolean; token?: string }) {
  const settings = useDB((s) => s.settings);
  const leads = useDB((s) => s.leads);
  const jobs = useDB((s) => s.jobs);
  // A customer's browser only holds their own records, so with the backend the taken times come
  // from the server (leaving out this customer's own visit). The admin has everything locally.
  const remoteOn = !PREVIEW && !isAdminLoaded();
  const [remote, setRemote] = useState<{ date: string; slot: string }[]>([]);
  useEffect(() => {
    if (!remoteOn) return;
    let live = true;
    busySlots(token).then((r) => { if (live) setRemote(r); }).catch(() => undefined);
    return () => { live = false; };
  }, [remoteOn, token]);

  const unavailable = useMemo(() => {
    const capacity = Math.max(1, settings.team.filter((t) => t.role !== 'Owner').length);
    const now = new Date();
    const today = dayKey(now);
    const count = (d: string, s: string) => remoteOn
      ? remote.filter((b) => b.date === d && b.slot === s).length
      : leads.filter((l) => l.visit?.status === 'booked' && l.visit.date === d && l.visit.slot === s).length + jobs.filter((j) => j.date === d && j.slot === s && (j.status === 'scheduled' || j.status === 'in-progress')).length;
    return (d: string, s: string) => (d === today && slotHour(s) <= now.getHours() + 1) || count(d, s) >= capacity;
  }, [leads, jobs, settings.team, remoteOn, remote]);

  const days = useMemo(() => {
    const out: Date[] = [];
    for (let i = 0; out.length < 10 && i < 28; i++) {
      const d = addDays(new Date(), i);
      if (settings.closedDays.includes(d.getDay())) continue;
      if (!settings.slots.some((s) => !unavailable(dayKey(d), s))) continue;
      out.push(d);
    }
    return out;
  }, [settings.closedDays, settings.slots, unavailable]);

  const [picked, setPicked] = useState(current?.date ?? '');
  const [slot, setSlot] = useState(current?.slot ?? '');
  // The taken times arrive a moment later, so a day can drop out of the list: then the first one counts.
  const day = days.some((d) => dayKey(d) === picked) ? picked : dayKey(days[0] ?? addDays(new Date(), 1));
  const unchanged = !!current && day === current.date && slot === current.slot;
  const ready = !!slot && !unchanged && !unavailable(day, slot);

  return (
    <div className="space-y-4">
      <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pt-0.5" role="group" aria-label="Day of the visit">
        {days.map((d) => {
          const k = dayKey(d);
          const active = k === day;
          return (
            <button key={k} type="button" onClick={() => { setPicked(k); setSlot(''); }} aria-pressed={active} className={cn('flex w-[66px] shrink-0 flex-col items-center rounded-2xl py-2.5 transition', active ? 'bg-ink-900 text-white' : 'bg-white text-ink-950 ring-1 ring-inset ring-ink-900/[0.12] hover:ring-ink-900/30')}>
              <span className={cn('text-[13px] font-medium', active ? 'text-white/75' : 'text-ink-500')}>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="text-[21px] font-semibold leading-tight tabular-nums">{d.getDate()}</span>
              <span className={cn('text-[13px]', active ? 'text-white/75' : 'text-ink-500')}>{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Time of the visit">
        {settings.slots.map((s) => {
          const off = unavailable(day, s);
          const active = slot === s && !off;
          return (
            <button key={s} type="button" disabled={off} onClick={() => setSlot(s)} aria-pressed={active} className={cn('min-h-[50px] rounded-2xl px-3 py-2 text-[16px] font-semibold transition disabled:cursor-not-allowed', active ? 'bg-flame-500 text-ink-950' : off ? 'bg-mist-100 text-ink-400' : 'bg-white text-ink-950 ring-1 ring-inset ring-ink-900/[0.12] hover:ring-ink-900/30')}>
              <span className={cn(off && 'line-through')}>{s}</span>
              {off && <span className="block text-[13px] font-normal leading-tight text-ink-500">Not free</span>}
            </button>
          );
        })}
      </div>
      <Button full size="lg" disabled={!ready} loading={busy} icon={<CalendarCheck className="h-[18px] w-[18px]" />} onClick={() => ready && onPick(day, slot)}>
        {current ? 'Move my visit' : 'Book this slot'}
      </Button>
    </div>
  );
}
