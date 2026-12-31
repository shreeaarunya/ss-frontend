// Every message the business sends, worded once. The preview lists them in Admin → Alerts; the
// server sends them. Each WhatsApp message is a template: Meta approves the fixed wording once and
// the numbered blanks are filled in for each person, so Alerts shows exactly what was sent.
// Customers who gave an email address get the same text by email, and while WhatsApp is not
// connected email does all of its work (see `route`).
import type { AmcContract, Customer, EstimateResult, Invoice, Job, Lead, Notice, Quote, Settings, TeamMember, Ticket, Visit } from '@/types';
import { SERVICE_NAMES, SERVICE_SHORT } from './pricing/defaults';
import { addDays, formatDate, formatDay, formatINR, formatNumber, formatPhone, plural } from './utils';
import { estimatePrice, invoiceDue, totalsOf } from './quote';

export function siteUrl(s: Settings): string {
  const fallback = typeof window !== 'undefined' ? window.location.origin : 'https://sutarsolutions.in';
  return (s.siteUrl || fallback).replace(/\/$/, '');
}

export const customerLink = (s: Settings, tokenValue: string) => `${siteUrl(s)}/q/${tokenValue}`;
export const mapsLink = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

const first = (name: string) => name.trim().split(/\s+/)[0] || name;
/** "9:00 AM – 6:00 PM" reads "9:00 AM and 6:00 PM" after the word between. */
export const between = (hours: string) => hours.replace(/\s*(?:–|-|\bto\b)\s*/, ' and ');

// ---- the WhatsApp templates --------------------------------------------------------------------

export interface WaTemplate {
  /** Its name on Meta. Changed wording needs a new name (raise the number at the end) and a new approval. */
  name: string;
  /** What it is for, shown in Admin → Settings. */
  use: string;
  /** Meta's rules: no blank at the very start or end, and enough fixed words around the blanks. */
  body: string;
  /** Sample values, which Meta asks for when it checks the template. */
  example: string[];
}

const HELP = 'Questions? Call or WhatsApp';

