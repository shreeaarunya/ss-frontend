// Read-only views over the data: what needs attention, the daily summary, and report figures.
import type { DBData } from '@/store/db';
import type { Lead, LeadSource, ServiceId } from '@/types';
import { addDays, dayKey, formatDate, hoursSince, sum } from './utils';
import { invoiceDue, invoiceStatus, totalsOf } from './quote';
import type { SummaryNumbers } from './messages';

const OPEN: Lead['status'][] = ['new', 'contacted', 'visit', 'quoted'];

export function summaryNumbers(s: DBData, now = new Date()): SummaryNumbers {
  const today = dayKey(now);
  const since = now.getTime() - 24 * 3600000;
  const fresh = s.leads.filter((l) => new Date(l.createdAt).getTime() >= since);
  return {
    newEnquiries: fresh.length,
    urgent: fresh.filter((l) => l.urgent).length,
    visitsToday: s.leads.filter((l) => l.visit?.status === 'booked' && l.visit.date === today).map((l) => ({ name: l.name, slot: l.visit!.slot, area: l.area })),
    jobsToday: s.jobs.filter((j) => j.date === today && j.status !== 'completed' && j.status !== 'cancelled').map((j) => ({ title: `${j.title}, ${j.customer.area}`, slot: j.slot, technician: j.technician })),
    followUps: followUpLeads(s, now).length,
    amcDue: s.amc.filter((a) => daysUntil(a.end, now) <= 30 || daysUntil(a.nextVisit, now) <= 14).length,
    openTickets: s.tickets.filter((t) => t.status !== 'resolved').length,
    dueAmount: sum(s.invoices.map(invoiceDue)),
  };
}

export function daysUntil(d: string, now = new Date()): number {
  const a = new Date(dayKey(now)).getTime();
  const b = new Date(d).getTime();
  return Math.round((b - a) / 86400000);
}

export function followUpLeads(s: DBData, now = new Date()): Lead[] {
  return s.leads.filter((l) => {
    if (l.status === 'new' && !l.contactedAt && hoursSince(l.createdAt) > (l.urgent ? 0.25 : 2)) return true;
    if (l.status === 'quoted') {
      const q = s.quotes.find((x) => x.id === l.quoteId);
      return !!q?.sentAt && q.status === 'sent' && (now.getTime() - new Date(q.sentAt).getTime()) / 86400000 >= 3;
    }
    return false;
  });
}

export type AttentionTone = 'red' | 'amber' | 'blue' | 'green';

export interface AttentionItem {
  id: string;
  tone: AttentionTone;
  title: string;
  detail: string;
  to: string;
}

