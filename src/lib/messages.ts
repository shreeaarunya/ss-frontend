// Message templates for WhatsApp, email and phone alerts.
// In this preview they are logged in Admin → Alerts; the backend will send them
// through the WhatsApp Cloud API and email using exactly these texts.
import type { AmcContract, EstimateResult, Invoice, Job, Lead, Quote, Settings, Ticket, Visit } from '@/types';
import { SERVICE_NAMES, SERVICE_SHORT } from './pricing/defaults';
import { formatDate, formatDay, formatINR, formatNumber, formatPhone } from './utils';
import { estimatePrice, invoiceDue, totalsOf } from './quote';

export function siteUrl(s: Settings): string {
  const fallback = typeof window !== 'undefined' ? window.location.origin : 'https://sutarsolutions.in';
  return (s.siteUrl || fallback).replace(/\/$/, '');
}

export const customerLink = (s: Settings, tokenValue: string) => `${siteUrl(s)}/q/${tokenValue}`;
export const adminLeadLink = (s: Settings, lead: Lead) => `${siteUrl(s)}/admin/enquiries/${lead.id}`;
export const mapsLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function ownerEnquiryText(lead: Lead, s: Settings, tierName?: string): string {
  const head = lead.urgent ? `URGENT ${lead.ref}: needs help now` : `New ${lead.kind === 'business' ? 'business enquiry' : 'enquiry'} ${lead.ref}`;
  return [
    head,
    `${SERVICE_SHORT[lead.service]}${lead.estimate ? ` · ${lead.estimate.summary}` : ''} · ${lead.area}`,
    lead.estimate ? `Estimate: ${estimatePrice(lead.estimate)}${tierName ? ` (${tierName})` : ''}` : null,
    lead.company ? `Organisation: ${lead.company}` : null,
    `Customer: ${lead.name} · ${formatPhone(lead.phone)}`,
    lead.message ? `Message: ${lead.message}` : null,
    `Open: ${adminLeadLink(s, lead)}`,
  ].filter(Boolean).join('\n');
}

export function ownerEnquiryEmail(lead: Lead, s: Settings, tierName?: string): { subject: string; body: string } {
  return {
    subject: `${lead.urgent ? 'URGENT · ' : ''}New enquiry ${lead.ref} · ${SERVICE_SHORT[lead.service]} · ${lead.area}`,
    body: [
      `${lead.name} (${formatPhone(lead.phone)}${lead.email ? `, ${lead.email}` : ''}) sent ${lead.urgent ? 'an urgent request' : 'an enquiry'} from the website.`,
      '',
      `Service: ${SERVICE_NAMES[lead.service]}`,
      lead.estimate ? `Requirement: ${lead.estimate.summary}` : null,
      lead.estimate ? `Estimate: ${estimatePrice(lead.estimate)}${tierName ? ` (${tierName})` : ''}, itemised PDF attached` : null,
      `Area: ${lead.area}`,
      lead.message ? `Message: ${lead.message}` : null,
      '',
      `Open in admin: ${adminLeadLink(s, lead)}`,
    ].filter((x) => x !== null).join('\n'),
  };
}

export function customerEnquiryText(lead: Lead, s: Settings): string {
  if (lead.urgent) {
    return `Hi ${first(lead.name)}, we got your urgent request (${lead.ref}). ${s.ownerName} will call you shortly on ${formatPhone(lead.phone)}. If you see sparks or smell burning, switch off the main supply if it is safe to do so.\n– ${s.businessName}`;
  }
  return [
    `Hi ${first(lead.name)}, thank you for contacting ${s.businessName}.`,
    lead.estimate ? `Your estimate ${lead.ref} for ${lead.estimate.custom ? lead.estimate.summary : lead.estimate.summary.toLowerCase()}: ${estimatePrice(lead.estimate)}.` : `Your reference number is ${lead.ref}.`,
    `View it, download the PDF or book a site visit: ${customerLink(s, lead.token)}`,
    `We will call you between ${s.hours}.`,
    `– ${s.ownerName}, ${s.businessName}`,
  ].join('\n');
}

/** The whole package as a WhatsApp message, for customers who would rather chat than fill in a form. */
export function packageEnquiryText(e: EstimateResult, groups: { label: string; rows: { name: string; qty: number; unit: string; rate?: number; amount: number }[] }[], area: string, s: Settings): string {
  return [
    `Hi ${s.businessName}, I built this CCTV package on your website and would like a quotation.`,
    '',
    `*${e.summary}*`,
    area ? `Area: ${area}` : null,
    ...groups.flatMap((g) => {
      const rows = g.rows.filter((r) => r.qty > 0);
      return rows.length ? ['', `*${g.label}*`, ...rows.map((r) => `• ${r.name}: ${formatNumber(r.qty)} ${r.unit}, ${r.rate === undefined ? 'price on request' : formatINR(r.amount)}`)] : [];
    }),
    '',
    e.discount > 0 ? `Offer: -${formatINR(e.discount)}` : null,
    `*Total: ${formatINR(e.total)}* including GST`,
  ].filter((x) => x !== null).join('\n');
}

export function visitOwnerText(lead: Lead, v: Visit, s: Settings): string {
  return `Site visit booked: ${lead.ref}\n${formatDay(v.date)} at ${v.slot}\n${lead.name} · ${formatPhone(lead.phone)} · ${lead.area}\nOpen: ${adminLeadLink(s, lead)}`;
}

export function visitCustomerText(lead: Lead, v: Visit, s: Settings): string {
  return `Hi ${first(lead.name)}, your site visit is booked for ${formatDay(v.date)} at ${v.slot}. We will call before we come. Reschedule here: ${customerLink(s, lead.token)}\n– ${s.businessName}`;
}

