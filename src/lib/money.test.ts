// Checks on the numbers customers and the owner see: estimates, GST totals, amounts in words.
import { describe, expect, it } from 'vitest';
import { SAMPLE_AREAS, SAMPLE_COUPONS, SAMPLE_ESTIMATOR, SAMPLE_PRICE_ITEMS } from '@/data/catalog';
import { defaultInput } from '@/lib/pricing/defaults';
import { estimate, estimateAllTiers, storageNeededTB, type PricingContext } from '@/lib/pricing/engine';
import { breakdown, invoiceStatus, linesFromEstimate, nextPayment, totalsFor } from '@/lib/quote';
import { amountInWords, formatClock, normalizePhone } from '@/lib/utils';
import type { Invoice, Quote, QuoteLine, ServiceId } from '@/types';

const ctx: PricingContext = { items: SAMPLE_PRICE_ITEMS, config: SAMPLE_ESTIMATOR, areas: SAMPLE_AREAS, coupons: SAMPLE_COUPONS };
const line = (qty: number, rate: number, gst = 18): QuoteLine => ({ id: 'x', name: 'Item', hsn: '9954', qty, unit: 'pc', rate, gst, cost: 0 });

describe('pricing engine', () => {
  for (const service of ['cctv', 'electrical', 'security'] as ServiceId[]) {
    it(`prices the default ${service} job consistently`, () => {
      const e = estimate(defaultInput(service), ctx);
      expect(e.lines.length).toBeGreaterThan(0);
      for (const l of e.lines) expect(l.amount).toBeCloseTo(l.qty * l.rate, 2);
      expect(e.subtotal).toBeCloseTo(e.lines.reduce((a, l) => a + l.amount, 0), 2);
      expect(e.total).toBe(Math.round(e.taxable + e.gst));
      expect(e.low).toBeLessThanOrEqual(e.total);
      expect(e.high).toBeGreaterThanOrEqual(e.total);
    });
  }

  it('orders the three options from cheapest to dearest for CCTV', () => {
    const all = estimateAllTiers(defaultInput('cctv'), ctx);
    expect(all.good.total).toBeLessThan(all.better.total);
    expect(all.better.total).toBeLessThan(all.best.total);
  });

  it('charges more for more cameras', () => {
    const base = defaultInput('cctv');
    const more = { ...base, cctv: { ...base.cctv, outdoor: base.cctv.outdoor + 4 } };
    expect(estimate(more, ctx).total).toBeGreaterThan(estimate(base, ctx).total);
  });

  it('applies a flat offer code', () => {
    const base = defaultInput('cctv');
    const withCode = estimate({ ...base, coupon: 'WELCOME500' }, ctx);
    expect(withCode.discount).toBe(500);
    expect(withCode.total).toBeLessThan(estimate(base, ctx).total);
  });

  it('needs more storage for more days of recording', () => {
    expect(storageNeededTB(4, 2, 30)).toBeGreaterThan(storageNeededTB(4, 2, 15));
  });

  it('turns an estimate into quotation lines with the same total', () => {
    const e = estimate(defaultInput('cctv'), ctx);
    expect(e.gstIncluded).toBe(true);
    expect(totalsFor(linesFromEstimate(e), e.discount, e.gstIncluded).total).toBe(e.total);
  });
});

describe('wiring and installation costs', () => {
  const base = defaultInput('cctv');
  const keys = (i: typeof base) => estimate(i, ctx).lines.map((l) => l.key);

  it('always includes cable, fittings and labour with the cameras', () => {
    const k = keys(base);
    for (const key of ['cable.cat6', 'jbox', 'spike', 'lab.camera', 'lab.cable', 'lab.setup']) expect(k).toContain(key);
  });

  it('uses the customer’s own cable length when given', () => {
    const auto = estimate(base, ctx).lines.find((l) => l.key === 'cable.cat6')!.qty;
    const long = estimate({ ...base, cctv: { ...base.cctv, cableRun: 50 } }, ctx).lines.find((l) => l.key === 'cable.cat6')!.qty;
    expect(long).toBeGreaterThan(auto);
    expect(long).toBe(Math.ceil(4 * 50 * 1.1));
  });

  it('adds high mounting, power points and a rack only when asked', () => {
    expect(keys(base)).not.toContain('lab.height');
    const k = keys({ ...base, cctv: { ...base.cctv, height: true, powerPoints: 2, rack: true } });
    expect(k).toEqual(expect.arrayContaining(['lab.height', 'cctv.power', 'lab.power', 'rack.2u']));
  });

  it('splits every rupee into equipment, wiring, labour and travel', () => {
    for (const service of ['cctv', 'electrical', 'security'] as ServiceId[]) {
      const e = estimate(defaultInput(service), ctx);
      const groups = breakdown(e.lines);
      expect(groups.reduce((a, g) => a + g.amount, 0)).toBeCloseTo(e.subtotal, 2);
      expect(groups.some((g) => g.id === 'labour')).toBe(true);
    }
  });
});