export function attentionItems(s: DBData, now = new Date()): AttentionItem[] {
  const items: AttentionItem[] = [];
  const today = dayKey(now);
  const tomorrow = dayKey(addDays(now, 1));
  for (const l of s.leads) {
    if (l.status === 'new' && !l.contactedAt) {
      const h = hoursSince(l.createdAt);
      if (l.urgent) items.push({ id: `u-${l.id}`, tone: 'red', title: `Urgent: call ${l.name}`, detail: `${l.message ?? 'Needs help now'} · ${l.area}`, to: `/admin/enquiries/${l.id}` });
      else if (h > 2) items.push({ id: `c-${l.id}`, tone: 'red', title: `Call ${l.name}`, detail: `New ${l.service === 'cctv' ? 'CCTV' : l.service} enquiry, ${Math.round(h)} h without a reply`, to: `/admin/enquiries/${l.id}` });
    }
    if (l.visit?.status === 'booked' && (l.visit.date === today || l.visit.date === tomorrow)) {
      items.push({ id: `v-${l.id}`, tone: 'blue', title: `Site visit ${l.visit.date === today ? 'today' : 'tomorrow'}, ${l.visit.slot}`, detail: `${l.name} · ${l.area}`, to: `/admin/enquiries/${l.id}` });
    }
  }
  for (const q of s.quotes) {
    if (q.status === 'sent' && q.sentAt && (now.getTime() - new Date(q.sentAt).getTime()) / 86400000 >= 3) {
      items.push({ id: `q-${q.id}`, tone: 'amber', title: `Follow up on ${q.number}`, detail: `${q.customer.name} hasn’t replied in ${Math.floor((now.getTime() - new Date(q.sentAt).getTime()) / 86400000)} days`, to: `/admin/quotes/${q.id}` });
    }
    if (q.paymentClaimedAt && q.status === 'accepted' && !s.invoices.some((i) => i.quoteId === q.id && i.payments.length > 0)) {
      items.push({ id: `p-${q.id}`, tone: 'green', title: `Check advance from ${q.customer.name}`, detail: `Customer says they paid by UPI for ${q.number}`, to: `/admin/quotes/${q.id}` });
    }
    if (q.status === 'accepted' && !s.jobs.some((j) => j.quoteId === q.id) && q.acceptedAt && (now.getTime() - new Date(q.acceptedAt).getTime()) / 86400000 < 30) {
      items.push({ id: `s-${q.id}`, tone: 'green', title: `Schedule the job for ${q.customer.name}`, detail: `${q.number} was accepted`, to: `/admin/quotes/${q.id}` });
    }
  }
  for (const j of s.jobs) {
    if ((j.date === today || j.date === tomorrow) && j.status !== 'completed' && j.status !== 'cancelled') {
      items.push({ id: `j-${j.id}`, tone: 'blue', title: `Job ${j.date === today ? 'today' : 'tomorrow'}, ${j.slot}`, detail: `${j.title} · ${j.customer.area} · ${j.technician}`, to: `/admin/jobs/${j.id}` });
    }
  }
  for (const a of s.amc) {
    const end = daysUntil(a.end, now);
    if (end >= 0 && end <= 30) items.push({ id: `a-${a.id}`, tone: 'amber', title: `AMC ends in ${end} days`, detail: `${a.customer.name} · ${a.plan}. Send a renewal reminder.`, to: '/admin/amc' });
    else if (end < 0 && end > -60) items.push({ id: `a-${a.id}`, tone: 'red', title: 'AMC expired', detail: `${a.customer.name} · ${a.plan}, ended ${formatDate(a.end)}`, to: '/admin/amc' });
  }
  for (const t of s.tickets) {
    if (t.status === 'open') items.push({ id: `t-${t.id}`, tone: 'red', title: `Assign ${t.number}`, detail: `${t.category} · ${t.customer.name}, ${t.customer.area}`, to: '/admin/support' });
  }
  for (const inv of s.invoices) {
    const status = invoiceStatus(inv, now);
    if (inv.paymentClaimedAt && status !== 'paid') items.push({ id: `b-${inv.id}`, tone: 'green', title: `Check the payment from ${inv.customer.name}`, detail: `Customer says they paid ${inv.number}`, to: '/admin/invoices' });
    else if (status === 'overdue') items.push({ id: `i-${inv.id}`, tone: 'red', title: `Payment overdue: ${inv.customer.name}`, detail: `${inv.number}, due since ${formatDate(inv.dueDate)}`, to: '/admin/invoices' });
  }
  const order: Record<AttentionTone, number> = { red: 0, amber: 1, green: 2, blue: 3 };
  return items.sort((a, b) => order[a.tone] - order[b.tone]);
}

export function estimateValue(l: Lead): number {
  return l.estimate ? Math.round((l.estimate.low + l.estimate.high) / 2) : 0;
}

export function leadValue(s: DBData, l: Lead): number {
  const q = l.quoteId ? s.quotes.find((x) => x.id === l.quoteId) : undefined;
  if (q && q.lines.length) return totalsOf(q).total;
  return estimateValue(l);
}

export function pipelineValue(s: DBData): number {
  return sum(s.leads.filter((l) => OPEN.includes(l.status)).map((l) => leadValue(s, l)));
}

export function acceptedQuotes(s: DBData) {
  return s.quotes.filter((q) => q.status === 'accepted' && q.acceptedAt);
}

