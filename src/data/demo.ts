// Demo records for the admin panel preview: enquiries, quotations, jobs, AMC,
// service requests, invoices and alerts, dated relative to "now" so the
// dashboard always looks current. "Reset demo data" in Settings rebuilds them.
import type {
  Activity, AmcContract, EstimateInput, Invoice, Job, Lead, LeadKind, LeadSource, LeadStatus, Notice, Quote, Referral, ServiceId, Settings, TestReport, Ticket, Tier,
} from '@/types';
import { estimate, type PricingContext } from '@/lib/pricing/engine';
import { defaultInput } from '@/lib/pricing/defaults';
import { changeKit, defaultKit } from '@/lib/pricing/kit';
import { addDays, addMonths, dayKey, iso, pad, token, uid } from '@/lib/utils';
import { linesFromEstimate, optionName, totalsFor, totalsOf } from '@/lib/quote';
import { checklistFor, devicesFromLines } from '@/lib/jobs';
import { referralCode, rewardFor } from '@/lib/referrals';
import * as msg from '@/lib/messages';

export { referralCode };

export interface DemoData {
  leads: Lead[];
  quotes: Quote[];
  jobs: Job[];
  amc: AmcContract[];
  tickets: Ticket[];
  invoices: Invoice[];
  notices: Notice[];
  testReports: TestReport[];
  referrals: Referral[];
  counters: Record<'lead' | 'quote' | 'job' | 'amc' | 'ticket' | 'invoice' | 'report', number>;
}

interface Spec {
  key: string;
  name: string;
  phone: string;
  area: string;
  service: ServiceId;
  created: Date;
  source: LeadSource;
  status: LeadStatus;
  kind?: LeadKind;
  tier?: Tier;
  build?: (i: EstimateInput) => void;
  message?: string;
  company?: string;
  urgent?: boolean;
  email?: string;
  address?: string;
  lostReason?: string;
  visit?: { inDays: number; slot: string; status?: 'booked' | 'done' };
  contactedAfterMin?: number;
  note?: string;
}

