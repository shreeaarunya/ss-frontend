import type { SVGProps } from 'react';
import { Link } from 'react-router-dom';
import markDark from '@/assets/brand/logo-mark.png';
import markLight from '@/assets/brand/logo-mark-light.png';
import type { PropertyType, ServiceId } from '@/types';
import { cn } from '@/lib/utils';
import { SERVICE_BY_ID } from '@/data/content';

export function LogoMark({ light, className }: { light?: boolean; className?: string }) {
  return <img src={light ? markLight : markDark} alt="" aria-hidden className={cn('h-10 w-auto select-none', className)} draggable={false} />;
}

/** Bulb mark from the logo, with the wordmark set in the matching condensed face. */
export function Logo({ light, to = '/', subtitle = 'Electrical · CCTV · Security', compact, className }: { light?: boolean; to?: string; subtitle?: string | null; compact?: boolean; className?: string }) {
  return (
    <Link to={to} className={cn('group inline-flex items-center', compact ? 'gap-2' : 'gap-2.5', className)} aria-label="Sutar Solutions, home">
      <LogoMark light={light} className={cn('transition duration-300 group-hover:scale-[1.04]', compact ? 'h-8' : 'h-10')} />
      <span className="leading-none">
        <span className={cn('block font-brand font-bold tracking-[0.05em]', compact ? 'text-[19px]' : 'text-[23px]', light ? 'text-white' : 'text-ink-950')}>SUTAR SOLUTIONS</span>
        {subtitle && !compact && <span className={cn('mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.2em]', light ? 'text-white/60' : 'text-mist-500')}>{subtitle}</span>}
      </span>
    </Link>
  );
}

export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

const accent = 'rgb(var(--accent-500))';

/** Simple line illustrations of property types, used in the estimator and project cards. */
export function PropertyArt({ type, className }: { type: PropertyType; className?: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 64 64" className={cn('h-10 w-10', className)} aria-hidden>
      <g {...common}>
        {type === 'flat' && (
          <>
            <rect x="16" y="9" width="32" height="47" rx="2" />
            <path d="M22 16h6v5h-6zM36 16h6v5h-6zM22 26h6v5h-6zM22 36h6v5h-6zM36 36h6v5h-6z" />
            <path d="M28 56v-7h8v7M8 56h48" />
            <rect x="36" y="26" width="6" height="5" fill={accent} stroke={accent} />
          </>
        )}
        {type === 'house' && (
          <>
            <path d="M9 30 32 12l23 18" />
            <path d="M15 26v30h34V26" />
            <path d="M27 56V42h10v14M8 56h48" />
            <path d="M19 33h7v7h-7z" />
            <rect x="38" y="33" width="7" height="7" fill={accent} stroke={accent} />
          </>
        )}
        {type === 'shop' && (
          <>
            <rect x="21" y="8" width="22" height="6" rx="1" />
            <path d="M10 16h44l-3 8H13z" />
            <path d="M13 24c0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0" stroke={accent} />
            <path d="M13 27v29h38V27" />
            <path d="M17 33h15v11H17zM37 56V38h10v18M8 56h48" />
          </>
        )}
        {type === 'office' && (
          <>
            <rect x="18" y="8" width="28" height="48" rx="2" />
            <path d="M18 18h28M18 28h28M18 38h28M27 8v40M37 8v40" />
            <path d="M28 56v-8h8v8M8 56h48" />
            <path d="M37 18h9v10h-9z" fill={accent} stroke={accent} />
          </>
        )}
        {type === 'school' && (
          <>
            <path d="M8 28h48v28H8z" />
            <path d="M21 28l11-10 11 10" />
            <path d="M32 18V7" />
            <path d="M32 7h9l-2.5 3 2.5 3h-9z" fill={accent} stroke={accent} />
            <path d="M28 56V45h8v11M13 34h8v6h-8zM43 34h8v6h-8zM4 56h56" />
            <circle cx="32" cy="35" r="3" />
          </>
        )}
        {type === 'commercial' && (
          <>
            <path d="M8 56V27l24-13 24 13v29" />
            <path d="M19 56V36h26v20" />
            <path d="M19 41h26M19 46h26M19 51h26" stroke={accent} />
            <path d="M4 56h56M29 25h6" />
          </>
        )}
      </g>
    </svg>
  );
}

export function ServiceBadge({ service, size = 'md', className }: { service: ServiceId; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const Icon = SERVICE_BY_ID[service].icon;
  const s = { sm: 'h-8 w-8 rounded-lg', md: 'h-11 w-11 rounded-xl', lg: 'h-14 w-14 rounded-2xl' }[size];
  const i = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7' }[size];
  return (
    <span className={cn('relative grid shrink-0 place-items-center bg-ink-950 text-white', s, className)}>
      <Icon className={i} />
      <span className="absolute -bottom-px left-1/2 h-[3px] w-1/2 -translate-x-1/2 rounded-full bg-filament-x" />
    </span>
  );
}
