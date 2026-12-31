// Branded PDFs: estimates, quotations, tax invoices, handover certificates and test reports.
// The PDF libraries load on demand so they don't slow down the website.
import type { Customer, Invoice, Job, QuoteLine, Settings, TestReport } from '@/types';
import { addMonths, amountInWords, formatDate, formatPhone, formatRs } from './utils';
import { breakdown, invoiceDue, lineAmount, totalsOf } from './quote';
import type { RowInput } from 'jspdf-autotable';
import logoUrl from '@/assets/brand/logo-full.png';

type RGB = [number, number, number];
const INK: RGB = [8, 45, 54];
const FLAME: RGB = [245, 117, 38];
const MUTED: RGB = [103, 120, 127];
const TEXT: RGB = [20, 32, 43];
const LIGHT: RGB = [246, 248, 249];

let logoCache: Promise<{ data: string; w: number; h: number } | null> | null = null;
function loadLogo() {
  if (!logoCache) {
    logoCache = fetch(logoUrl)
      .then((r) => r.blob())
      .then(
        (blob) =>
          new Promise<{ data: string; w: number; h: number }>((resolve, reject) => {
            const fr = new FileReader();
            fr.onerror = reject;
            fr.onload = () => {
              const img = new Image();
              img.onload = () => resolve({ data: String(fr.result), w: img.width, h: img.height });
              img.onerror = reject;
              img.src = String(fr.result);
            };
            fr.readAsDataURL(blob);
          }),
      )
      .catch(() => null);
  }
  return logoCache;
}

async function libs() {
  const [{ jsPDF }, at] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable: at.default };
}