export function buildDemo(ctx: PricingContext, s: Settings, nowMs = Date.now()): DemoData {
  const ago = (days: number, hours = 0, minutes = 0) => new Date(nowMs - ((days * 24 + hours) * 60 + minutes) * 60000);
  const at = (d: Date, h: number, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
  const act = (when: Date, text: string, by?: string): Activity => ({ id: uid('ac_'), at: iso(when), text, by });
  const tech1 = s.team[1]?.name ?? 'Technician';
  const tech2 = s.team[2]?.name ?? tech1;

  const specs: Spec[] = [
    { key: 'vikram', name: 'Vikram Shetye', phone: '9876543211', area: 'Bicholim', service: 'electrical', created: ago(0, 0, 38), source: 'website', status: 'new', tier: 'good',
      build: (i) => { i.property = { type: 'flat', size: 'm', floors: 1, area: 'Bicholim' }; i.electrical.job = 'points'; i.electrical.finish = 'surface'; i.electrical.points = { light: 4, fan: 2, socket: 4, power: 2, ac: 1, geyser: 0 }; } },
    { key: 'nilesh', name: 'Nilesh Gaonkar', phone: '9876543212', area: 'Canacona', service: 'electrical', created: ago(0, 0, 52), source: 'website', status: 'new', kind: 'urgent', urgent: true,
      message: 'Power trip or no power: the main switch trips every few minutes since this morning.' },
    { key: 'gauri', name: 'Gauri Sinai', phone: '9876543226', area: 'Taleigao', service: 'cctv', created: ago(0, 1, 12), source: 'website', status: 'new', kind: 'package', tier: 'better',
      build: (i) => { i.kit = { ...changeKit(defaultKit('ip'), { cameras: 6, bullets: 4, cableRun: 25 }), adjust: { 'conn.rj45': 6 }, extras: { 'rack.4u': 1, 'ups.cctv': 1 } }; } },
    { key: 'ramesh', name: 'Ramesh Naik', phone: '9876543210', area: 'Porvorim', service: 'cctv', created: ago(0, 2, 25), source: 'google', status: 'new', tier: 'better', email: 'ramesh.naik@example.com',
      build: (i) => { i.property = { type: 'house', size: 'm', floors: 2, area: 'Porvorim' }; i.cctv = { ...i.cctv, indoor: 1, outdoor: 4, days: 30 }; } },
    { key: 'anita', name: 'Anita Fernandes', phone: '9876543213', area: 'Margao', service: 'electrical', created: ago(1, 3), source: 'instagram', status: 'contacted', tier: 'better', contactedAfterMin: 35,
      build: (i) => { i.property = { type: 'flat', size: 'm', floors: 1, area: 'Margao' }; i.electrical.job = 'rewiring'; }, note: 'Old aluminium wiring. Wants FRLS copper and a new DB. Available after 4 PM.' },
    { key: 'prakash', name: 'Prakash Gawas', phone: '9876543214', area: 'Mapusa', service: 'cctv', created: ago(2, 5), source: 'whatsapp', status: 'visit', tier: 'good', contactedAfterMin: 20, visit: { inDays: 1, slot: '12:00 PM' },
      build: (i) => { i.property = { type: 'shop', size: 'm', floors: 1, area: 'Mapusa' }; i.cctv = { ...i.cctv, indoor: 3, outdoor: 1, days: 30, ups: true }; } },
    { key: 'sameer', name: 'Sameer Kerkar', phone: '9876543215', area: 'Siolim', service: 'electrical', created: ago(3, 1), source: 'google', status: 'contacted', tier: 'good', contactedAfterMin: 90,
      build: (i) => { i.property = { type: 'house', size: 'm', floors: 1, area: 'Siolim' }; i.electrical.job = 'testing'; } },
    { key: 'school', name: 'Deepa Shirodkar', company: 'Little Angels School', phone: '9876543216', area: 'Ponda', service: 'security', created: ago(4, 2), source: 'website', status: 'visit', kind: 'business', tier: 'better', contactedAfterMin: 50,
      visit: { inDays: 3, slot: '10:00 AM' }, message: 'We also need about 12 cameras for the corridors and the gate.',
      build: (i) => { i.property = { type: 'school', size: 'm', floors: 2, area: 'Ponda' }; i.security.systems = ['access']; i.security.access = { doors: 3, mode: 'face', attendance: true }; } },
    { key: 'kavita', name: 'Kavita Pai', phone: '9876543217', area: 'Margao', service: 'cctv', created: ago(5, 4), source: 'phone', status: 'contacted', kind: 'contact', contactedAfterMin: 15,
      message: 'Need an AMC for the 8 existing cameras at our clinic.' },
    { key: 'sneha', name: 'Sneha Kamat', phone: '9876543218', area: 'Panaji', service: 'security', created: ago(6, 2), source: 'website', status: 'quoted', tier: 'better', contactedAfterMin: 45,
      visit: { inDays: -5, slot: '3:00 PM', status: 'done' },
      build: (i) => { i.property = { type: 'house', size: 'm', floors: 1, area: 'Panaji' }; i.security.systems = ['alarm', 'vdp']; } },
    { key: 'hotel', name: 'Clement Pereira', company: 'Hotel Sea Breeze', phone: '9876543219', area: 'Candolim', service: 'cctv', created: ago(8, 1), source: 'google', status: 'quoted', kind: 'business', tier: 'better', contactedAfterMin: 30,
      visit: { inDays: -6, slot: '12:00 PM', status: 'done' }, message: 'Also need an EPABX for 24 rooms.',
      build: (i) => { i.property = { type: 'commercial', size: 'l', floors: 3, area: 'Candolim' }; i.cctv = { ...i.cctv, indoor: 10, outdoor: 8, days: 30, wiring: 'concealed', ups: true }; } },
    { key: 'joel', name: 'Joel D’Souza', phone: '9876543220', area: 'Calangute', service: 'cctv', created: ago(12, 3), source: 'referral', status: 'won', tier: 'best', contactedAfterMin: 25, email: 'joel.dsouza@example.com',
      visit: { inDays: -11, slot: '10:00 AM', status: 'done' }, address: 'House 14, Gaurawaddo', note: 'Lives in Dubai till 20th. Brother will be on site.',
      build: (i) => { i.property = { type: 'house', size: 'xl', floors: 2, area: 'Calangute' }; i.cctv = { ...i.cctv, indoor: 4, outdoor: 8, days: 30, wiring: 'concealed', ups: true }; } },
    { key: 'fatima', name: 'Fatima Shaikh', phone: '9876543221', area: 'Navelim', service: 'cctv', created: ago(15, 2), source: 'facebook', status: 'won', kind: 'package', tier: 'good', contactedAfterMin: 60,
      address: 'Flat 3, Silver Residency', message: 'Package: Home Secure 4',
      build: (i) => { i.property = { type: 'house', size: 's', floors: 1, area: 'Navelim' }; i.cctv = { ...i.cctv, indoor: 1, outdoor: 3, days: 15 }; } },
    { key: 'rahul', name: 'Rahul Parab', phone: '9876543222', area: 'Ponda', service: 'electrical', created: ago(20, 6), source: 'google', status: 'won', tier: 'good', contactedAfterMin: 40,
      build: (i) => { i.property = { type: 'flat', size: 'm', floors: 1, area: 'Ponda' }; i.electrical.job = 'inverter'; i.electrical.appliances = { fan: 3, light: 8, tv: 1, router: 1, fridge: 1, laptop: 1, cctv: 0, pump: 0 }; i.electrical.backupHours = 4; } },
    { key: 'maria', name: 'Maria Rodrigues', phone: '9876543223', area: 'Vasco da Gama', service: 'cctv', created: ago(25, 2), source: 'facebook', status: 'lost', tier: 'good', contactedAfterMin: 120, lostReason: 'Chose a cheaper local quote',
      build: (i) => { i.property = { type: 'flat', size: 'm', floors: 1, area: 'Vasco da Gama' }; i.cctv = { ...i.cctv, indoor: 2, outdoor: 1, days: 15 }; } },
    { key: 'arjun', name: 'Arjun Prabhu', phone: '9876543224', area: 'Old Goa', service: 'electrical', created: ago(33, 3), source: 'website', status: 'won', tier: 'better', contactedAfterMin: 30, address: 'Near the church square',
      build: (i) => { i.property = { type: 'house', size: 'm', floors: 1, area: 'Old Goa' }; i.electrical.job = 'connection'; } },
    { key: 'pooja', name: 'Pooja Desai', phone: '9876543225', area: 'Taleigao', service: 'cctv', created: ago(38, 4), source: 'instagram', status: 'won', tier: 'better', contactedAfterMin: 20, address: 'Villa 7, Green Meadows',
      build: (i) => { i.property = { type: 'house', size: 'l', floors: 2, area: 'Taleigao' }; i.cctv = { ...i.cctv, indoor: 2, outdoor: 6, days: 30, wiring: 'concealed' }; } },
  ];

  // older enquiries, so the 12-week charts have a history
  const olderNames = ['Siddhesh Naik', 'Rhea Coutinho', 'Mahesh Kamat', 'Leena Dias', 'Ganesh Parsekar', 'Shweta Borkar', 'Nikhil Sawant', 'Ashwini Gaude', 'Kevin Fernandes', 'Sunita Velip', 'Omkar Harmalkar', 'Priya Lotlikar', 'Tanvi Shet', 'Rohit Kerkar'];
  const olderAreas = ['Mapusa', 'Margao', 'Panaji', 'Porvorim', 'Ponda', 'Vasco da Gama', 'Calangute', 'Bicholim', 'Taleigao', 'Colva', 'Siolim', 'Curchorem', 'Verna', 'Navelim'];
  const olderServices: ServiceId[] = ['cctv', 'electrical', 'cctv', 'security', 'electrical', 'cctv', 'cctv'];
  const olderSources: LeadSource[] = ['google', 'website', 'instagram', 'referral', 'whatsapp', 'google', 'facebook'];
  const olderStatus: LeadStatus[] = ['won', 'lost', 'won', 'won', 'lost', 'won', 'contacted'];
  const olderTiers: Tier[] = ['good', 'better', 'better', 'best', 'good', 'better', 'good'];
  olderNames.forEach((name, k) => {
    const service = olderServices[k % olderServices.length];
    specs.push({
      key: `old${k}`, name, phone: `98765433${pad(k + 10, 2)}`, area: olderAreas[k], service, created: ago(41 + k * 3, (k * 5) % 9), source: olderSources[k % olderSources.length],
      status: olderStatus[k % olderStatus.length], tier: olderTiers[k % olderTiers.length], contactedAfterMin: 30 + k * 7,
      lostReason: olderStatus[k % olderStatus.length] === 'lost' ? (k % 2 ? 'Postponed the work' : 'Chose another installer') : undefined,
      build: (i) => {
        if (service === 'cctv') { i.property = { type: k % 3 === 0 ? 'shop' : 'house', size: k % 2 ? 'm' : 's', floors: 1, area: olderAreas[k] }; i.cctv = { ...i.cctv, indoor: 1 + (k % 3), outdoor: 2 + (k % 4) }; }
        if (service === 'electrical') { i.property = { type: 'flat', size: k % 2 ? 'm' : 'l', floors: 1, area: olderAreas[k] }; i.electrical.job = k % 2 ? 'wiring' : 'inverter'; }
        if (service === 'security') { i.property = { type: 'house', size: 'm', floors: 1, area: olderAreas[k] }; }
      },
    });
  });

  specs.sort((x, y) => x.created.getTime() - y.created.getTime());

  // ---- leads -------------------------------------------------------------------
  const leads: Lead[] = [];
  const L: Record<string, Lead> = {};
  specs.forEach((sp, idx) => {
    let input: EstimateInput | undefined;
    if (sp.build) {
      input = defaultInput(sp.service);
      input.tier = sp.tier ?? 'better';
      input.property.area = sp.area;
      sp.build(input);
    }
    const created = iso(sp.created);
    const activity: Activity[] = [
      act(sp.created, sp.urgent ? `Urgent request: ${sp.message}` : sp.kind === 'business' ? 'Business enquiry received from the website' : sp.kind === 'contact' ? 'Enquiry received by phone' : sp.kind === 'package' ? 'Package enquiry received' : 'Estimate submitted on the website'),
    ];
    let contactedAt: string | undefined;
    if (sp.contactedAfterMin && sp.status !== 'new') {
      const c = new Date(sp.created.getTime() + sp.contactedAfterMin * 60000);
      contactedAt = iso(c);
      activity.push(act(c, 'Called the customer', s.ownerName));
    }
    let visit: Lead['visit'];
    if (sp.visit) {
      const d = at(addDays(new Date(nowMs), sp.visit.inDays), 10);
      visit = { date: dayKey(d), slot: sp.visit.slot, status: sp.visit.status ?? 'booked' };
      activity.push(act(new Date(sp.created.getTime() + 3 * 3600000), `Site visit booked for ${dayKey(d)} at ${sp.visit.slot}`));
      if (visit.status === 'done') activity.push(act(at(d, 13), 'Site visit done, measurements taken', s.ownerName));
    }
    const lead: Lead = {
      id: uid('ld_'), ref: `SS-${sp.created.getFullYear()}-${pad(idx + 1)}`, token: token(), createdAt: created, updatedAt: created,
      kind: sp.kind ?? 'estimate', service: sp.service, name: sp.name, phone: sp.phone, email: sp.email, area: sp.area, address: sp.address,
      company: sp.company, message: sp.message, source: sp.source, referralCode: referralCode(sp.name, idx + 1),
      input, estimate: input ? estimate(input, ctx) : undefined, status: sp.status, urgent: !!sp.urgent,
      notes: sp.note ? [act(new Date(sp.created.getTime() + 2 * 3600000), sp.note, s.ownerName)] : [],
      activity, visit, contactedAt, lostReason: sp.lostReason,
    };
    leads.push(lead);
    L[sp.key] = lead;
  });
  // ---- referrals: Pooja referred Joel (job not done yet), Shweta referred Leena (credit to use),
  // Tanvi referred Omkar (credit already used)
  const referrals: Referral[] = [];
  const refer = (from: string, to: string, status: Referral['status'], earnedDaysAgo?: number, note?: string) => {
    const r = L[from];
    const f = L[to];
    f.referredBy = r.referralCode;
    f.source = 'referral';
    f.activity.unshift(act(new Date(f.createdAt), `Referred by ${r.name} (code ${r.referralCode})`));
    const earned = earnedDaysAgo !== undefined ? iso(ago(earnedDaysAgo)) : undefined;
    referrals.push({
      id: uid('rf_'), createdAt: f.createdAt, updatedAt: earned ?? f.createdAt, code: r.referralCode,
      referrer: { leadId: r.id, name: r.name, phone: r.phone }, friend: { leadId: f.id, name: f.name, phone: f.phone, area: f.area },
      friendDiscount: s.referral.friendOffer.value, status, earnedAt: earned,
      reward: status === 'pending' ? 0 : rewardFor(s.referral, Math.max(f.estimate?.total ?? 0, s.referral.minJobValue)),
      redeemedAt: status === 'redeemed' ? iso(ago(40)) : undefined, note,
    });
  };
  refer('pooja', 'joel', 'pending');
  refer('old5', 'old3', 'earned', 44);
  refer('old12', 'old10', 'redeemed', 65, 'Taken off her AMC renewal');

  // ---- quotations ------------------------------------------------------------
  const quotes: Quote[] = [];
  const makeQuote = (lead: Lead, status: Quote['status'], when: Date, discount = 0): Quote => {
    const lines = lead.estimate ? linesFromEstimate(lead.estimate) : [];
    const gstIncluded = lead.estimate?.gstIncluded;
    const t = totalsFor(lines, discount, gstIncluded);
    const q: Quote = {
      gstIncluded,
      id: uid('qt_'), number: `QT-${when.getFullYear()}-${pad(quotes.length + 1)}`, token: lead.token, leadId: lead.id, service: lead.service,
      title: lead.estimate?.summary ?? 'Quotation', customer: { name: lead.name, phone: lead.phone, email: lead.email, area: lead.area, address: lead.address },
      lines, discount, createdAt: iso(when), updatedAt: iso(when), sentAt: status === 'draft' ? undefined : iso(when),
      acceptedAt: status === 'accepted' ? iso(new Date(when.getTime() + 26 * 3600000)) : undefined, validDays: s.quoteValidDays, status,
      version: 1, versions: status === 'draft' ? [] : [{ version: 1, at: iso(when), total: t.total }], notes: '',
    };
    quotes.push(q);
    lead.quoteId = q.id;
    if (status !== 'draft') lead.activity.push(act(when, `Quotation ${q.number} sent on WhatsApp`, s.ownerName));
    if (status === 'accepted') lead.activity.push(act(new Date(q.acceptedAt!), `Quotation ${q.number} accepted by the customer`));
    if (status === 'declined') lead.activity.push(act(new Date(when.getTime() + 3 * 86400000), `Marked lost: ${lead.lostReason ?? 'declined'}`, s.ownerName));
    return q;
  };

  const sortedByAge = [...specs];
  for (const sp of sortedByAge) {
    const lead = L[sp.key];
    if (!lead.estimate) continue;
    const created = new Date(lead.createdAt);
    if (sp.key === 'sneha') makeQuote(lead, 'sent', ago(4, 2));
    else if (sp.key === 'hotel') makeQuote(lead, 'draft', ago(5, 1));
    else if (sp.key === 'maria') makeQuote(lead, 'declined', new Date(created.getTime() + 2 * 86400000));
    else if (lead.status === 'won' && sp.key !== 'joel') makeQuote(lead, 'accepted', new Date(created.getTime() + 2 * 86400000));
    else if (lead.status === 'lost') makeQuote(lead, 'declined', new Date(created.getTime() + 2 * 86400000));
    else if (sp.key === 'joel') {
      const q = makeQuote(lead, 'accepted', ago(10, 4), 2000);
      const v1 = totalsFor(q.lines, 0, q.gstIncluded).total;
      const v2 = totalsFor(q.lines, 2000, q.gstIncluded).total;
      q.version = 2;
      q.versions = [{ version: 1, at: iso(ago(10, 20)), total: v1 }, { version: 2, at: iso(ago(10, 4)), total: v2 }];
    }
  }
  const qOf = (k: string) => quotes.find((q) => q.leadId === L[k].id)!;

  // ---- jobs ------------------------------------------------------------------
  const jobs: Job[] = [];
  const makeJob = (k: string, date: Date, slot: string, technician: string, status: Job['status']) => {
    const lead = L[k];
    const q = qOf(k);
    const t = totalsOf(q);
    const job: Job = {
      id: uid('jb_'), number: `JB-${pad(jobs.length + 1)}`, quoteId: q.id, leadId: lead.id, service: lead.service, title: q.title,
      customer: { ...q.customer }, date: dayKey(date), slot, technician, status,
      checklist: checklistFor(lead.service, status === 'completed'),
      devices: devicesFromLines(q.lines, status === 'completed' ? (i, key) => `${key.split('.')[0].toUpperCase()}-${(240117 + i * 97 + jobs.length * 1031).toString(36).toUpperCase()}` : undefined),
      value: t.total, materialsCost: t.cost, notes: '', completedAt: status === 'completed' ? iso(at(date, 17, 30)) : undefined,
    };
    jobs.push(job);
    lead.activity.push(act(at(date, 9), `Job ${job.number} scheduled with ${technician}`, s.ownerName));
    if (status === 'completed') lead.activity.push(act(at(date, 17, 30), `Job ${job.number} completed and handed over`, technician));
    return job;
  };
  const jobJoel = makeJob('joel', addDays(new Date(nowMs), 2), '10:00 AM', tech1, 'scheduled');
  const jobFatima = makeJob('fatima', ago(11), '12:00 PM', tech2, 'completed');
  const jobRahul = makeJob('rahul', ago(9), '3:00 PM', tech1, 'completed');
  const jobArjun = makeJob('arjun', ago(28), '10:00 AM', tech1, 'completed');
  const jobPooja = makeJob('pooja', ago(30), '10:00 AM', tech2, 'completed');
  void jobRahul;

  // ---- AMC -------------------------------------------------------------------
  const amc: AmcContract[] = [];
  const addAmc = (c: Omit<AmcContract, 'id' | 'number'>) => amc.push({ ...c, id: uid('am_'), number: `AMC-${pad(amc.length + 1)}` });
  addAmc({ customer: { ...jobPooja.customer }, service: 'cctv', plan: 'CCTV Care Plus', start: dayKey(ago(30)), end: dayKey(addMonths(ago(30), 12)), visitsPerYear: 4, visitsDone: 0, nextVisit: dayKey(addMonths(ago(30), 3)), amount: 4800, jobId: jobPooja.id });
  addAmc({ customer: { name: 'Anil Kudalkar', phone: '9876543230', area: 'Porvorim', address: 'Green Valley Apartments' }, service: 'cctv', plan: 'CCTV Care', start: dayKey(ago(345)), end: dayKey(addDays(ago(345), 365)), visitsPerYear: 2, visitsDone: 2, nextVisit: dayKey(addDays(ago(345), 365)), amount: 6000 });
  addAmc({ customer: { ...jobArjun.customer }, service: 'electrical', plan: 'Electrical Care', start: dayKey(ago(28)), end: dayKey(addMonths(ago(28), 12)), visitsPerYear: 2, visitsDone: 0, nextVisit: dayKey(addMonths(ago(28), 6)), amount: 3000, jobId: jobArjun.id });

  // ---- service requests -------------------------------------------------------
  const tickets: Ticket[] = [
    {
      id: uid('tk_'), number: 'SR-0001', token: token(), createdAt: iso(ago(10, 3)), customer: { ...jobArjun.customer }, service: 'electrical', category: 'MCB or RCCB tripping',
      description: 'The RCCB trips whenever the geyser is switched on.', status: 'resolved', technician: tech1, reference: L.arjun.ref,
      updates: [act(ago(10, 2), `Assigned to ${tech1}`, s.ownerName), act(ago(9, 20), 'Visited and found moisture in the geyser point. Point replaced and RCCB tested.', tech1)],
    },
    {
      id: uid('tk_'), number: 'SR-0002', token: token(), createdAt: iso(ago(2, 4)), customer: { ...jobPooja.customer }, service: 'cctv', category: 'Camera offline',
      description: 'The camera at the back gate shows “No signal” since last night.', status: 'assigned', technician: tech2, reference: L.pooja.ref,
      updates: [act(ago(2, 3), `Assigned to ${tech2}. Visit planned for tomorrow morning.`, s.ownerName)],
    },
    {
      id: uid('tk_'), number: 'SR-0003', token: token(), createdAt: iso(ago(0, 5)), customer: { name: 'Anil Kudalkar', phone: '9876543230', area: 'Porvorim', address: 'Green Valley Apartments' }, service: 'cctv',
      category: 'No recording', description: 'The recorder shows a disk error and nothing has recorded since Sunday.', status: 'open', updates: [],
    },
  ];

  // ---- invoices ---------------------------------------------------------------
  const invoices: Invoice[] = [];
  const addInvoice = (k: string, date: Date, dueDate: Date, payments: { at: Date; frac: number; mode: Invoice['payments'][number]['mode'] }[], jobId?: string) => {
    const q = qOf(k);
    const total = totalsOf(q).total;
    let left = total;
    const pays = payments.map((p, i) => {
      const amount = i === payments.length - 1 && p.frac === 1 ? left : Math.round(total * p.frac);
      left -= amount;
      return { id: uid('py_'), at: iso(p.at), amount, mode: p.mode };
    });
    invoices.push({ id: uid('iv_'), number: `INV-${date.getFullYear()}-${pad(invoices.length + 1)}`, quoteId: q.id, jobId, gstIncluded: q.gstIncluded, customer: { ...q.customer }, lines: q.lines.map((l) => ({ ...l })), discount: q.discount, date: dayKey(date), dueDate: dayKey(dueDate), payments: pays });
  };
  addInvoice('pooja', ago(30), ago(23), [{ at: ago(35), frac: 0.5, mode: 'UPI' }, { at: ago(30), frac: 1, mode: 'Cash' }], jobPooja.id);
  addInvoice('arjun', ago(28), ago(21), [{ at: ago(28), frac: 1, mode: 'Bank transfer' }], jobArjun.id);
  addInvoice('rahul', ago(9), ago(2), [{ at: ago(9), frac: 1, mode: 'UPI' }]);
  addInvoice('fatima', ago(11), ago(4), [{ at: ago(13), frac: 0.5, mode: 'UPI' }], jobFatima.id);
  addInvoice('joel', ago(9), addDays(new Date(nowMs), 2), [{ at: ago(9), frac: 0.5, mode: 'Bank transfer' }], jobJoel.id);

  // ---- electrical test report -------------------------------------------------
  const testReports: TestReport[] = [
    {
      id: uid('tr_'), number: 'TR-0001', date: dayKey(ago(28)), customer: { ...jobArjun.customer }, property: 'Independent house, single floor', supply: 'single',
      earthResistance: 1.8, insulation: [{ circuit: 'Lighting', value: 12 }, { circuit: 'Power sockets', value: 8.5 }, { circuit: 'Geyser', value: 15 }, { circuit: 'Air conditioner', value: 18 }],
      rccbTripCurrent: 28, rccbTripTime: 22, polarityOk: true, observations: 'New installation. All circuits labelled. Earth pit with inspection cover.',
      recommendations: 'Test the RCCB once a month with its test button. Re-test the earth resistance before the monsoon.', technician: tech1, result: 'pass',
    },
  ];

  // ---- alerts -------------------------------------------------------------------
  const notices: Notice[] = [];
  const tierName = (l: Lead) => (l.estimate ? optionName(l.estimate, ctx.config.tiers) : undefined);
  const push = (n: Omit<Notice, 'id' | 'status'>) => notices.push({ ...n, id: uid('nt_'), status: 'sent' });
  for (const k of ['ramesh', 'nilesh', 'vikram']) {
    const lead = L[k];
    const when = lead.createdAt;
    const email = msg.ownerEnquiryEmail(lead, s, tierName(lead));
    push({ at: when, channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: lead.urgent ? `URGENT ${lead.ref}` : `New enquiry ${lead.ref}`, body: msg.ownerEnquiryText(lead, s, tierName(lead)), read: false });
    push({ at: when, channel: 'email', audience: 'owner', to: s.alertEmail, title: email.subject, body: email.body, read: false });
    push({ at: when, channel: 'push', audience: 'owner', to: 'Admin app', title: lead.urgent ? `Urgent: ${lead.name}, ${lead.area}` : `New enquiry from ${lead.name}`, body: lead.estimate ? `${lead.estimate.summary} · ${lead.area}` : lead.message ?? lead.area, read: k !== 'vikram' });
    push({ at: when, channel: 'whatsapp', audience: 'customer', to: lead.phone, title: `Confirmation to ${lead.name}`, body: msg.customerEnquiryText(lead, s), read: true });
  }
  const pv = L.prakash;
  push({ at: iso(new Date(new Date(pv.createdAt).getTime() + 3 * 3600000)), channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: `Site visit booked ${pv.ref}`, body: msg.visitOwnerText(pv, pv.visit!, s), read: true });
  push({ at: iso(new Date(new Date(pv.createdAt).getTime() + 3 * 3600000)), channel: 'whatsapp', audience: 'customer', to: pv.phone, title: `Visit confirmation to ${pv.name}`, body: msg.visitCustomerText(pv, pv.visit!, s), read: true });
  const qs = qOf('sneha');
  push({ at: qs.sentAt!, channel: 'whatsapp', audience: 'customer', to: qs.customer.phone, title: `Quotation ${qs.number} to ${qs.customer.name}`, body: msg.quoteCustomerText(qs, s), read: true });
  const tk = tickets[2];
  push({ at: tk.createdAt, channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: `Service request ${tk.number}`, body: msg.ticketOwnerText(tk), read: false });
  push({ at: tk.createdAt, channel: 'whatsapp', audience: 'customer', to: tk.customer.phone, title: `Request confirmation to ${tk.customer.name}`, body: msg.ticketCustomerText(tk, s), read: true });
  const nine = new Date(nowMs);
  nine.setHours(9, 0, 0, 0);
  if (nine.getTime() > nowMs) nine.setDate(nine.getDate() - 1);
  push({
    at: iso(nine), channel: 'whatsapp', audience: 'owner', to: s.ownerWhatsapp, title: 'Daily summary', read: true,
    body: msg.dailySummaryText({ newEnquiries: 2, urgent: 0, visitsToday: [], jobsToday: [], followUps: 3, amcDue: 1, openTickets: 2, dueAmount: 0 }, s, nine),
  });
  notices.sort((a, b) => b.at.localeCompare(a.at));

  return {
    leads: leads.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    quotes: quotes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    jobs,
    amc,
    tickets,
    invoices,
    notices,
    testReports,
    referrals,
    counters: { lead: leads.length, quote: quotes.length, job: jobs.length, amc: amc.length, ticket: tickets.length, invoice: invoices.length, report: testReports.length },
  };
}
