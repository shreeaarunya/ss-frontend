// The preview's data layer. Everything is kept in the browser (localStorage) so
// the site and the admin panel work end to end without a server. Each action
// maps one-to-one onto a future API endpoint; swap the bodies for fetch calls
// when the backend is ready.
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  AmcContract, Area, Coupon, EstimateInput, EstimatorConfig, Faq, Invoice, Job, Lead, LeadKind, LeadSource, LeadStatus, MediaItem, Notice, Package, Payment,
  PriceItem, Project, Promotion, Quote, QuoteStatus, ServiceId, Settings, SiteContent, TestReport, Testimonial, Ticket, TicketStatus,
} from '@/types';
import { SAMPLE_AREAS, SAMPLE_COUPONS, SAMPLE_ESTIMATOR, SAMPLE_PRICE_ITEMS } from '@/data/catalog';
import { DEFAULT_FAQS, DEFAULT_PACKAGES, DEFAULT_SETTINGS, SAMPLE_PROJECTS, SAMPLE_TESTIMONIALS } from '@/data/content';
import { DEFAULT_SITE, samplePromotions } from '@/data/site';
import { deleteStored } from '@/lib/media';
import { buildDemo, referralCode } from '@/data/demo';
import { estimate, type PricingContext } from '@/lib/pricing/engine';
import * as msg from '@/lib/messages';
import { linesFromEstimate, totalsFor } from '@/lib/quote';
import { checklistFor, devicesFromLines } from '@/lib/jobs';
import { addDays, addMonths, dayKey, iso, pad, token, uid } from '@/lib/utils';
import { summaryNumbers } from '@/lib/insights';

export const STORAGE_KEY = 'sutar-solutions-demo';
// 2: website content, promotions and the photo library. 3: new design defaults (photos, palette).
const VERSION = 3;

type CounterKey = 'lead' | 'quote' | 'job' | 'amc' | 'ticket' | 'invoice' | 'report';

export interface DBData {
  settings: Settings;
  priceItems: PriceItem[];
  estimator: EstimatorConfig;
  areas: Area[];
  coupons: Coupon[];
  packages: Package[];
  projects: Project[];
  testimonials: Testimonial[];
  faqs: Faq[];
  leads: Lead[];
  quotes: Quote[];
  jobs: Job[];
  amc: AmcContract[];
  tickets: Ticket[];
  invoices: Invoice[];
  notices: Notice[];
  testReports: TestReport[];
  counters: Record<CounterKey, number>;
  site: SiteContent;
  promotions: Promotion[];
  /** Photo library: details only. The photos themselves live in IndexedDB (src/lib/media.ts). */
  media: MediaItem[];
}

export interface ContactInput {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  message?: string;
}

export function pricingContext(s: Pick<DBData, 'priceItems' | 'estimator' | 'areas' | 'coupons'>): PricingContext {
  return { items: s.priceItems, config: s.estimator, areas: s.areas, coupons: s.coupons };
}

export function createInitialData(): DBData {
  const base = {
    settings: structuredClone(DEFAULT_SETTINGS),
    priceItems: structuredClone(SAMPLE_PRICE_ITEMS),
    estimator: structuredClone(SAMPLE_ESTIMATOR),
    areas: structuredClone(SAMPLE_AREAS),
    coupons: structuredClone(SAMPLE_COUPONS),
    packages: structuredClone(DEFAULT_PACKAGES),
    projects: structuredClone(SAMPLE_PROJECTS),
    testimonials: structuredClone(SAMPLE_TESTIMONIALS),
    faqs: structuredClone(DEFAULT_FAQS),
    site: structuredClone(DEFAULT_SITE),
    promotions: samplePromotions(),
    media: [] as MediaItem[],
  };
  return { ...base, ...buildDemo(pricingContext(base), base.settings) };
}

type NewNotice = Omit<Notice, 'id' | 'status' | 'read' | 'at'> & { read?: boolean };

