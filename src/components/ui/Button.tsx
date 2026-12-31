import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'accent' | 'dark' | 'outline' | 'ghost' | 'whatsapp' | 'danger' | 'light' | 'soft' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl' | 'icon' | 'icon-sm';

const base =
  'group/btn inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-[-0.01em] transition duration-200 select-none whitespace-nowrap [&>svg]:shrink-0 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame-500/60 focus-visible:ring-offset-2 active:scale-[0.98]';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-ink-900 text-white shadow-[0_8px_20px_-10px_rgba(11,45,54,0.6)] hover:bg-ink-800',
  accent: 'bg-flame-500 text-ink-950 shadow-[0_10px_24px_-12px_rgb(var(--accent-500)/0.9)] hover:bg-flame-400',
  dark: 'bg-ink-900 text-white hover:bg-ink-800',
  outline: 'bg-white text-ink-900 ring-1 ring-inset ring-ink-900/15 hover:bg-mist-50 hover:ring-ink-900/25',
  ghost: 'text-ink-800 hover:bg-ink-900/[0.06]',
  whatsapp: 'bg-[#15803d] text-white hover:bg-[#166534]',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  light: 'bg-white text-ink-950 hover:bg-mist-100',
  soft: 'bg-flame-50 text-flame-800 hover:bg-flame-100',
  glass: 'bg-white/10 text-white ring-1 ring-inset ring-white/25 backdrop-blur-md hover:bg-white/20',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 px-4 text-[14px] lg:h-9 lg:text-[13px]',
  md: 'h-11 px-5 text-[15px]',
  lg: 'h-12 px-6 text-[16px]',
  xl: 'h-14 px-7 text-[17px] sm:px-8',
  icon: 'h-11 w-11',
  'icon-sm': 'h-10 w-10 lg:h-8 lg:w-8',
};

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', full?: boolean, className?: string) {
  return cn(base, variants[variant], sizes[size], full && 'w-full', className);
}

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  className?: string;
  children?: ReactNode;
}

export function Button({ variant, size, full, icon, iconRight, loading, className, children, type = 'button', disabled, ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, size, full, className)} disabled={disabled || loading} {...rest}>
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
      {iconRight}
    </button>
  );
}

export function ButtonLink({ to, state, variant, size, full, icon, iconRight, className, children, onClick, ...rest }: Common & { to: string; state?: unknown; onClick?: () => void; 'aria-label'?: string; title?: string }) {
  return (
    <Link to={to} state={state} onClick={onClick} className={buttonClass(variant, size, full, className)} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}

export function ButtonA({ variant, size, full, icon, iconRight, className, children, ...rest }: Common & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const external = rest.href?.startsWith('http');
  return (
    <a className={buttonClass(variant, size, full, className)} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>
      {icon}
      {children}
      {iconRight}
    </a>
  );
}

/** Apple-style text link with a chevron: "Learn more ›". Internal paths use the router. */
export function ArrowLink({ to, children, className, light, onClick }: { to: string; children: ReactNode; className?: string; light?: boolean; onClick?: () => void }) {
  const cls = cn('group inline-flex items-center gap-1 text-[16px] font-semibold tracking-[-0.01em] transition', light ? 'text-white hover:text-flame-300' : 'text-ink-900 hover:text-flame-700', className);
  const inner = (
    <>
      <span className="group-hover:underline group-hover:underline-offset-4">{children}</span>
      <ChevronRight className={cn('h-[1.05em] w-[1.05em] transition group-hover:translate-x-1', light ? 'text-flame-300' : 'text-flame-600')} strokeWidth={2.5} aria-hidden />
    </>
  );
  if (to.startsWith('http') || to.startsWith('tel:') || to.startsWith('mailto:')) {
    return (
      <a href={to} className={cls} onClick={onClick} {...(to.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {inner}
      </a>
    );
  }
  return (
    <Link to={to} className={cls} onClick={onClick}>
      {inner}
    </Link>
  );
}