export function wonInMonth(s: DBData, now = new Date()): number {
  return sum(acceptedQuotes(s).filter((q) => { const d = new Date(q.acceptedAt!); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).map((q) => totalsOf(q).total));
}

/** Accepted quotation value over the last `days` days, including GST. */
export function wonInDays(s: DBData, days = 30, now = new Date()): number {
  const from = now.getTime() - days * 86400000;
  return sum(acceptedQuotes(s).filter((q) => new Date(q.acceptedAt!).getTime() >= from).map((q) => totalsOf(q).total));
}

export function conversionRate(s: DBData, days = 90, now = new Date()): number {
  const from = now.getTime() - days * 86400000;
  const closed = s.leads.filter((l) => new Date(l.createdAt).getTime() >= from && (l.status === 'won' || l.status === 'lost'));
  if (!closed.length) return 0;
  return closed.filter((l) => l.status === 'won').length / closed.length;
}

export interface WeekBucket {
  start: string;
  label: string;
  total: number;
  cctv: number;
  electrical: number;
  security: number;
}

/** Enquiries per week (Monday start) for the last `weeks` weeks, oldest first. */
export function weeklyEnquiries(leads: Lead[], weeks = 12, now = new Date()): WeekBucket[] {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const buckets: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(monday, -7 * i);
    buckets.push({ start: dayKey(start), label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), total: 0, cctv: 0, electrical: 0, security: 0 });
  }
  for (const l of leads) {
    const t = new Date(l.createdAt).getTime();
    for (let i = buckets.length - 1; i >= 0; i--) {
      if (t >= new Date(buckets[i].start).getTime()) {
        if (i === buckets.length - 1 || t < new Date(buckets[i + 1].start).getTime()) {
          buckets[i].total++;
          buckets[i][l.service]++;
        }
        break;
      }
    }
  }
  return buckets;
}

export function countBy<T extends string>(leads: Lead[], key: (l: Lead) => T): { key: T; count: number }[] {
  const m = new Map<T, number>();
  for (const l of leads) m.set(key(l), (m.get(key(l)) ?? 0) + 1);
  return [...m.entries()].map(([k, count]) => ({ key: k, count })).sort((a, b) => b.count - a.count);
}

export const SOURCE_LABELS: Record<LeadSource, string> = {
  website: 'Website (direct)',
  google: 'Google',
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  referral: 'Referral',
  phone: 'Phone call',
  'walk-in': 'Walk-in',
};

export function funnel(s: DBData, days = 90, now = new Date()) {
  const from = now.getTime() - days * 86400000;
  const ls = s.leads.filter((l) => new Date(l.createdAt).getTime() >= from);
  const reached = (l: Lead, stage: number) => {
    const order = { new: 0, contacted: 1, visit: 2, quoted: 3, won: 4, lost: -1 } as const;
    if (l.status === 'lost') {
      const hadQuote = !!l.quoteId;
      const hadVisit = !!l.visit;
      const r = hadQuote ? 3 : hadVisit ? 2 : l.contactedAt ? 1 : 0;
      return r >= stage;
    }
    return order[l.status] >= stage;
  };
  return [
    { stage: 'Enquiries', count: ls.length },
    { stage: 'Contacted', count: ls.filter((l) => reached(l, 1)).length },
    { stage: 'Site visit', count: ls.filter((l) => reached(l, 2)).length },
    { stage: 'Quoted', count: ls.filter((l) => reached(l, 3)).length },
    { stage: 'Won', count: ls.filter((l) => reached(l, 4)).length },
  ];
}

export function revenueByMonth(s: DBData, months = 6, now = new Date()) {
  const out: { key: string; label: string; total: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-IN', { month: 'short' }), total: 0 });
  }
  for (const q of acceptedQuotes(s)) {
    const d = new Date(q.acceptedAt!);
    const b = out.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) b.total += totalsOf(q).total;
  }
  return out;
}

export interface CustomerRow {
  phone: string;
  name: string;
  area: string;
  services: ServiceId[];
  enquiries: number;
  business: number;
  lastActivity: string;
  hasAmc: boolean;
}

export function customers(s: DBData): CustomerRow[] {
  const m = new Map<string, CustomerRow>();
  const touch = (phone: string, name: string, area: string, at: string, service?: ServiceId) => {
    const row = m.get(phone) ?? { phone, name, area, services: [], enquiries: 0, business: 0, lastActivity: at, hasAmc: false };
    if (service && !row.services.includes(service)) row.services.push(service);
    if (at > row.lastActivity) row.lastActivity = at;
    m.set(phone, row);
    return row;
  };
  for (const l of s.leads) touch(l.phone, l.company ? `${l.name} (${l.company})` : l.name, l.area, l.updatedAt, l.service).enquiries++;
  for (const q of acceptedQuotes(s)) touch(q.customer.phone, q.customer.name, q.customer.area, q.acceptedAt!, q.service).business += totalsOf(q).total;
  for (const a of s.amc) touch(a.customer.phone, a.customer.name, a.customer.area, a.start, a.service).hasAmc = true;
  for (const t of s.tickets) touch(t.customer.phone, t.customer.name, t.customer.area, t.createdAt, t.service);
  return [...m.values()].sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}