interface Actions {
  // ---- public website ----
  submitEstimate: (a: { input: EstimateInput; contact: ContactInput; source: LeadSource; referral?: string; kind?: 'estimate' | 'package'; packageName?: string }) => Lead;
  submitEnquiry: (a: { kind: Exclude<LeadKind, 'estimate' | 'package'>; service: ServiceId; contact: ContactInput; area: string; company?: string; attachments?: string[]; source: LeadSource }) => Lead;
  bookVisit: (leadId: string, date: string, slot: string, by?: 'customer' | 'owner') => void;
  cancelVisit: (leadId: string) => void;
  acceptQuote: (quoteId: string) => void;
  claimPayment: (quoteId: string, amount: number) => void;
  raiseTicket: (a: { name: string; phone: string; area: string; service: ServiceId; category: string; description: string; photo?: string; reference?: string }) => Ticket;
  // ---- enquiries ----
  addManualLead: (a: { name: string; phone: string; area: string; service: ServiceId; source: LeadSource; message?: string }) => Lead;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  setLeadStatus: (id: string, status: LeadStatus, reason?: string) => void;
  markContacted: (id: string, how: string) => void;
  addLeadNote: (id: string, text: string) => void;
  deleteLead: (id: string) => void;
  // ---- quotations ----
  createQuote: (leadId?: string) => Quote;
  saveQuote: (q: Quote) => void;
  sendQuote: (id: string) => Quote | undefined;
  setQuoteStatus: (id: string, status: QuoteStatus) => void;
  deleteQuote: (id: string) => void;
  // ---- jobs ----
  createJob: (quoteId: string, date: string, slot: string, technician: string) => Job | undefined;
  updateJob: (id: string, patch: Partial<Job>) => void;
  toggleChecklist: (jobId: string, itemId: string) => void;
  completeJob: (id: string) => void;
  // ---- AMC ----
  createAmc: (c: Omit<AmcContract, 'id' | 'number'>) => AmcContract;
  updateAmc: (id: string, patch: Partial<AmcContract>) => void;
  logAmcVisit: (id: string) => void;
  renewAmc: (id: string) => void;
  remindAmc: (id: string) => void;
  // ---- service requests ----
  updateTicket: (id: string, patch: Partial<Ticket>) => void;
  addTicketUpdate: (id: string, text: string, status?: TicketStatus) => void;
  // ---- invoices ----
  createInvoice: (quoteId: string) => Invoice | undefined;
  addPayment: (invoiceId: string, p: Omit<Payment, 'id'>) => void;
  remindPayment: (invoiceId: string) => void;
  // ---- catalogue and settings ----
  upsertPriceItem: (item: PriceItem) => void;
  deletePriceItem: (id: string) => void;
  importPriceItems: (items: PriceItem[]) => number;
  bulkAdjustRates: (category: string, percent: number) => number;
  adjustStock: (id: string, delta: number) => void;
  updateEstimator: (patch: Partial<EstimatorConfig>) => void;
  setAreas: (areas: Area[]) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  upsertPackage: (p: Package) => void;
  upsertCoupon: (c: Coupon, originalCode?: string) => void;
  deleteCoupon: (code: string) => void;
  upsertProject: (p: Project) => void;
  deleteProject: (id: string) => void;
  upsertTestimonial: (t: Testimonial) => void;
  deleteTestimonial: (id: string) => void;
  upsertFaq: (f: Faq) => void;
  deleteFaq: (id: string) => void;
  saveTestReport: (r: Omit<TestReport, 'id' | 'number'> & { id?: string; number?: string }) => TestReport;
  // ---- alerts ----
  markNoticesRead: () => void;
  sendDailySummary: () => void;
  sendTestAlert: () => void;
  logNotice: (n: NewNotice) => void;
  resetDemo: () => void;
  // ---- website ----
  /** Replaces whole sections of the site content, e.g. { home: {...} }. */
  updateSite: (patch: Partial<SiteContent>) => void;
  upsertPromotion: (p: Promotion) => void;
  deletePromotion: (id: string) => void;
  addMedia: (items: MediaItem[]) => void;
  /** Removes a photo from the library and from everywhere it was used. */
  removeMedia: (id: string) => void;
}

export type DB = DBData & Actions;

const nowIso = () => iso();
const act = (text: string, by?: string) => ({ id: uid('ac_'), at: nowIso(), text, by });

