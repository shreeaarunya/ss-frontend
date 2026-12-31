// Totals for quotations and invoices. Goa jobs are intra-state, so GST is shown as CGST + SGST.
import type { EstimateLine, EstimateResult, Invoice, LineCategory, Quote, QuoteLine, Tier } from '@/types';
import { dayKey, formatINR, formatRange, round2, sum, uid } from './utils';

export interface Totals {
  subtotal: number;
  discount: number;
  taxable: number;
  gst: number;
  cgst: number;
  sgst: number;
  /** Rounding to the nearest rupee, shown as its own line like a GST invoice. */
  roundOff: number;
  total: number;
  cost: number;
  margin: number;
}

export function lineAmount(l: QuoteLine): number {
  return round2(l.qty * l.rate);
}

/** Totals for a quotation, invoice or draft, using its own GST setting. */
export function totalsOf(d: { lines: QuoteLine[]; discount: number; gstIncluded?: boolean }): Totals {
  return totalsFor(d.lines, d.discount, d.gstIncluded);
}

/** `gstIncluded`: the rates already contain GST, so the tax is taken out of them instead of added on top. */
export function totalsFor(lines: QuoteLine[], discount = 0, gstIncluded = false): Totals {
  const subtotal = round2(sum(lines.map(lineAmount)));
  const d = Math.min(Math.max(0, discount), subtotal);
  const ratio = subtotal > 0 ? (subtotal - d) / subtotal : 1;
  const gst = round2(sum(lines.map((l) => (lineAmount(l) * l.gst) / (gstIncluded ? 100 + l.gst : 100))) * ratio);
  const taxable = round2(subtotal - d - (gstIncluded ? gst : 0));
  const total = Math.round(taxable + gst);
  const cost = round2(sum(lines.map((l) => l.cost)));
  return { subtotal, discount: d, taxable, gst, cgst: round2(gst / 2), sgst: round2(gst / 2), roundOff: round2(total - taxable - gst), total, cost, margin: round2(taxable - cost) };
}

/** The price a customer sees: one figure for a system they built part by part, otherwise the estimated range. */
export function estimatePrice(e: EstimateResult): string {
  return e.custom ? formatINR(e.total) : formatRange(e.low, e.high);
}

/** What the customer chose: the option name, or a system they built part by part. */
export function optionName(e: EstimateResult, tiers: Record<Tier, { name: string }>): string {
  return e.custom ? 'Built part by part' : `${tiers[e.tier].name} option`;
}

export function linesFromEstimate(e: EstimateResult): QuoteLine[] {
  return e.lines.map((l) => ({ id: uid('ql_'), key: l.key, name: l.name, detail: l.detail, hsn: l.hsn, qty: l.qty, unit: l.unit, rate: l.rate, gst: l.gst, cost: l.cost, category: l.category }));
}

// ---- breakdown: what the money is for ------------------------------------------

export type LineGroupId = 'equipment' | 'materials' | 'labour' | 'travel' | 'other';

export const LINE_GROUPS: { id: LineGroupId; label: string; hint: string }[] = [
  { id: 'equipment', label: 'Equipment', hint: 'Cameras, recorders, devices and storage' },
  { id: 'materials', label: 'Wiring and fittings', hint: 'Cable, casing, connectors, power points and sundries' },
  { id: 'labour', label: 'Labour and installation', hint: 'Fixing, cable laying, setup, testing and handover' },
  { id: 'travel', label: 'Travel', hint: 'Transport to your area' },
  { id: 'other', label: 'Other items', hint: 'Added to this quotation by hand' },
];

export function groupOf(category?: LineCategory): LineGroupId {
  if (category === 'equipment') return 'equipment';
  if (category === 'cabling' || category === 'accessories') return 'materials';
  if (category === 'labour') return 'labour';
  if (category === 'travel') return 'travel';
  return 'other';
}

type AnyLine = EstimateLine | QuoteLine;
const amountOf = (l: AnyLine) => ('amount' in l ? l.amount : lineAmount(l));

/** Lines grouped into equipment, wiring and fittings, labour and travel, in that order, without empty groups. */
export function breakdown<T extends AnyLine>(lines: T[]): { id: LineGroupId; label: string; hint: string; amount: number; lines: T[] }[] {
  return LINE_GROUPS.map((g) => {
    const ls = lines.filter((l) => groupOf(l.category) === g.id);
    return { ...g, lines: ls, amount: round2(sum(ls.map(amountOf))) };
  }).filter((g) => g.lines.length > 0);
}

export function invoicePaid(inv: Invoice): number {
  return round2(sum(inv.payments.map((p) => p.amount)));
}

export function invoiceDue(inv: Invoice): number {
  return Math.max(0, round2(totalsOf(inv).total - invoicePaid(inv)));
}

export function invoiceStatus(inv: Invoice, now = new Date()): 'paid' | 'partly paid' | 'unpaid' | 'overdue' {
  const due = invoiceDue(inv);
  if (due <= 0.5) return 'paid';
  // "Due by 7 Jan" includes the 7th.
  if (inv.dueDate.slice(0, 10) < dayKey(now)) return 'overdue';
  return invoicePaid(inv) > 0 ? 'partly paid' : 'unpaid';
}

/** The advance that confirms the job. */
export const advanceFor = (q: Quote, advancePercent: number) => Math.round((totalsOf(q).total * advancePercent) / 100);

/**
 * What the customer pays next on an accepted quotation: the advance, then what the invoice still asks for.
 * Nothing when all is paid, or when the work is finished and the invoice is not made yet.
 */
export function nextPayment(q: Quote, inv: Invoice | undefined, finished: boolean, advancePercent: number, now = new Date()): { kind: 'advance' | 'balance'; amount: number } | undefined {
  if (inv) {
    const status = invoiceStatus(inv, now);
    if (status === 'paid') return undefined;
    // An invoice made early, only to record the advance on, does not replace it.
    if (finished || inv.remindedAt || status !== 'unpaid') return { kind: 'balance', amount: invoiceDue(inv) };
  } else if (finished) return undefined;
  const amount = advanceFor(q, advancePercent);
  return amount > 0 ? { kind: 'advance', amount } : undefined;
}
