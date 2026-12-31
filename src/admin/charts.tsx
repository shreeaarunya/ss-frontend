// Hand-built charts for the admin panel. One hue for single series (the current
// period emphasised), and a validated 3-colour palette for services:
//   CCTV #2a78d6 · Electrical #eb6834 · Security #1baf7a (CVD-checked, all pairs).
// Every chart has a tooltip (point at or tap a bar), a legend when there is more than one series,
// and a table view where the numbers matter.
import { useState, type ReactNode } from 'react';
import type { ServiceId } from '@/types';
import { cn, formatINR, formatNumber } from '@/lib/utils';

export const SERVICE_COLORS: Record<ServiceId, string> = { cctv: '#2a78d6', electrical: '#eb6834', security: '#1baf7a' };
export const SERVICE_LABELS: Record<ServiceId, string> = { cctv: 'CCTV', electrical: 'Electrical', security: 'Security' };
const BASE = '#5794a2'; // ink-400: the quiet single-series hue
const EMPHASIS = '#0B2D36'; // ink-900: the period the title is about

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * p;
}

/** Opens above its bar; near either end of the chart it opens inwards, so it stays on the screen. */
function Tip({ i, n, children }: { i: number; n: number; children: ReactNode }) {
  const side = i < n / 4 ? 'left-0' : i >= (n * 3) / 4 ? 'right-0' : 'left-1/2 -translate-x-1/2';
  return <div className={cn('pointer-events-none absolute bottom-full z-20 mb-2 whitespace-nowrap rounded-lg bg-ink-900 px-2.5 py-1.5 text-[13px] font-medium text-white shadow-lift', side)}>{children}</div>;
}

/**
 * X-axis label under a bar. Labels are counted back from the latest bar so the
 * newest period is always named; on phones every other shown label is hidden.
 */
function AxisLabel({ label, i, n, every }: { label: string; i: number; n: number; every: number }) {
  const step = (n - 1 - i) / every;
  const shown = Number.isInteger(step);
  return (
    <span className="relative h-[18px] flex-1">
      {shown && (
        <span className={cn('absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap text-[12px] text-ink-500', (n > 12 ? step % 3 !== 0 : n > 6 && step % 2 === 1) && 'hidden sm:inline')}>{label}</span>
      )}
    </span>
  );
}