const money = (n: number) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export function upiLink(s: Settings, amount: number, note: string): string {
  return `upi://pay?pa=${encodeURIComponent(s.upiId)}&pn=${encodeURIComponent(s.businessName)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
}

export async function qrDataUrl(text: string): Promise<string> {
  const QR = await import('qrcode');
  return QR.toDataURL(text, { margin: 1, width: 320, color: { dark: '#082d36', light: '#ffffff' } });
}

type Doc = InstanceType<Awaited<ReturnType<typeof libs>>['jsPDF']>;

function lastY(doc: Doc): number {
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

async function header(doc: Doc, s: Settings, title: string, meta: string[]) {
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  doc.setFillColor(...INK);
  doc.rect(0, 0, W, 3.5, 'F');
  doc.setFillColor(...FLAME);
  doc.rect(0, 3.5, W, 0.9, 'F');
  const logo = await loadLogo();
  // 'FAST' compresses the embedded logo, which keeps each PDF small enough to send on WhatsApp.
  if (logo) doc.addImage(logo.data, 'PNG', M, 10, 42, (42 * logo.h) / logo.w, 'logo', 'FAST');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...INK);
  doc.text(title.toUpperCase(), W - M, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...MUTED);
  meta.forEach((m, i) => doc.text(m, W - M, 25 + i * 5, { align: 'right' }));
  // business + customer blocks
  const y = 48;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...MUTED);
  doc.text('FROM', M, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...TEXT);
  doc.text(s.businessName, M, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const biz = [s.address, `${s.phone} · ${s.email}`, s.gstin ? `GSTIN: ${s.gstin}` : 'GSTIN: to be added'].filter(Boolean);
  biz.forEach((l, i) => doc.text(l, M, y + 10.5 + i * 4.6));
  return y;
}

function customerBlock(doc: Doc, c: Customer, y: number, label = 'BILL TO') {
  const W = doc.internal.pageSize.getWidth();
  const x = W / 2 + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(label, x, y);
  doc.setFontSize(10.5);
  doc.setTextColor(...TEXT);
  doc.text(c.name || 'Customer', x, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  [formatPhone(c.phone), [c.address, c.area].filter(Boolean).join(', ') + (c.area ? ', Goa' : ''), c.email ?? ''].filter(Boolean).forEach((l, i) => doc.text(l, x, y + 10.5 + i * 4.6));
}

function footer(doc: Doc, s: Settings) {
  const n = doc.getNumberOfPages();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(223, 230, 233);
    doc.line(14, H - 14, W - 14, H - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`${s.businessName} · ${s.tagline}`, 14, H - 9);
    doc.text(`Page ${i} of ${n}`, W - 14, H - 9, { align: 'right' });
  }
}

function ensureSpace(doc: Doc, y: number, need: number): number {
  const H = doc.internal.pageSize.getHeight();
  if (y + need > H - 20) {
    doc.addPage();
    return 18;
  }
  return y;
}

export interface DocPdf {
  kind: 'Estimate' | 'Quotation' | 'Tax invoice';
  number: string;
  date: string;
  validTill?: string;
  dueDate?: string;
  title?: string;
  customer: Customer;
  lines: QuoteLine[];
  discount: number;
  discountLabel?: string;
  /** Rates on this document already include GST, so the tax is shown as part of the total, not added to it. */
  gstIncluded?: boolean;
  range?: { low: number; high: number };
  notes?: string[];
  payments?: { at: string; amount: number; mode: string }[];
  payAmount?: number;
  settings: Settings;
}

/** Table rows, grouped into equipment, wiring and fittings, labour and travel when the lines say which is which. */
function lineRows(lines: QuoteLine[]): RowInput[] {
  let n = 0;
  const row = (l: QuoteLine): RowInput => [String(++n), l.detail ? `${l.name}\n${l.detail}` : l.name, l.hsn, `${l.qty} ${l.unit}`, money(l.rate), `${l.gst}%`, money(lineAmount(l))];
  if (!lines.some((l) => l.category)) return lines.map(row);
  const head = { fontStyle: 'bold' as const, textColor: INK, fontSize: 7.8, fillColor: [255, 255, 255] as [number, number, number], cellPadding: { top: 4, bottom: 1.6, left: 2, right: 2 } };
  return breakdown(lines).flatMap((g): RowInput[] => [
    [
      { content: g.label.toUpperCase(), colSpan: 5, styles: head },
      { content: money(g.amount), colSpan: 2, styles: { ...head, halign: 'right' as const } },
    ],
    ...g.lines.map(row),
  ]);
}

export const downloadInvoicePdf = (i: Invoice, settings: Settings) =>
  downloadDocPdf({
    kind: 'Tax invoice', number: i.number, date: i.date, dueDate: i.dueDate, customer: i.customer, lines: i.lines, discount: i.discount, gstIncluded: i.gstIncluded,
    payments: i.payments, payAmount: invoiceDue(i), settings,
  });

export async function downloadDocPdf(d: DocPdf): Promise<void> {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const s = d.settings;
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  const meta = [`No. ${d.number}`, `Date: ${formatDate(d.date)}`, d.validTill ? `Valid till: ${formatDate(d.validTill)}` : '', d.dueDate ? `Due: ${formatDate(d.dueDate)}` : ''].filter(Boolean);
  const y0 = await header(doc, s, d.kind, meta);
  customerBlock(doc, d.customer, y0);

  let y = y0 + 30;
  if (d.title) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...INK);
    doc.text(d.title, M, y);
    y += 4;
  }

  autoTable(doc, {
    startY: y + 2,
    margin: { left: M, right: M },
    head: [['#', 'Item', 'HSN/SAC', 'Qty', 'Rate (Rs.)', 'GST', 'Amount (Rs.)']],
    body: lineRows(d.lines),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 8.6, cellPadding: { top: 2.2, bottom: 2.2, left: 2, right: 2 }, textColor: TEXT, lineColor: [223, 230, 233], lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.2 },
    alternateRowStyles: { fillColor: LIGHT },
    columnStyles: { 0: { cellWidth: 8, textColor: MUTED }, 2: { cellWidth: 17, textColor: MUTED }, 3: { cellWidth: 18, halign: 'right' }, 4: { cellWidth: 24, halign: 'right' }, 5: { cellWidth: 12, halign: 'right' }, 6: { cellWidth: 27, halign: 'right', fontStyle: 'bold' } },
  });
  y = lastY(doc) + 6;

  const t = totalsOf(d);
  const rows: [string, string][] = [['Subtotal', money(t.subtotal)]];
  if (t.discount > 0) rows.push([d.discountLabel ? `Discount (${d.discountLabel.split(':')[0]})` : 'Discount', `- ${money(t.discount)}`]);
  const inc = d.gstIncluded ? ' (included)' : '';
  rows.push(['Taxable value', money(t.taxable)], [`CGST${inc}`, money(t.cgst)], [`SGST${inc}`, money(t.sgst)]);
  if (t.roundOff) rows.push(['Round off', `${t.roundOff > 0 ? '+' : '-'} ${money(Math.abs(t.roundOff))}`]);
  y = ensureSpace(doc, y, 50);
  autoTable(doc, {
    startY: y,
    margin: { left: W - M - 82, right: M },
    tableWidth: 82,
    body: [...rows, ['Total', `Rs. ${money(t.total)}`]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, textColor: TEXT, cellPadding: 1.8 },
    columnStyles: { 1: { halign: 'right' } },
    didParseCell: (h) => {
      if (h.row.index === rows.length) {
        h.cell.styles.fontStyle = 'bold';
        h.cell.styles.fontSize = 11;
        h.cell.styles.fillColor = INK;
        h.cell.styles.textColor = [255, 255, 255];
      }
    },
  });
  y = lastY(doc) + 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`Amount in words: ${amountInWords(t.total)}`, M, y);
  y += 7;

  if (d.range) {
    y = ensureSpace(doc, y, 18);
    doc.setFillColor(255, 246, 238);
    doc.roundedRect(M, y, W - 2 * M, 13, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(149, 55, 22);
    doc.text(`Estimated range: ${formatRs(d.range.low)} to ${formatRs(d.range.high)}`, M + 4, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('This is an estimate from our current rates. The final quotation is confirmed after a site visit.', M + 4, y + 10);
    y += 19;
  }

  if (d.payments && d.payments.length) {
    y = ensureSpace(doc, y, 30);
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M },
      head: [['Payment received', 'Mode', 'Amount (Rs.)']],
      body: d.payments.map((p) => [formatDate(p.at), p.mode, money(p.amount)]),
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.6, textColor: TEXT, cellPadding: 1.8 },
      headStyles: { fillColor: LIGHT, textColor: INK, fontStyle: 'bold' },
      columnStyles: { 2: { halign: 'right' } },
    });
    y = lastY(doc) + 6;
  }

  const notes = [...(d.notes ?? [])];
  if (notes.length || s.quoteTerms.length) {
    y = ensureSpace(doc, y, 30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(d.kind === 'Tax invoice' ? 'Notes' : 'Terms and notes', M, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(...MUTED);
    for (const line of [...notes, ...(d.kind === 'Tax invoice' ? [] : s.quoteTerms)]) {
      const wrapped = doc.splitTextToSize(`• ${line}`, W - 2 * M - 46) as string[];
      y = ensureSpace(doc, y, wrapped.length * 4);
      doc.text(wrapped, M, y);
      y += wrapped.length * 3.9 + 0.8;
    }
  }

  // payment details + signature
  y = ensureSpace(doc, y + 4, 44);
  const pay = d.payAmount ?? 0;
  if (s.upiId && pay > 0) {
    const qr = await qrDataUrl(upiLink(s, pay, `${d.number}`));
    doc.addImage(qr, 'PNG', M, y, 30, 30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(`Scan to pay ${formatRs(pay)} by UPI`, M + 34, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(`UPI ID: ${s.upiId}`, M + 34, y + 11);
    if (s.bankAccount) doc.text(`Bank: ${s.bankName} · A/c ${s.bankAccount} · IFSC ${s.bankIfsc}`, M + 34, y + 16);
  } else if (s.bankAccount) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(`Bank: ${s.bankName} · A/c ${s.bankAccount} · IFSC ${s.bankIfsc}`, M, y + 6);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...TEXT);
  doc.text(`For ${s.businessName}`, W - M, y + 6, { align: 'right' });
  doc.setDrawColor(199, 210, 215);
  doc.line(W - M - 55, y + 24, W - M, y + 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(`${s.ownerName}, authorised signatory`, W - M, y + 29, { align: 'right' });

  footer(doc, s);
  doc.save(`${d.number} ${d.customer.name || d.kind}.pdf`.replace(/[\\/:*?"<>|]+/g, ''));
}

export async function downloadHandoverPdf(job: Job, s: Settings): Promise<void> {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const M = 14;
  const W = doc.internal.pageSize.getWidth();
  const done = job.completedAt ?? new Date().toISOString();
  const y0 = await header(doc, s, 'Handover certificate', [`Job ${job.number}`, `Completed: ${formatDate(done)}`, `Technician: ${job.technician}`]);
  customerBlock(doc, job.customer, y0, 'CUSTOMER');
  let y = y0 + 30;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...INK);
  doc.text(job.title, M, y);
  autoTable(doc, {
    startY: y + 4,
    margin: { left: M, right: M },
    head: [['#', 'Device', 'Serial number', 'Warranty until']],
    body: job.devices.map((dv, i) => [String(i + 1), dv.name, dv.serial || 'Recorded on site', formatDate(addMonths(done, dv.warrantyMonths))]),
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 8.8, textColor: TEXT, cellPadding: 2.2, lineColor: [223, 230, 233], lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT },
    columnStyles: { 0: { cellWidth: 8 }, 3: { cellWidth: 32 } },
  });
  y = lastY(doc) + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  doc.text('Checked before handover', M, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  for (const c of job.checklist) {
    y = ensureSpace(doc, y, 6);
    doc.text(`${c.done ? '[x]' : '[ ]'}  ${c.label}`, M, y);
    y += 5;
  }
  y = ensureSpace(doc, y + 4, 30);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...INK);
  doc.text('Need help?', M, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...MUTED);
  doc.text(`Call or WhatsApp ${s.phone} (${s.hours}), or raise a service request on our website.`, M, y + 5);
  y += 22;
  doc.setDrawColor(199, 210, 215);
  doc.line(M, y, M + 60, y);
  doc.line(W - M - 60, y, W - M, y);
  doc.setFontSize(8.5);
  doc.text('Customer signature', M, y + 5);
  doc.text(`For ${s.businessName}`, W - M, y + 5, { align: 'right' });
  footer(doc, s);
  doc.save(`${job.number} handover ${job.customer.name}.pdf`);
}

export async function downloadTestReportPdf(r: TestReport, s: Settings): Promise<void> {
  const { jsPDF, autoTable } = await libs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const M = 14;
  const W = doc.internal.pageSize.getWidth();
  const y0 = await header(doc, s, 'Electrical test report', [`Report ${r.number}`, `Date: ${formatDate(r.date)}`, `Tested by: ${r.technician}`]);
  customerBlock(doc, r.customer, y0, 'PROPERTY OWNER');
  let y = y0 + 30;
  const resultText = r.result === 'pass' ? 'PASS' : r.result === 'attention' ? 'NEEDS ATTENTION' : 'FAIL';
  const resultColor: RGB = r.result === 'pass' ? [22, 129, 90] : r.result === 'attention' ? [183, 128, 15] : [196, 58, 46];
  doc.setFillColor(...resultColor);
  doc.roundedRect(M, y - 5, 58, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(`Overall result: ${resultText}`, M + 3, y + 1.5);
  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'normal');
  doc.text(`${r.property} · ${r.supply === 'single' ? 'Single-phase' : 'Three-phase'} supply`, M + 64, y + 1.5);
  autoTable(doc, {
    startY: y + 9,
    margin: { left: M, right: M },
    head: [['Test', 'Reading', 'Remarks']],
    body: [
      ['Earth electrode resistance', `${r.earthResistance} ohm`, 'Measured at the earth pit'],
      ['RCCB trip current', `${r.rccbTripCurrent} mA`, 'Tripped on test'],
      ['RCCB trip time', `${r.rccbTripTime} ms`, ''],
      ['Polarity', r.polarityOk ? 'Correct' : 'Faults found', r.polarityOk ? 'All points checked' : 'See observations'],
      ...r.insulation.map((c) => [`Insulation resistance: ${c.circuit}`, `${c.value} megohm`, '']),
    ],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, textColor: TEXT, cellPadding: 2.4, lineColor: [223, 230, 233], lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: INK, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: LIGHT },
  });
  y = lastY(doc) + 8;
  for (const [label, text] of [['Observations', r.observations], ['Recommendations', r.recommendations]] as const) {
    if (!text) continue;
    y = ensureSpace(doc, y, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.text(label, M, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...TEXT);
    const wrapped = doc.splitTextToSize(text, W - 2 * M) as string[];
    doc.text(wrapped, M, y + 5);
    y += 8 + wrapped.length * 4.2;
  }
  y = ensureSpace(doc, y + 8, 24);
  doc.setDrawColor(199, 210, 215);
  doc.line(W - M - 60, y + 10, W - M, y + 10);
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED);
  doc.text(`${r.technician}, for ${s.businessName}`, W - M, y + 15, { align: 'right' });
  footer(doc, s);
  doc.save(`${r.number} test report ${r.customer.name}.pdf`);
}