export function quoteCustomerText(q: Quote, s: Settings): string {
  const t = totalsOf(q);
  return `Hi ${first(q.customer.name)}, here is your quotation ${q.number} from ${s.businessName}: ${formatINR(t.total)} including GST, valid for ${q.validDays} days.\nView, download or accept it here: ${customerLink(s, q.token)}\n– ${s.ownerName}`;
}

export function quoteAcceptedOwnerText(q: Quote): string {
  const t = totalsOf(q);
  return `Quotation accepted: ${q.number}\n${q.customer.name} · ${formatPhone(q.customer.phone)}\nValue: ${formatINR(t.total)}\nNext: confirm the advance and schedule the job.`;
}

export function paymentClaimedOwnerText(q: Quote, amount: number): string {
  return `Payment to check: ${q.customer.name} says they paid the advance of ${formatINR(amount)} for ${q.number} by UPI. Please confirm it in your bank app.`;
}

export function jobCardText(job: Job, s: Settings): string {
  const done = job.checklist.map((c) => `- ${c.label}`).join('\n');
  return [
    `Job ${job.number}: ${job.title}`,
    `${formatDay(job.date)} at ${job.slot}`,
    `Customer: ${job.customer.name} · ${formatPhone(job.customer.phone)}`,
    `Address: ${job.customer.address ? job.customer.address + ', ' : ''}${job.customer.area}`,
    `Map: ${mapsLink(`${job.customer.address ?? ''} ${job.customer.area}, Goa`)}`,
    '',
    'Checklist:',
    done,
    '',
    `– ${s.businessName}`,
  ].join('\n');
}

export function jobDoneCustomerText(job: Job, s: Settings, tokenValue?: string): string {
  return [
    `Hi ${first(job.customer.name)}, your ${SERVICE_NAMES[job.service].toLowerCase()} work (${job.number}) is complete. Thank you for choosing ${s.businessName}.`,
    tokenValue ? `Your handover details and warranty: ${customerLink(s, tokenValue)}` : null,
    s.googleReviewUrl ? `If you are happy with our work, a Google review helps us a lot: ${s.googleReviewUrl}` : null,
  ].filter(Boolean).join('\n');
}

export function ticketOwnerText(t: Ticket): string {
  return `Service request ${t.number}: ${t.category}\n${t.customer.name} · ${formatPhone(t.customer.phone)} · ${t.customer.area}\n${t.description}`;
}

export function ticketCustomerText(t: Ticket, s: Settings): string {
  return `Hi ${first(t.customer.name)}, we have your service request ${t.number} (${t.category}). We will call you to arrange a visit. Track it here: ${siteUrl(s)}/support?ticket=${t.number}\n– ${s.businessName}`;
}

export function ticketUpdateText(t: Ticket, update: string, s: Settings): string {
  return `Update on your service request ${t.number}: ${update}\n– ${s.businessName}`;
}

export function amcReminderText(a: AmcContract, s: Settings): string {
  return `Hi ${first(a.customer.name)}, your ${a.plan} AMC (${a.number}) ends on ${formatDate(a.end)}. Renew now to keep priority service and scheduled check-ups. Reply here or call ${s.phone}.\n– ${s.businessName}`;
}

export function amcVisitText(a: AmcContract, s: Settings): string {
  return `Hi ${first(a.customer.name)}, your next ${a.plan} maintenance visit is due on ${formatDate(a.nextVisit)}. We will call to confirm a time.\n– ${s.businessName}`;
}

export function paymentReminderText(inv: Invoice, s: Settings): string {
  return `Hi ${first(inv.customer.name)}, a friendly reminder that ${formatINR(invoiceDue(inv))} is due on invoice ${inv.number}${s.upiId ? `. Pay by UPI to ${s.upiId}` : ''}. Thank you!\n– ${s.businessName}`;
}

export function followUpText(lead: Lead, s: Settings): string {
  return `Hi ${first(lead.name)}, this is ${s.ownerName} from ${s.businessName} about your ${SERVICE_SHORT[lead.service].toLowerCase()} enquiry (${lead.ref}). When would be a good time to visit and take measurements? You can also pick a slot here: ${customerLink(s, lead.token)}`;
}

export interface SummaryNumbers {
  newEnquiries: number;
  urgent: number;
  visitsToday: { name: string; slot: string; area: string }[];
  jobsToday: { title: string; slot: string; technician: string }[];
  followUps: number;
  amcDue: number;
  openTickets: number;
  dueAmount: number;
}

export function dailySummaryText(n: SummaryNumbers, s: Settings, date = new Date()): string {
  const visits = n.visitsToday.length ? n.visitsToday.map((v) => `- ${v.slot}: ${v.name}, ${v.area}`).join('\n') : '- None';
  const jobs = n.jobsToday.length ? n.jobsToday.map((j) => `- ${j.slot}: ${j.title} (${j.technician})`).join('\n') : '- None';
  return [
    `Good morning ${first(s.ownerName)}! Your day, ${formatDay(date)}:`,
    `New enquiries since yesterday: ${n.newEnquiries}${n.urgent ? ` (${n.urgent} urgent)` : ''}`,
    `Site visits today:\n${visits}`,
    `Jobs today:\n${jobs}`,
    `Follow-ups due: ${n.followUps} · AMC due this month: ${n.amcDue} · Open service requests: ${n.openTickets}`,
    n.dueAmount > 0 ? `Payments to collect: ${formatINR(n.dueAmount)}` : null,
  ].filter(Boolean).join('\n');
}