/** Vertical bars for one series over time; the last bar is emphasised. */
export function BarChart({ data, format = formatNumber, height = 200, emphasizeLast = true, labelEvery = 1 }: { data: { label: string; value: number; note?: string }[]; format?: (n: number) => string; height?: number; emphasizeLast?: boolean; labelEvery?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const ticks = [max, max / 2, 0];
  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-6 text-right text-[12px] tabular-nums text-ink-500" style={{ height }}>
        {ticks.map((t) => <span key={t}>{format(t)}</span>)}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="absolute inset-x-0 top-0 flex flex-col justify-between pb-6" style={{ height }}>
          {ticks.map((t) => <div key={t} className={cn('h-px', t === 0 ? 'bg-ink-300' : 'bg-ink-900/[0.06]')} />)}
        </div>
        <div className="relative flex items-end gap-[3px] sm:gap-1.5" style={{ height: height - 24 }}>
          {data.map((d, i) => {
            const last = emphasizeLast && i === data.length - 1;
            const h = (d.value / max) * (height - 24);
            return (
              <div key={d.label + i} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {hover === i && <Tip i={i} n={data.length}>{d.label}: {format(d.value)}{d.note ? ` · ${d.note}` : ''}</Tip>}
                {(last || hover === i) && d.value > 0 && (
                  <span className="absolute text-[12px] font-semibold tabular-nums text-ink-900" style={{ bottom: h + 4 }}>{format(d.value)}</span>
                )}
                <div className="w-full max-w-[34px] rounded-t-[4px] transition-opacity" style={{ height: Math.max(h, d.value > 0 ? 2 : 0), background: last ? EMPHASIS : BASE, opacity: hover === null || hover === i ? 1 : 0.55 }} />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex gap-[3px] sm:gap-1.5">
          {data.map((d, i) => <AxisLabel key={d.label + i} label={d.label} i={i} n={data.length} every={labelEvery} />)}
        </div>
      </div>
    </div>
  );
}

/** Weekly bars stacked by service, with a legend and per-week tooltip. */
export function StackedServiceBars({ data, height = 220, labelEvery = 1 }: { data: { label: string; cctv: number; electrical: number; security: number; total: number }[]; height?: number; labelEvery?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.total), 1));
  const order: ServiceId[] = ['cctv', 'electrical', 'security'];
  const plot = height - 24;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4">
        {order.map((s) => (
          <span key={s} className="inline-flex items-center gap-2 text-[13px] font-medium text-ink-600">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERVICE_COLORS[s] }} />{SERVICE_LABELS[s]}
          </span>
        ))}
      </div>
      <div className="flex gap-3">
        <div className="flex flex-col justify-between pb-6 text-right text-[12px] tabular-nums text-ink-500" style={{ height }}>
          {[max, max / 2, 0].map((t) => <span key={t}>{formatNumber(t)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="absolute inset-x-0 top-0 flex flex-col justify-between pb-6" style={{ height }}>
            {[0, 1, 2].map((i) => <div key={i} className={cn('h-px', i === 2 ? 'bg-ink-300' : 'bg-ink-900/[0.06]')} />)}
          </div>
          <div className="relative flex items-end gap-1 sm:gap-1.5" style={{ height: plot }}>
            {data.map((d, i) => (
              <div key={d.label + i} className="relative flex h-full flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                {hover === i && (
                  <Tip i={i} n={data.length}>
                    <span className="block font-semibold">Week of {d.label}: {d.total}</span>
                    {order.map((s) => <span key={s} className="block text-ink-200">{SERVICE_LABELS[s]} {d[s]}</span>)}
                  </Tip>
                )}
                <div className="flex w-full max-w-[34px] flex-col-reverse gap-[2px]" style={{ opacity: hover === null || hover === i ? 1 : 0.55 }}>
                  {order.map((s, k) => {
                    const v = d[s];
                    if (!v) return null;
                    const isTop = order.slice(k + 1).every((x) => !d[x]);
                    return <div key={s} className={cn(isTop && 'rounded-t-[4px]')} style={{ height: Math.max(2, (v / max) * plot - 2), background: SERVICE_COLORS[s] }} />;
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-1 sm:gap-1.5">
            {data.map((d, i) => <AxisLabel key={d.label + i} label={d.label} i={i} n={data.length} every={labelEvery} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ranked horizontal bars with the value at the end of each bar. */
export function HBars({ data, format = formatNumber, color = BASE }: { data: { label: string; value: number; color?: string }[]; format?: (n: number) => string; color?: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} className="group" title={`${d.label}: ${format(d.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[15px] sm:text-sm">
            <span className="truncate text-ink-800">{d.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-ink-950">{format(d.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-mist-100">
            <div className="h-full rounded-full transition-all group-hover:opacity-80" style={{ width: `${(d.value / max) * 100}%`, background: d.color ?? color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Sales funnel: each stage as wide as its count against the first, with the share kept. */
export function Funnel({ stages }: { stages: { stage: string; count: number }[] }) {
  const first = Math.max(stages[0]?.count ?? 0, 1);
  return (
    <ol className="space-y-2.5">
      {stages.map((s, i) => {
        const prev = i === 0 ? null : stages[i - 1].count;
        const share = prev ? Math.round((s.count / Math.max(prev, 1)) * 100) : null;
        return (
          <li key={s.stage}>
            <div className="mb-1 flex items-baseline justify-between text-[15px] sm:text-sm">
              <span className="font-medium text-ink-800">{s.stage}</span>
              <span className="tabular-nums">
                <span className="font-semibold text-ink-950">{s.count}</span>
                {share !== null && <span className="ml-2 text-[13px] text-ink-500">{share}% of previous</span>}
              </span>
            </div>
            <div className="h-6 rounded-md bg-mist-100">
              <div className="h-full rounded-md" style={{ width: `${Math.max(2, (s.count / first) * 100)}%`, background: i === stages.length - 1 ? EMPHASIS : BASE, opacity: 1 - i * 0.08 }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Tiny trend line for stat cards. */
export function Sparkline({ values, light }: { values: number[]; light?: boolean }) {
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / Math.max(values.length - 1, 1)) * 100},${30 - (v / max) * 26 - 2}`).join(' ');
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polyline points={pts} fill="none" stroke={light ? 'rgb(var(--accent-400))' : EMPHASIS} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export const inr = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 1 : 2).replace(/\.0+$/, '')} L` : formatINR(n));