export const WA_TEMPLATES = {
  ownerEnquiry: {
    name: 'sutar_new_enquiry_1',
    use: 'To you: a new enquiry',
    body: 'New enquiry {{1}} from your website.\n\nCustomer: {{2}}\nWork: {{3}}\nDetails: {{4}}\n\nOpen it here: {{5}}\n\nPlease call the customer as soon as you can.',
    example: ['SS-2027-0012', 'Asha Naik, +91 98765 43210', 'CCTV with 4 cameras, Taleigao', 'Estimate ₹32,000 – ₹36,000. Message: Please call after 5 PM', 'https://sutarsolutions.in/admin/enquiries/12'],
  },
  ownerUpdate: {
    name: 'sutar_owner_update_1',
    use: 'To you: visits, accepted quotations, payments and service requests',
    body: 'Hello {{1}}, there is an update on your website.\n\nWhat happened: {{2}}\nDetails: {{3}}\n\nOpen it here: {{4}}\n\nYou get this alert because you are the owner of Sutar Solutions.',
    example: ['Sankesh', 'Asha Naik booked a site visit for Sat, 2 Jan at 10:00 AM', 'SS-2027-0012, CCTV, Taleigao, +91 98765 43210', 'https://sutarsolutions.in/admin/enquiries/12'],
  },
  ownerDay: {
    name: 'sutar_daily_plan_1',
    use: 'To you: the plan for the day, every morning',
    body: 'Good morning {{1}}! Here is your plan for {{2}}.\n\nNew enquiries since yesterday: {{3}}\nSite visits today: {{4}}\nJobs today: {{5}}\nStill open: {{6}}\n\nHave a good day at work!',
    example: ['Sankesh', 'Sat, 2 Jan', '3 (1 urgent)', '10:00 AM Asha Naik, Taleigao', '3:00 PM 4 camera installation, Panaji', '2 follow-ups, 1 service request'],
  },
  enquiry: {
    name: 'sutar_enquiry_received_1',
    use: 'To customers: we have your enquiry or estimate',
    body: `Hi {{1}}, thank you for contacting Sutar Solutions. We have your request {{2}}.\n\nYour request: {{3}}\nNext step: {{4}}\n\nSee it, save the PDF or book a site visit here: {{5}}\n\n${HELP} {{6}} and we will help you.`,
    example: ['Asha', 'SS-2027-0012', 'CCTV with 4 cameras, ₹32,000 – ₹36,000', 'We will call you between 9:00 AM and 6:00 PM.', 'https://sutarsolutions.in/q/4f9a1c', '+91 70308 66653'],
  },
  visit: {
    name: 'sutar_visit_booked_1',
    use: 'To customers: your site visit is booked',
    body: `Hi {{1}}, your site visit with Sutar Solutions is booked.\n\nDay and time: {{2}}\nPlace: {{3}}\n\nWe will call you before we come. Change the time here: {{4}}\n\n${HELP} {{5}} and we will help you.`,
    example: ['Asha', 'Sat, 2 Jan at 10:00 AM', 'House 12, Taleigao', 'https://sutarsolutions.in/q/4f9a1c', '+91 70308 66653'],
  },
  quotation: {
    name: 'sutar_quotation_ready_1',
    use: 'To customers: your quotation is ready',
    body: `Hi {{1}}, your quotation from Sutar Solutions is ready.\n\nQuotation: {{2}}\nTotal: {{3}}, including GST\nValid until: {{4}}\n\nSee it, save the PDF or accept it here: {{5}}\n\n${HELP} {{6}} and we will help you.`,
    example: ['Asha', 'QT-2027-0004, CCTV with 4 cameras', '₹34,500', '17 Jan 2027', 'https://sutarsolutions.in/q/4f9a1c', '+91 70308 66653'],
  },
  service: {
    name: 'sutar_service_request_1',
    use: 'To customers: updates on a service request',
    body: `Hi {{1}}, this is about your service request {{2}} with Sutar Solutions.\n\nProblem: {{3}}\nUpdate: {{4}}\n\nFollow it here: {{5}}\n\n${HELP} {{6}} and we will help you.`,
    example: ['Asha', 'SR-0007', 'Camera is offline', 'We have it, and will call you to arrange a visit.', 'https://sutarsolutions.in/support?ticket=SR-0007', '+91 70308 66653'],
  },
  update: {
    name: 'sutar_customer_update_1',
    use: 'To customers: finished work, payments, AMC and referral credit',
    body: `Hi {{1}}, this is an update from Sutar Solutions about {{2}}.\n\nUpdate: {{3}}\n\nMore details: {{4}}\n\n${HELP} {{5}} and we will help you.`,
    example: ['Asha', 'your invoice INV-2027-0004', '₹8,600 is due by 9 Jan 2027.', 'https://sutarsolutions.in/q/4f9a1c', '+91 70308 66653'],
  },
  jobCard: {
    name: 'sutar_job_card_1',
    use: 'To technicians: the job card',
    body: 'Hello {{1}}, you have a job from Sutar Solutions.\n\nJob: {{2}}\nWhen: {{3}}\nCustomer: {{4}}\nAddress: {{5}}\n\nTo do: {{6}}\n\nPlease call the customer before you leave.',
    example: ['Ravi', 'JB-0009: CCTV with 4 cameras', 'Sat, 2 Jan at 10:00 AM', 'Asha Naik, +91 98765 43210', 'House 12, Taleigao', 'Mount the cameras; Run the cables; Set up phone viewing'],
  },
} satisfies Record<string, WaTemplate>;

export interface Message {
  /** The email subject. */
  subject: string;
  body: string;
  template: { name: string; params: string[] };
}

/** WhatsApp takes no line breaks, tabs or empty text inside a blank. */
const blank = (v: string) => {
  const t = v.replace(/\s+/g, ' ').trim();
  return t.length > 450 ? `${t.slice(0, 447).trimEnd()}…` : t || '-';
};

export const fillTemplate = (body: string, params: string[]) => body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => params[Number(n) - 1] ?? '');

function compose(key: keyof typeof WA_TEMPLATES, subject: string, ...values: string[]): Message {
  const t = WA_TEMPLATES[key];
  const params = values.map(blank);
  return { subject, template: { name: t.name, params }, body: fillTemplate(t.body, params) };
}