describe('quotation totals', () => {
  it('splits GST into equal CGST and SGST and shows the rounding', () => {
    const t = totalsFor([line(1, 38730)]);
    expect(t.gst).toBeCloseTo(6971.4, 2);
    expect(t.cgst + t.sgst).toBeCloseTo(t.gst, 2);
    expect(t.total).toBe(45701);
    expect(t.roundOff).toBeCloseTo(-0.4, 2);
    expect(t.taxable + t.gst + t.roundOff).toBeCloseTo(t.total, 2);
  });

  it('spreads a discount before tax and never below zero', () => {
    const t = totalsFor([line(2, 1000)], 500);
    expect(t.taxable).toBe(1500);
    expect(t.gst).toBeCloseTo(270, 2);
    expect(totalsFor([line(1, 100)], 1000).taxable).toBe(0);
  });
});

describe('what the customer pays next', () => {
  const doc = { lines: [line(1, 10000)], discount: 0, gstIncluded: true };
  const quote = { ...doc, id: 'q', status: 'accepted' } as unknown as Quote;
  const invoice = (paid: number, extra: Partial<Invoice> = {}) =>
    ({ ...doc, id: 'i', number: 'INV-1', date: '2027-01-01', dueDate: '2027-01-08', payments: paid ? [{ id: 'p', at: '2027-01-01', amount: paid, mode: 'UPI' }] : [], ...extra }) as unknown as Invoice;
  const day = (d: number) => new Date(2027, 0, d, 12);
  const next = (inv: Invoice | undefined, finished: boolean, percent = 75, now = day(2)) => nextPayment(quote, inv, finished, percent, now);

  it('asks for the advance until it is paid, also when the invoice was made early', () => {
    expect(next(undefined, false)).toEqual({ kind: 'advance', amount: 7500 });
    expect(next(invoice(0), false)).toEqual({ kind: 'advance', amount: 7500 });
  });

  it('asks for the balance after the advance, and for all of it when nothing was paid', () => {
    expect(next(invoice(7500), false)).toEqual({ kind: 'balance', amount: 2500 });
    expect(next(invoice(0), true)).toEqual({ kind: 'balance', amount: 10000 });
    expect(next(invoice(0, { remindedAt: '2027-01-02' }), false)).toEqual({ kind: 'balance', amount: 10000 });
    expect(next(invoice(0), false, 75, day(9))).toEqual({ kind: 'balance', amount: 10000 });
  });

  it('asks for nothing when all is paid, the invoice is still to come, or no advance is taken', () => {
    expect(next(invoice(10000), true)).toBeUndefined();
    expect(next(undefined, true)).toBeUndefined();
    expect(next(undefined, false, 0)).toBeUndefined();
  });

  it('counts an invoice as overdue from the day after its date', () => {
    expect(invoiceStatus(invoice(0), day(8))).toBe('unpaid');
    expect(invoiceStatus(invoice(7500), day(8))).toBe('partly paid');
    expect(invoiceStatus(invoice(7500), day(9))).toBe('overdue');
  });
});

describe('formatting', () => {
  it('writes amounts in Indian words', () => {
    expect(amountInWords(45701)).toBe('Rupees Forty Five Thousand Seven Hundred One Only');
    expect(amountInWords(1234567.5)).toBe('Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only');
    expect(amountInWords(0)).toBe('Rupees Zero Only');
  });

  it('reads Indian mobile numbers in common formats', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210');
    expect(normalizePhone('098765-43210')).toBe('9876543210');
    expect(normalizePhone('917030866653')).toBe('7030866653');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('5876543210')).toBeNull();
  });

  it('shows 24-hour times on a 12-hour clock', () => {
    expect(formatClock('09:00')).toBe('9:00 AM');
    expect(formatClock('13:30')).toBe('1:30 PM');
    expect(formatClock('00:15')).toBe('12:15 AM');
    expect(formatClock('12:00')).toBe('12:00 PM');
  });
});
