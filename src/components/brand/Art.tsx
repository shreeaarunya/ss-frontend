// Quiet background light and placeholders. Real photography does the heavy lifting;
// these only fill gaps until the owner uploads his own photos.
import type { PropertyType, ServiceId } from '@/types';
import { Cctv, ShieldCheck, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PropertyArt } from './Brand';

/** Soft teal and amber light for light sections. It fades out at the bottom, so the next section has no edge. */
export function SoftBackdrop({ className }: { className?: string }) {
  return (
    <div className={cn('mask-fade-b pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden>
      <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-ink-200/45 blur-[110px]" />
      <div className="absolute -right-32 top-24 h-[28rem] w-[28rem] rounded-full bg-flame-200/50 blur-[120px]" />
      <div className="absolute bottom-[-12rem] left-1/3 h-[26rem] w-[26rem] rounded-full bg-mist-200/80 blur-[100px]" />
    </div>
  );
}

/** Soft light for deep teal sections. */
export function GlowBackdrop({ className, position = 'bottom' }: { className?: string; position?: 'bottom' | 'top' | 'right' }) {
  const at = { bottom: '20% 120%', top: '80% -20%', right: '120% 40%' }[position];
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden>
      <div className="absolute inset-0" style={{ background: `radial-gradient(55% 70% at ${at}, rgb(var(--accent-500) / 0.18), transparent 70%)` }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(50% 60% at 90% 0%, rgba(111,140,147,0.30), transparent 70%)' }} />
    </div>
  );
}

const SERVICE_ICON: Record<ServiceId, typeof Cctv> = { cctv: Cctv, electrical: Zap, security: ShieldCheck };

/** Placeholder cover for a job without photos yet. */
export function WorkPlaceholder({ type, service, className, label = 'Photos coming soon' }: { type: PropertyType; service: ServiceId; className?: string; label?: string }) {
  const Icon = SERVICE_ICON[service];
  return (
    <div className={cn('relative grid h-full w-full place-items-center overflow-hidden bg-gradient-to-br from-mist-100 via-mist-50 to-ink-50', className)}>
      <div className="flex flex-col items-center gap-3 text-ink-700">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-soft ring-1 ring-ink-900/5">
          <Icon className="h-7 w-7 text-flame-600" strokeWidth={1.6} />
        </span>
        <PropertyArt type={type} className="h-10 w-10 text-ink-400" />
        {label && <span className="text-[12px] font-medium text-ink-500">{label}</span>}
      </div>
    </div>
  );
}

/** Shown on the About page until the owner adds a portrait. */
export function PortraitPlaceholder({ initials, className }: { initials: string; className?: string }) {
  return (
    <div className={cn('surface-dark relative grid h-full w-full place-items-center overflow-hidden', className)}>
      <span className="font-serif text-[clamp(6rem,14vw,10rem)] italic leading-none text-white/90">{initials}</span>
      <span className="absolute bottom-5 left-0 right-0 text-center text-[12px] font-medium uppercase tracking-[0.18em] text-white/55">Portrait coming soon</span>
    </div>
  );
}