// ---- who gets a message, and how ---------------------------------------------------------------

export type NewNotice = Omit<Notice, 'id' | 'at' | 'status' | 'read'>;

/** Where the owner's emails go. */
export const ownerEmail = (s: Settings) => s.alertEmail || s.email;

/** An event for the owner: the bell in the admin panel and his WhatsApp, and for enquiries his email too. */
function toOwner(m: Message, s: Settings, o: { title: string; detail: string; link: string; email?: boolean; replyTo?: string }): NewNotice[] {
  const email = { to: ownerEmail(s), subject: m.subject };
  return [
    { channel: 'push', audience: 'owner', to: 'Admin app', title: o.title, body: o.detail, link: o.link },
    { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: o.title, body: m.body, template: m.template, link: o.link, email, replyTo: o.replyTo },
    ...(o.email ? [{ channel: 'email' as const, audience: 'owner' as const, to: email.to, title: email.subject, body: m.body, link: o.link, replyTo: o.replyTo }] : []),
  ];
}

/** A message to a customer: on WhatsApp, and by email when they gave an address. */
export function toCustomer(m: Message, c: Pick<Customer, 'phone' | 'email'>, title: string): NewNotice[] {
  return [
    { channel: 'whatsapp', audience: 'customer', to: c.phone, title, body: m.body, template: m.template, email: { to: c.email ?? '', subject: m.subject } },
    ...(c.email ? [{ channel: 'email' as const, audience: 'customer' as const, to: c.email, title: m.subject, body: m.body }] : []),
  ];
}

/** The email that stands in for a WhatsApp message. */
export const asEmail = (n: NewNotice): NewNotice => ({ channel: 'email', audience: n.audience, to: n.email!.to, title: n.email!.subject, body: n.body, link: n.link, replyTo: n.replyTo });

/**
 * Decides how each message goes out. Until WhatsApp is connected, email does its work: what it would
 * have brought goes to the person's email address instead, never twice. Once it is connected, the
 * address is kept for the messages WhatsApp fails to deliver. Messages to someone without an email
 * address stay WhatsApp messages, so the owner can send them by hand.
 * `emailOf` finds the address a customer gave another time.
 */
export function route(list: NewNotice[], on: { whatsapp: boolean; email: boolean }, emailOf: (phone: string) => string | undefined): NewNotice[] {
  return list.flatMap((n) => {
    if (n.channel !== 'whatsapp' || !n.email) return [n];
    const to = n.email.to || (n.audience === 'customer' && emailOf(n.to)) || '';
    const mailed = list.some((x) => x.channel === 'email' && x.audience === n.audience && x.to === to);
    if (on.whatsapp || !on.email || !to) return [{ ...n, email: to && !mailed ? { ...n.email, to } : undefined }];
    return mailed ? [] : [asEmail({ ...n, email: { ...n.email, to } })];
  });
}

// ---- enquiries ---------------------------------------------------------------------------------

const requestOf = (lead: Lead) => lead.estimate?.summary ?? (lead.urgent && lead.message ? `Urgent: ${lead.message}` : `${SERVICE_NAMES[lead.service]} in ${lead.area}`);

