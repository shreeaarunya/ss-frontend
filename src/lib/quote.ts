// Totals for quotations and invoices. Goa jobs are intra-state, so GST is shown as CGST + SGST.
import type { EstimateLine, EstimateResult, Invoice, LineCategory, QuoteLine } from '@/types';
import { round2, sum, uid } from './utils';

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

export function totalsFor(lines: QuoteLine[], discount = 0): Totals {
  const subtotal = round2(sum(lines.map(lineAmount)));
  const d = Math.min(Math.max(0, discount), subtotal);
  const ratio = subtotal > 0 ? (subtotal - d) / subtotal : 1;
  const gst = round2(sum(lines.map((l) => (lineAmount(l) * l.gst) / 100)) * ratio);
  const taxable = round2(subtotal - d);
  const total = Math.round(taxable + gst);
  const cost = round2(sum(lines.map((l) => l.cost)));
  return { subtotal, discount: d, taxable, gst, cgst: round2(gst / 2), sgst: round2(gst / 2), roundOff: round2(total - taxable - gst), total, cost, margin: round2(taxable - cost) };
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
  return Math.max(0, round2(totalsFor(inv.lines, inv.discount).total - invoicePaid(inv)));
}

export function invoiceStatus(inv: Invoice, now = new Date()): 'paid' | 'partly paid' | 'unpaid' | 'overdue' {
  const due = invoiceDue(inv);
  if (due <= 0.5) return 'paid';
  if (new Date(inv.dueDate) < now) return 'overdue';
  return invoicePaid(inv) > 0 ? 'partly paid' : 'unpaid';
}