export const useDB = create<DB>()(
  persist(
    (set, get) => {
      const notice = (n: NewNotice): Notice => ({ id: uid('nt_'), at: nowIso(), status: 'sent', read: n.read ?? n.audience !== 'owner', ...n });
      const addNotices = (list: NewNotice[]) => set((s) => ({ notices: [...list.map(notice), ...s.notices].slice(0, 400) }));
      const nextNumber = (k: CounterKey) => {
        const n = get().counters[k] + 1;
        set((s) => ({ counters: { ...s.counters, [k]: n } }));
        return n;
      };
      const year = () => new Date().getFullYear();
      const patchLead = (id: string, fn: (l: Lead) => Lead) => set((s) => ({ leads: s.leads.map((l) => (l.id === id ? { ...fn(l), updatedAt: nowIso() } : l)) }));
      const tierName = (l: Lead) => (l.estimate ? get().estimator.tiers[l.estimate.tier].name : undefined);

      const announceLead = (lead: Lead) => {
        const s = get().settings;
        const email = msg.ownerEnquiryEmail(lead, s, tierName(lead));
        addNotices([
          { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: lead.urgent ? `URGENT ${lead.ref}` : `New enquiry ${lead.ref}`, body: msg.ownerEnquiryText(lead, s, tierName(lead)), link: `/admin/enquiries/${lead.id}` },
          { channel: 'email', audience: 'owner', to: s.alertEmail, title: email.subject, body: email.body, link: `/admin/enquiries/${lead.id}` },
          { channel: 'push', audience: 'owner', to: 'Admin app', title: lead.urgent ? `Urgent: ${lead.name}, ${lead.area}` : `New enquiry from ${lead.name}`, body: lead.estimate ? `${lead.estimate.summary} · ${lead.area}` : lead.message ?? lead.area, link: `/admin/enquiries/${lead.id}` },
          { channel: 'whatsapp', audience: 'customer', to: lead.phone, title: `Confirmation to ${lead.name}`, body: msg.customerEnquiryText(lead, s) },
        ]);
      };

      const newLead = (fields: Omit<Lead, 'id' | 'ref' | 'token' | 'createdAt' | 'updatedAt' | 'referralCode' | 'notes' | 'activity' | 'status'> & { activityText: string }): Lead => {
        const n = nextNumber('lead');
        const { activityText, ...rest } = fields;
        const lead: Lead = {
          ...rest, id: uid('ld_'), ref: `SS-${year()}-${pad(n)}`, token: token(), createdAt: nowIso(), updatedAt: nowIso(),
          referralCode: referralCode(fields.name, n + 101), notes: [], activity: [act(activityText)], status: 'new',
        };
        set((s) => ({ leads: [lead, ...s.leads] }));
        return lead;
      };

      return {
        ...createInitialData(),

        // ---------------------------------------------------------------- public
        submitEstimate: ({ input, contact, source, referral, kind = 'estimate', packageName }) => {
          const s = get();
          const referrer = referral ? s.leads.find((l) => l.referralCode.toUpperCase() === referral.trim().toUpperCase()) : undefined;
          const finalInput: EstimateInput = { ...input, coupon: input.coupon || (referrer && s.coupons.some((c) => c.code === 'REFER500' && c.active) ? 'REFER500' : undefined) };
          const est = estimate(finalInput, pricingContext(s));
          const lead = newLead({
            kind, service: input.service, name: contact.name.trim(), phone: contact.phone, email: contact.email || undefined, area: input.property.area,
            address: contact.address || undefined, message: [packageName ? `Package: ${packageName}` : '', contact.message ?? ''].filter(Boolean).join(' · ') || undefined,
            source: referrer ? 'referral' : source, referredBy: referrer?.referralCode, input: finalInput, estimate: est, urgent: false,
            activityText: kind === 'package' ? `Package enquiry: ${packageName}` : 'Estimate submitted on the website',
          });
          if (referrer) patchLead(lead.id, (l) => ({ ...l, activity: [act(`Referred by ${referrer.name} (code ${referrer.referralCode})`), ...l.activity] }));
          announceLead(get().leads.find((l) => l.id === lead.id)!);
          return get().leads.find((l) => l.id === lead.id)!;
        },

        submitEnquiry: ({ kind, service, contact, area, company, attachments, source }) => {
          const lead = newLead({
            kind, service, name: contact.name.trim(), phone: contact.phone, email: contact.email || undefined, area, address: contact.address || undefined,
            company: company || undefined, message: contact.message || undefined, attachments, source, urgent: kind === 'urgent',
            activityText: kind === 'urgent' ? `Urgent request: ${contact.message ?? ''}` : kind === 'business' ? 'Business enquiry received from the website' : 'Enquiry received from the contact form',
          });
          announceLead(lead);
          return lead;
        },

        bookVisit: (leadId, date, slot, by = 'customer') => {
          patchLead(leadId, (l) => ({
            ...l, visit: { date, slot, status: 'booked' }, status: l.status === 'new' || l.status === 'contacted' ? 'visit' : l.status,
            activity: [...l.activity, act(`Site visit ${l.visit ? 'moved' : 'booked'} for ${date} at ${slot}`, by === 'owner' ? get().settings.ownerName : undefined)],
          }));
          const lead = get().leads.find((l) => l.id === leadId);
          if (!lead?.visit) return;
          const s = get().settings;
          addNotices([
            { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: `Site visit booked ${lead.ref}`, body: msg.visitOwnerText(lead, lead.visit, s), link: `/admin/enquiries/${lead.id}`, read: by === 'owner' },
            { channel: 'whatsapp', audience: 'customer', to: lead.phone, title: `Visit confirmation to ${lead.name}`, body: msg.visitCustomerText(lead, lead.visit, s) },
          ]);
        },

        cancelVisit: (leadId) =>
          patchLead(leadId, (l) => ({ ...l, visit: l.visit ? { ...l.visit, status: 'cancelled' } : undefined, status: l.status === 'visit' ? 'contacted' : l.status, activity: [...l.activity, act('Site visit cancelled')] })),

        acceptQuote: (quoteId) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q || q.status === 'accepted') return;
          set((s) => ({ quotes: s.quotes.map((x) => (x.id === quoteId ? { ...x, status: 'accepted', acceptedAt: nowIso(), updatedAt: nowIso() } : x)) }));
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, status: 'won', activity: [...l.activity, act(`Quotation ${q.number} accepted by the customer`)] }));
          const s = get().settings;
          addNotices([
            { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: `Quotation accepted ${q.number}`, body: msg.quoteAcceptedOwnerText(q), link: `/admin/quotes/${q.id}` },
            { channel: 'push', audience: 'owner', to: 'Admin app', title: `${q.customer.name} accepted ${q.number}`, body: 'Confirm the advance and schedule the job.', link: `/admin/quotes/${q.id}` },
          ]);
        },

        claimPayment: (quoteId, amount) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q) return;
          set((s) => ({ quotes: s.quotes.map((x) => (x.id === quoteId ? { ...x, paymentClaimedAt: nowIso() } : x)) }));
          const s = get().settings;
          addNotices([{ channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: `Payment to check ${q.number}`, body: msg.paymentClaimedOwnerText(q, amount), link: `/admin/quotes/${q.id}` }]);
        },

        raiseTicket: ({ name, phone, area, service, category, description, photo, reference }) => {
          const n = nextNumber('ticket');
          const t: Ticket = {
            id: uid('tk_'), number: `SR-${pad(n)}`, token: token(), createdAt: nowIso(), customer: { name: name.trim(), phone, area }, service, category, description, photo, reference,
            status: 'open', updates: [],
          };
          set((s) => ({ tickets: [t, ...s.tickets] }));
          const st = get().settings;
          addNotices([
            { channel: 'whatsapp', audience: 'owner', to: st.ownerWhatsapp, title: `Service request ${t.number}`, body: msg.ticketOwnerText(t), link: '/admin/support' },
            { channel: 'push', audience: 'owner', to: 'Admin app', title: `Service request from ${t.customer.name}`, body: `${t.category} · ${t.customer.area}`, link: '/admin/support' },
            { channel: 'whatsapp', audience: 'customer', to: phone, title: `Request confirmation to ${t.customer.name}`, body: msg.ticketCustomerText(t, st) },
          ]);
          return t;
        },

        // ---------------------------------------------------------------- enquiries
        addManualLead: ({ name, phone, area, service, source, message }) =>
          newLead({ kind: 'contact', service, name, phone, area, message, source, urgent: false, activityText: `Enquiry added by ${get().settings.ownerName} (${source})` }),

        updateLead: (id, patch) => patchLead(id, (l) => ({ ...l, ...patch })),

        setLeadStatus: (id, status, reason) =>
          patchLead(id, (l) => ({ ...l, status, lostReason: status === 'lost' ? reason ?? l.lostReason : l.lostReason, activity: [...l.activity, act(status === 'lost' ? `Marked lost${reason ? `: ${reason}` : ''}` : `Status changed to ${status}`, get().settings.ownerName)] })),

        markContacted: (id, how) =>
          patchLead(id, (l) => ({ ...l, contactedAt: l.contactedAt ?? nowIso(), status: l.status === 'new' ? 'contacted' : l.status, activity: [...l.activity, act(how, get().settings.ownerName)] })),

        addLeadNote: (id, text) => patchLead(id, (l) => ({ ...l, notes: [...l.notes, act(text, get().settings.ownerName)] })),

        deleteLead: (id) => set((s) => ({ leads: s.leads.filter((l) => l.id !== id) })),

        // ---------------------------------------------------------------- quotations
        createQuote: (leadId) => {
          const s = get();
          const lead = leadId ? s.leads.find((l) => l.id === leadId) : undefined;
          const n = nextNumber('quote');
          const q: Quote = {
            id: uid('qt_'), number: `QT-${year()}-${pad(n)}`, token: lead?.token ?? token(), leadId: lead?.id, service: lead?.service ?? 'cctv',
            title: lead?.estimate?.summary ?? (lead ? `${lead.service === 'cctv' ? 'CCTV' : lead.service === 'electrical' ? 'Electrical' : 'Security'} work` : 'New quotation'),
            customer: lead ? { name: lead.company ? `${lead.name} (${lead.company})` : lead.name, phone: lead.phone, email: lead.email, area: lead.area, address: lead.address } : { name: '', phone: '', area: s.areas[0]?.name ?? '' },
            lines: lead?.estimate ? linesFromEstimate(lead.estimate) : [], discount: lead?.estimate?.discount ?? 0, createdAt: nowIso(), updatedAt: nowIso(),
            validDays: s.settings.quoteValidDays, status: 'draft', version: 1, versions: [], notes: '',
          };
          set((st) => ({ quotes: [q, ...st.quotes] }));
          if (lead) patchLead(lead.id, (l) => ({ ...l, quoteId: q.id, activity: [...l.activity, act(`Quotation ${q.number} drafted`, s.settings.ownerName)] }));
          return q;
        },

        saveQuote: (q) =>
          set((s) => {
            const prev = s.quotes.find((x) => x.id === q.id);
            let next = { ...q, updatedAt: nowIso() };
            if (prev && prev.status === 'sent') {
              const before = totalsFor(prev.lines, prev.discount).total;
              const after = totalsFor(q.lines, q.discount).total;
              if (before !== after) next = { ...next, version: prev.version + 1, versions: [...prev.versions, { version: prev.version + 1, at: nowIso(), total: after }] };
            }
            return { quotes: s.quotes.map((x) => (x.id === q.id ? next : x)) };
          }),

        sendQuote: (id) => {
          const q0 = get().quotes.find((x) => x.id === id);
          if (!q0) return undefined;
          const total = totalsFor(q0.lines, q0.discount).total;
          set((s) => ({
            quotes: s.quotes.map((x) => (x.id === id ? { ...x, status: x.status === 'accepted' ? 'accepted' : 'sent', sentAt: nowIso(), updatedAt: nowIso(), versions: x.versions.length ? x.versions : [{ version: 1, at: nowIso(), total }] } : x)),
          }));
          const q = get().quotes.find((x) => x.id === id)!;
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, status: l.status === 'won' ? 'won' : 'quoted', activity: [...l.activity, act(`Quotation ${q.number} sent on WhatsApp`, get().settings.ownerName)] }));
          addNotices([{ channel: 'whatsapp', audience: 'customer', to: q.customer.phone, title: `Quotation ${q.number} to ${q.customer.name}`, body: msg.quoteCustomerText(q, get().settings) }]);
          return q;
        },

        setQuoteStatus: (id, status) => {
          set((s) => ({ quotes: s.quotes.map((x) => (x.id === id ? { ...x, status, acceptedAt: status === 'accepted' ? x.acceptedAt ?? nowIso() : x.acceptedAt, updatedAt: nowIso() } : x)) }));
          const q = get().quotes.find((x) => x.id === id);
          if (q?.leadId && (status === 'accepted' || status === 'declined')) {
            patchLead(q.leadId, (l) => ({ ...l, status: status === 'accepted' ? 'won' : 'lost', activity: [...l.activity, act(`Quotation ${q.number} marked ${status}`, get().settings.ownerName)] }));
          }
        },

        deleteQuote: (id) => set((s) => ({ quotes: s.quotes.filter((q) => q.id !== id), leads: s.leads.map((l) => (l.quoteId === id ? { ...l, quoteId: undefined } : l)) })),

        // ---------------------------------------------------------------- jobs
        createJob: (quoteId, date, slot, technician) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q) return undefined;
          const n = nextNumber('job');
          const t = totalsFor(q.lines, q.discount);
          const job: Job = {
            id: uid('jb_'), number: `JB-${pad(n)}`, quoteId, leadId: q.leadId, service: q.service, title: q.title, customer: { ...q.customer }, date, slot, technician,
            status: 'scheduled', checklist: checklistFor(q.service), devices: devicesFromLines(q.lines), value: t.total, materialsCost: t.cost, notes: '',
          };
          set((s) => ({ jobs: [job, ...s.jobs] }));
          if (q.leadId) patchLead(q.leadId, (l) => ({ ...l, activity: [...l.activity, act(`Job ${job.number} scheduled for ${date} with ${technician}`, get().settings.ownerName)] }));
          return job;
        },

        updateJob: (id, patch) => set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),

        toggleChecklist: (jobId, itemId) =>
          set((s) => ({ jobs: s.jobs.map((j) => (j.id === jobId ? { ...j, status: j.status === 'scheduled' ? 'in-progress' : j.status, checklist: j.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)) } : j)) })),

        completeJob: (id) => {
          set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, status: 'completed', completedAt: nowIso(), checklist: j.checklist.map((c) => ({ ...c, done: true })) } : j)) }));
          const job = get().jobs.find((j) => j.id === id);
          if (!job) return;
          const s = get().settings;
          const lead = job.leadId ? get().leads.find((l) => l.id === job.leadId) : undefined;
          if (lead) patchLead(lead.id, (l) => ({ ...l, status: 'won', activity: [...l.activity, act(`Job ${job.number} completed and handed over`, job.technician)] }));
          addNotices([{ channel: 'whatsapp', audience: 'customer', to: job.customer.phone, title: `Handover and review request to ${job.customer.name}`, body: msg.jobDoneCustomerText(job, s, lead?.token) }]);
        },

        // ---------------------------------------------------------------- AMC
        createAmc: (c) => {
          const n = nextNumber('amc');
          const contract: AmcContract = { ...c, id: uid('am_'), number: `AMC-${pad(n)}` };
          set((s) => ({ amc: [contract, ...s.amc] }));
          return contract;
        },
        updateAmc: (id, patch) => set((s) => ({ amc: s.amc.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
        logAmcVisit: (id) =>
          set((s) => ({
            amc: s.amc.map((a) => (a.id === id ? { ...a, visitsDone: a.visitsDone + 1, nextVisit: dayKey(addMonths(a.nextVisit < dayKey() ? new Date() : a.nextVisit, Math.max(1, Math.round(12 / a.visitsPerYear)))) } : a)),
          })),
        renewAmc: (id) => {
          set((s) => ({
            amc: s.amc.map((a) => {
              if (a.id !== id) return a;
              const start = a.end < dayKey() ? dayKey() : a.end;
              return { ...a, start, end: dayKey(addMonths(start, 12)), visitsDone: 0, nextVisit: dayKey(addMonths(start, Math.max(1, Math.round(12 / a.visitsPerYear)))) };
            }),
          }));
          const a = get().amc.find((x) => x.id === id);
          if (a) addNotices([{ channel: 'whatsapp', audience: 'customer', to: a.customer.phone, title: `AMC renewed for ${a.customer.name}`, body: `Hi ${a.customer.name.split(' ')[0]}, your ${a.plan} AMC is renewed until ${a.end}. Thank you!\n– ${get().settings.businessName}` }]);
        },
        remindAmc: (id) => {
          const a = get().amc.find((x) => x.id === id);
          if (a) addNotices([{ channel: 'whatsapp', audience: 'customer', to: a.customer.phone, title: `AMC reminder to ${a.customer.name}`, body: msg.amcReminderText(a, get().settings) }]);
        },

        // ---------------------------------------------------------------- service requests
        updateTicket: (id, patch) => set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
        addTicketUpdate: (id, text, status) => {
          set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...t, status: status ?? t.status, updates: [...t.updates, act(text, get().settings.ownerName)] } : t)) }));
          const t = get().tickets.find((x) => x.id === id);
          if (t) addNotices([{ channel: 'whatsapp', audience: 'customer', to: t.customer.phone, title: `Update on ${t.number} to ${t.customer.name}`, body: msg.ticketUpdateText(t, text, get().settings) }]);
        },

        // ---------------------------------------------------------------- invoices
        createInvoice: (quoteId) => {
          const q = get().quotes.find((x) => x.id === quoteId);
          if (!q) return undefined;
          const existing = get().invoices.find((i) => i.quoteId === quoteId);
          if (existing) return existing;
          const n = nextNumber('invoice');
          const inv: Invoice = {
            id: uid('iv_'), number: `INV-${year()}-${pad(n)}`, quoteId, jobId: get().jobs.find((j) => j.quoteId === quoteId)?.id, customer: { ...q.customer },
            lines: q.lines.map((l) => ({ ...l })), discount: q.discount, date: dayKey(), dueDate: dayKey(addDays(new Date(), 7)), payments: [],
          };
          set((s) => ({ invoices: [inv, ...s.invoices] }));
          return inv;
        },
        addPayment: (invoiceId, p) => set((s) => ({ invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, payments: [...i.payments, { ...p, id: uid('py_') }] } : i)) })),
        remindPayment: (invoiceId) => {
          const inv = get().invoices.find((i) => i.id === invoiceId);
          if (inv) addNotices([{ channel: 'whatsapp', audience: 'customer', to: inv.customer.phone, title: `Payment reminder to ${inv.customer.name}`, body: msg.paymentReminderText(inv, get().settings) }]);
        },

        // ---------------------------------------------------------------- catalogue and settings
        upsertPriceItem: (item) => set((s) => ({ priceItems: s.priceItems.some((i) => i.id === item.id) ? s.priceItems.map((i) => (i.id === item.id ? item : i)) : [...s.priceItems, item] })),
        deletePriceItem: (id) => set((s) => ({ priceItems: s.priceItems.filter((i) => i.id !== id) })),
        importPriceItems: (items) => {
          let changed = 0;
          set((s) => {
            const list = [...s.priceItems];
            for (const it of items) {
              const idx = list.findIndex((x) => (it.id && x.id === it.id) || (x.key === it.key && x.tier === it.tier));
              if (idx >= 0) list[idx] = { ...list[idx], ...it, id: list[idx].id };
              else list.push({ ...it, id: it.id || uid('itm_') });
              changed++;
            }
            return { priceItems: list };
          });
          return changed;
        },
        bulkAdjustRates: (category, percent) => {
          let n = 0;
          set((s) => ({
            priceItems: s.priceItems.map((i) => {
              if (category !== 'all' && i.category !== category) return i;
              n++;
              return { ...i, rate: Math.round(i.rate * (1 + percent / 100)) };
            }),
          }));
          return n;
        },
        adjustStock: (id, delta) => set((s) => ({ priceItems: s.priceItems.map((i) => (i.id === id ? { ...i, stock: Math.max(0, i.stock + delta) } : i)) })),
        updateEstimator: (patch) => set((s) => ({ estimator: { ...s.estimator, ...patch } })),
        setAreas: (areas) => set({ areas }),
        updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
        upsertPackage: (p) => set((s) => ({ packages: s.packages.some((x) => x.id === p.id) ? s.packages.map((x) => (x.id === p.id ? p : x)) : [...s.packages, p] })),
        upsertCoupon: (c, originalCode) =>
          set((s) => {
            const key = (originalCode ?? c.code).toUpperCase();
            const exists = s.coupons.some((x) => x.code.toUpperCase() === key);
            return { coupons: exists ? s.coupons.map((x) => (x.code.toUpperCase() === key ? { ...c, code: c.code.toUpperCase() } : x)) : [...s.coupons, { ...c, code: c.code.toUpperCase() }] };
          }),
        deleteCoupon: (code) => set((s) => ({ coupons: s.coupons.filter((c) => c.code !== code) })),
        upsertProject: (p) => set((s) => ({ projects: s.projects.some((x) => x.id === p.id) ? s.projects.map((x) => (x.id === p.id ? p : x)) : [p, ...s.projects] })),
        deleteProject: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
        upsertTestimonial: (t) => set((s) => ({ testimonials: s.testimonials.some((x) => x.id === t.id) ? s.testimonials.map((x) => (x.id === t.id ? t : x)) : [t, ...s.testimonials] })),
        deleteTestimonial: (id) => set((s) => ({ testimonials: s.testimonials.filter((t) => t.id !== id) })),
        upsertFaq: (f) => set((s) => ({ faqs: s.faqs.some((x) => x.id === f.id) ? s.faqs.map((x) => (x.id === f.id ? f : x)) : [...s.faqs, f] })),
        deleteFaq: (id) => set((s) => ({ faqs: s.faqs.filter((f) => f.id !== id) })),
        saveTestReport: (r) => {
          if (r.id) {
            const updated = { ...r, id: r.id, number: r.number ?? '' } as TestReport;
            set((s) => ({ testReports: s.testReports.map((x) => (x.id === r.id ? updated : x)) }));
            return updated;
          }
          const n = nextNumber('report');
          const report: TestReport = { ...r, id: uid('tr_'), number: `TR-${pad(n)}` };
          set((s) => ({ testReports: [report, ...s.testReports] }));
          return report;
        },

        // ---------------------------------------------------------------- alerts
        markNoticesRead: () => set((s) => ({ notices: s.notices.map((n) => ({ ...n, read: true })) })),
        sendDailySummary: () => {
          const s = get();
          addNotices([{ channel: 'whatsapp', audience: 'owner', to: s.settings.ownerWhatsapp, title: 'Daily summary', body: msg.dailySummaryText(summaryNumbers(s), s.settings) }]);
        },
        sendTestAlert: () => {
          const s = get().settings;
          addNotices([
            { channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: 'Test alert', body: `Test alert from your website. If this were live, it would arrive on WhatsApp at +${s.ownerWhatsapp}.` },
            { channel: 'email', audience: 'owner', to: s.alertEmail, title: 'Test alert from your website', body: `If this were live, it would arrive at ${s.alertEmail}.` },
          ]);
        },
        logNotice: (n) => addNotices([n]),
        // Uploaded photos are the owner's own work, so a reset keeps the library.
        resetDemo: () => set({ ...createInitialData(), media: get().media }),

        // ---------------------------------------------------------------- website
        updateSite: (patch) => set((s) => ({ site: { ...s.site, ...patch } })),
        upsertPromotion: (p) => set((s) => ({ promotions: s.promotions.some((x) => x.id === p.id) ? s.promotions.map((x) => (x.id === p.id ? p : x)) : [p, ...s.promotions] })),
        deletePromotion: (id) => set((s) => ({ promotions: s.promotions.filter((p) => p.id !== id) })),
        addMedia: (items) => set((s) => ({ media: [...items, ...s.media] })),
        removeMedia: (id) => {
          const ref = `idb:${id}`;
          const drop = (r?: string) => (r === ref ? undefined : r);
          set((s) => ({
            media: s.media.filter((m) => m.id !== id),
            projects: s.projects.map((p) => ({ ...p, images: p.images.filter((r) => r !== ref) })),
            promotions: s.promotions.map((p) => ({ ...p, image: drop(p.image) })),
            site: {
              ...s.site,
              home: { ...s.site.home, image: drop(s.site.home.image) },
              about: { ...s.site.about, photo: drop(s.site.about.photo), gallery: s.site.about.gallery.filter((r) => r !== ref) },
              services: {
                cctv: { ...s.site.services.cctv, image: drop(s.site.services.cctv.image) },
                electrical: { ...s.site.services.electrical, image: drop(s.site.services.electrical.image) },
                security: { ...s.site.services.security, image: drop(s.site.services.security.image) },
              },
              seo: { ...s.site.seo, image: drop(s.site.seo.image) },
            },
          }));
          void deleteStored(id).catch(() => undefined);
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => {
        // functions are dropped by JSON; keep only data
        const { settings, priceItems, estimator, areas, coupons, packages, projects, testimonials, faqs, leads, quotes, jobs, amc, tickets, invoices, notices, testReports, counters, site, promotions, media } = s;
        return { settings, priceItems, estimator, areas, coupons, packages, projects, testimonials, faqs, leads, quotes, jobs, amc, tickets, invoices, notices, testReports, counters, site, promotions, media };
      },
      // Older preview data predates the current defaults: start fresh, but keep any uploaded photos.
      migrate: (persisted) => {
        const fresh = createInitialData();
        const media = (persisted as Partial<DBData> | undefined)?.media;
        return Array.isArray(media) ? { ...fresh, media } : fresh;
      },
    },
  ),
);

/** Finds everything a customer's private link can show. */
export function findByToken(s: DBData, t: string) {
  const lead = s.leads.find((l) => l.token === t);
  const quote = s.quotes.find((q) => q.token === t) ?? (lead?.quoteId ? s.quotes.find((q) => q.id === lead.quoteId) : undefined);
  const job = s.jobs.find((j) => (lead && j.leadId === lead.id) || (quote && j.quoteId === quote.id));
  const invoice = quote ? s.invoices.find((i) => i.quoteId === quote.id) : undefined;
  const amc = job ? s.amc.find((a) => a.jobId === job.id) : undefined;
  const tickets = s.tickets.filter((tk) => lead && tk.customer.phone === lead.phone);
  return { lead, quote, job, invoice, amc, tickets };
}