export function enquiryNotices(lead: Lead, s: Settings, option?: string): NewNotice[] {
  const est = lead.estimate;
  const link = `/admin/enquiries/${lead.id}`;
  const owner = compose(
    'ownerEnquiry',
    `${lead.urgent ? 'URGENT · ' : ''}New enquiry ${lead.ref} · ${SERVICE_SHORT[lead.service]} · ${lead.area}`,
    lead.urgent ? `${lead.ref} (URGENT, needs help now)` : lead.kind === 'business' ? `${lead.ref} (business)` : lead.ref,
    [`${lead.name}${lead.company ? ` (${lead.company})` : ''}`, formatPhone(lead.phone), lead.email].filter(Boolean).join(', '),
    `${est?.summary ?? SERVICE_NAMES[lead.service]}, ${lead.area}`,
    [est && `Estimate ${estimatePrice(est)}${option ? ` (${option})` : ''}`, lead.message && (est ? `Message: ${lead.message}` : lead.message)].filter(Boolean).join('. ') || 'No message',
    `${siteUrl(s)}${link}`,
  );
  const customer = compose(
    'enquiry',
    est ? `Your estimate ${lead.ref} from ${s.businessName}` : `We have your request ${lead.ref}`,
    first(lead.name),
    lead.ref,
    est ? `${est.summary}, ${estimatePrice(est)}` : requestOf(lead),
    lead.urgent ? `${s.ownerName} will call you very soon. If you see sparks or smell burning, switch off the main supply if it is safe to do so.` : `We will call you between ${between(s.hours)}.`,
    customerLink(s, lead.token),
    formatPhone(s.phone),
  );
  return [
    ...toOwner(owner, s, {
      title: lead.urgent ? `Urgent: ${lead.name}, ${lead.area}` : `New enquiry from ${lead.name}`,
      detail: `${lead.ref} · ${requestOf(lead)}${est ? ` · ${lead.area}` : ''}`, link, email: true, replyTo: lead.email,
    }),
    ...toCustomer(customer, lead, `Confirmation to ${lead.name}`),
  ];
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

/** Opens the owner's own WhatsApp chat with the customer: his personal follow-up, not a template. */
export function followUpText(lead: Lead, s: Settings): string {
  return `Hi ${first(lead.name)}, this is ${s.ownerName} from ${s.businessName} about your ${SERVICE_SHORT[lead.service] === 'CCTV' ? 'CCTV' : SERVICE_SHORT[lead.service].toLowerCase()} enquiry (${lead.ref}). When would be a good time to visit and take measurements? You can also pick a time here: ${customerLink(s, lead.token)}`;
}

// ---- site visits -------------------------------------------------------------------------------

const when = (v: Pick<Visit, 'date' | 'slot'>) => `${formatDay(v.date)} at ${v.slot}`;
const aboutLead = (lead: Lead) => `${lead.ref}, ${SERVICE_SHORT[lead.service]}, ${lead.area}, ${formatPhone(lead.phone)}`;

export function visitNotices(lead: Lead, v: Visit, s: Settings, by: 'customer' | 'owner' = 'customer'): NewNotice[] {
  const link = `/admin/enquiries/${lead.id}`;
  const customer = compose('visit', `Your site visit on ${when(v)}`, first(lead.name), when(v), [lead.address, lead.area].filter(Boolean).join(', '), customerLink(s, lead.token), formatPhone(s.phone));
  const title = `${lead.name} booked a site visit`;
  return [
    // The owner knows about a visit he booked himself.
    ...(by === 'owner' ? [] : toOwner(compose('ownerUpdate', title, first(s.ownerName), `${title} for ${when(v)}`, aboutLead(lead), `${siteUrl(s)}${link}`), s, { title, detail: `${when(v)} · ${lead.area}`, link, replyTo: lead.email })),
    ...toCustomer(customer, lead, `Visit confirmation to ${lead.name}`),
  ];
}

export function visitCancelledNotices(lead: Lead, v: Visit, s: Settings): NewNotice[] {
  const link = `/admin/enquiries/${lead.id}`;
  const title = `${lead.name} cancelled the site visit`;
  return toOwner(compose('ownerUpdate', title, first(s.ownerName), `${title} on ${when(v)}`, aboutLead(lead), `${siteUrl(s)}${link}`), s, { title, detail: `${when(v)} · ${lead.area}`, link, replyTo: lead.email });
}

// ---- quotations and payments -------------------------------------------------------------------

export function quotationMessage(q: Quote, s: Settings): Message {
  return compose(
    'quotation', `Your quotation ${q.number} from ${s.businessName}`, first(q.customer.name), `${q.number}, ${q.title}`, formatINR(totalsOf(q).total),
    formatDate(addDays(q.sentAt ?? new Date(), q.validDays)), customerLink(s, q.token), formatPhone(s.phone),
  );
}

export function quoteAcceptedNotices(q: Quote, s: Settings): NewNotice[] {
  const link = `/admin/quotes/${q.id}`;
  const title = `${q.customer.name} accepted ${q.number}`;
  const total = formatINR(totalsOf(q).total);
  return toOwner(
    compose('ownerUpdate', title, first(s.ownerName), `${title} for ${total}`, `${q.title}, ${q.customer.area}, ${formatPhone(q.customer.phone)}. Next: confirm the advance and set a date for the job.`, `${siteUrl(s)}${link}`),
    s, { title, detail: `${total}. Confirm the advance and schedule the job.`, link, replyTo: q.customer.email },
  );
}

/** The customer pressed "I have paid": the balance of `inv`, or the advance on the quotation. */
export function paymentClaimedNotices(q: Quote, amount: number, s: Settings, inv?: Invoice): NewNotice[] {
  const link = inv ? '/admin/invoices' : `/admin/quotes/${q.id}`;
  const title = `${q.customer.name} says ${formatINR(amount)} is paid`;
  const what = inv ? `Balance of invoice ${inv.number}` : `Advance for quotation ${q.number}`;
  return toOwner(
    compose('ownerUpdate', title, first(s.ownerName), title, `${what}, by UPI, ${formatPhone(q.customer.phone)}. Please check it in your bank app, then record it on the invoice.`, `${siteUrl(s)}${link}`),
    s, { title, detail: `${what}. Check it in your bank app.`, link, replyTo: q.customer.email },
  );
}

const update = (s: Settings, name: string, subject: string, about: string, text: string, link: string) => compose('update', subject, first(name), about, text, link, formatPhone(s.phone));

/** `tokenValue` is the customer's private link, when we know it. */
const pageOf = (s: Settings, tokenValue?: string) => (tokenValue ? customerLink(s, tokenValue) : siteUrl(s));

export function paymentReminderMessage(inv: Invoice, s: Settings, tokenValue?: string): Message {
  const due = formatINR(invoiceDue(inv));
  return update(s, inv.customer.name, `${due} due on invoice ${inv.number}`, `invoice ${inv.number}`, `${due} is due by ${formatDate(inv.dueDate)}.${s.upiId ? ` You can pay by UPI to ${s.upiId}.` : ''} If you have already paid, thank you.`, pageOf(s, tokenValue));
}

// ---- jobs --------------------------------------------------------------------------------------

export function jobCardMessage(job: Job, s: Settings): Message {
  const place = [job.customer.address, job.customer.area].filter(Boolean).join(', ');
  return compose(
    'jobCard', `Job ${job.number} on ${formatDay(job.date)}`, first(job.technician), `${job.number}: ${job.title}`, when(job), `${job.customer.name}, ${formatPhone(job.customer.phone)}`,
    `${place}. Map: ${mapsLink(`${place}, Goa`)}`, job.checklist.map((c) => c.label).join('; ') || `See ${siteUrl(s)}/admin/jobs/${job.id}`,
  );
}

export function jobCardNotices(job: Job, tech: Pick<TeamMember, 'phone' | 'email'>, s: Settings): NewNotice[] {
  const m = jobCardMessage(job, s);
  return [{
    channel: 'whatsapp', audience: 'technician', to: tech.phone, title: `Job card ${job.number} to ${job.technician}`, body: m.body, template: m.template, link: `/admin/jobs/${job.id}`,
    email: { to: tech.email ?? '', subject: m.subject },
  }];
}

export function jobDoneMessage(job: Job, s: Settings, tokenValue?: string): Message {
  const work = SERVICE_NAMES[job.service].replace(/^(?!CCTV)./, (c) => c.toLowerCase());
  return update(
    s, job.customer.name, `Your ${work} work is complete`, `your ${work} work (${job.number})`,
    `The work is complete. Thank you for choosing us!${s.googleReviewUrl ? ` If you are happy with it, a Google review helps us a lot: ${s.googleReviewUrl}` : ''}`, pageOf(s, tokenValue),
  );
}

// ---- service requests --------------------------------------------------------------------------

function ticketMessage(t: Ticket, subject: string, text: string, s: Settings): Message {
  return compose('service', subject, first(t.customer.name), t.number, t.category, text, `${siteUrl(s)}/support?ticket=${t.number}`, formatPhone(s.phone));
}

export function ticketNotices(t: Ticket, s: Settings): NewNotice[] {
  const title = `Service request from ${t.customer.name}`;
  const link = '/admin/support';
  return [
    ...toOwner(
      compose('ownerUpdate', `${title}: ${t.category}`, first(s.ownerName), `${title}: ${t.category}`, `${t.number}, ${t.customer.area}, ${formatPhone(t.customer.phone)}. ${t.description}`, `${siteUrl(s)}${link}`),
      s, { title, detail: `${t.number} · ${t.category} · ${t.customer.area}`, link, replyTo: t.customer.email },
    ),
    ...toCustomer(ticketMessage(t, `We have your service request ${t.number}`, 'We have it, and will call you to arrange a visit.', s), t.customer, `Request confirmation to ${t.customer.name}`),
  ];
}

export const ticketUpdateNotices = (t: Ticket, text: string, s: Settings): NewNotice[] => toCustomer(ticketMessage(t, `Update on your service request ${t.number}`, text, s), t.customer, `Update on ${t.number} to ${t.customer.name}`);

// ---- AMC ---------------------------------------------------------------------------------------

export const amcReminderMessage = (a: AmcContract, s: Settings): Message =>
  update(s, a.customer.name, `Your AMC ends on ${formatDate(a.end)}`, `your ${a.plan} AMC (${a.number})`, `It ends on ${formatDate(a.end)}. Renew it to keep priority service and regular check-ups.`, siteUrl(s));

export const amcRenewedMessage = (a: AmcContract, s: Settings): Message =>
  update(s, a.customer.name, `Your AMC is renewed until ${formatDate(a.end)}`, `your ${a.plan} AMC (${a.number})`, `It is renewed until ${formatDate(a.end)}. Thank you for staying with us.`, siteUrl(s));

// ---- referrals (the programme itself is in referrals.ts) ----------------------------------------

export const referralMessage = (to: string, subject: string, code: string, text: string, s: Settings): Message => update(s, to, subject, `your referral code ${code}`, text, `${siteUrl(s)}/refer`);

// ---- the owner's morning summary, and the test alert ---------------------------------------------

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

export function dailySummaryNotice(n: SummaryNumbers, s: Settings, date = new Date()): NewNotice {
  const list = (rows: string[]) => (rows.length ? [...rows.slice(0, 5), ...(rows.length > 5 ? [`and ${rows.length - 5} more`] : [])].join('; ') : 'none');
  const open = [
    n.followUps && plural(n.followUps, 'follow-up'), n.openTickets && plural(n.openTickets, 'service request'), n.amcDue && plural(n.amcDue, 'AMC visit or renewal', 'AMC visits or renewals'),
    n.dueAmount > 0 && `${formatINR(n.dueAmount)} to collect`,
  ].filter(Boolean).join(', ');
  const m = compose(
    'ownerDay', `Your plan for ${formatDay(date)}`, first(s.ownerName), formatDay(date), `${n.newEnquiries}${n.urgent ? ` (${n.urgent} urgent)` : ''}`,
    list(n.visitsToday.map((v) => `${v.slot} ${v.name}, ${v.area}`)), list(n.jobsToday.map((j) => `${j.slot} ${j.title} (${j.technician})`)), open || 'nothing, you are all caught up',
  );
  return { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: 'Your plan for the day', body: m.body, template: m.template, link: '/admin', email: { to: ownerEmail(s), subject: m.subject } };
}

/** A test of one channel, so nothing stands in for it. */
export function testNotice(channel: 'whatsapp' | 'email', s: Settings): NewNotice {
  const m = compose('ownerUpdate', `Test alert from ${s.businessName}`, first(s.ownerName), 'You sent yourself a test alert', `${channel === 'email' ? 'Email' : 'WhatsApp'} alerts are working. There is nothing you need to do.`, `${siteUrl(s)}/admin/alerts`);
  return channel === 'email'
    ? { channel, audience: 'owner', to: ownerEmail(s), title: m.subject, body: m.body }
    : { channel, audience: 'owner', to: s.ownerWhatsapp, title: 'Test alert', body: m.body, template: m.template };
}
