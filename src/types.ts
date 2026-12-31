// Domain types shared by the website, the estimator and the admin panel.
// When the backend arrives, these become the API contract.

export type ServiceId = 'cctv' | 'electrical' | 'security';
export type Tier = 'good' | 'better' | 'best';
export type PropertyType = 'flat' | 'house' | 'shop' | 'office' | 'school' | 'commercial';
export type SizeId = 's' | 'm' | 'l' | 'xl';

export interface PropertyInput {
  type: PropertyType;
  size: SizeId;
  floors: number;
  area: string;
}

export interface CctvInput {
  indoor: number;
  outdoor: number;
  days: number;
  wiring: 'casing' | 'concealed' | 'existing';
  night: 'ir' | 'colour';
  audio: boolean;
  mobile: boolean;
  ups: boolean;
  monitor: boolean;
  /** Average cable per camera in metres. 0 or missing: worked out from the property size. */
  cableRun?: number;
  /** Cameras mounted above about 12 ft, which need a ladder or scaffold. */
  height?: boolean;
  /** New power points for the recorder or cameras. */
  powerPoints?: number;
  /** Lockable wall rack for the recorder. */
  rack?: boolean;
}

export type ElectricalJob = 'wiring' | 'rewiring' | 'points' | 'inverter' | 'load' | 'connection' | 'testing';
export type PointType = 'light' | 'fan' | 'socket' | 'power' | 'ac' | 'geyser';
export type ApplianceId = 'fan' | 'light' | 'tv' | 'router' | 'fridge' | 'laptop' | 'cctv' | 'pump';

export interface ElectricalInput {
  job: ElectricalJob;
  points: Record<PointType, number>;
  finish: 'concealed' | 'surface';
  appliances: Record<ApplianceId, number>;
  backupHours: number;
  phase: 'single' | 'three';
}

export type SecuritySystem = 'alarm' | 'vdp' | 'access' | 'boom' | 'flap' | 'epabx';

export interface SecurityInput {
  systems: SecuritySystem[];
  alarm: { doors: number; motion: number; sirens: number; remotes: number };
  vdp: { doors: number; monitors: number };
  access: { doors: number; mode: 'card' | 'finger' | 'face'; attendance: boolean };
  boom: { lanes: number; rfid: boolean; tags: number };
  flap: { lanes: number };
  epabx: { lines: number; extensions: number };
}

export type CctvSystem = 'analog' | 'ip';

/** What a customer chose in the CCTV package builder (/cctv-builder). See lib/pricing/kit.ts. */
export interface CctvKitInput {
  system: CctvSystem;
  cameras: number;
  /** Recorder channels: 4, 8, 16 or 32. */
  channels: number;
  /** Megapixels. */
  resolution: number;
  look: 'bullet' | 'dome' | 'both';
  /** With 'both': how many are bullets. The rest are domes. */
  bullets: number;
  /** Average cable from a camera to the recorder, in metres. */
  cableRun: number;
  /** Hard disk in TB; 0 for none. */
  hdd: number;
  /** The customer's change to an automatic quantity, by price-list key, e.g. { jbox: 2 } for two more. */
  adjust: Record<string, number>;
  /** Extras switched on, with their quantity, by price-list key. */
  extras: Record<string, number>;
}

export interface EstimateInput {
  service: ServiceId;
  tier: Tier;
  /** Set when the customer built the CCTV system part by part; it replaces the answers in `cctv`. */
  kit?: CctvKitInput;
  property: PropertyInput;
  cctv: CctvInput;
  electrical: ElectricalInput;
  security: SecurityInput;
  coupon?: string;
}

export type LineCategory = 'equipment' | 'cabling' | 'accessories' | 'labour' | 'travel';

export interface EstimateLine {
  key: string;
  name: string;
  detail?: string;
  hsn: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  gst: number;
  cost: number;
  category: LineCategory;
}

export interface EstimateResult {
  service: ServiceId;
  tier: Tier;
  lines: EstimateLine[];
  subtotal: number;
  discount: number;
  discountLabel?: string;
  taxable: number;
  gst: number;
  total: number;
  low: number;
  high: number;
  summary: string;
  highlights: string[];
  notes: string[];
  /** The rates already include GST, so `gst` is part of the total and not added to it. */
  gstIncluded?: boolean;
  /** Built part by part in the package builder, so it has no Good/Better/Best option. */
  custom?: boolean;
}

// ---- catalogue and settings ------------------------------------------------

export type PriceCategory = 'CCTV' | 'Cabling' | 'Accessories' | 'Electrical' | 'Inverter' | 'Security' | 'Labour';

export interface PriceItem {
  id: string;
  key: string;
  tier: Tier | 'all';
  category: PriceCategory;
  name: string;
  brand: string;
  unit: string;
  rate: number;
  cost: number;
  gst: number;
  hsn: string;
  active: boolean;
  stock: number;
  minStock: number;
  /** A placeholder rate the owner has not confirmed yet. Cleared when the rate is changed. */
  check?: boolean;
}

export interface Zone {
  id: string;
  name: string;
  charge: number;
}

export interface Area {
  name: string;
  taluka: string;
  district: 'North Goa' | 'South Goa';
  zone: string;
}

export interface TierInfo {
  name: string;
  tagline: string;
  features: Record<ServiceId, string[]>;
}

export interface EstimatorConfig {
  rangePercent: number;
  cableSlackPercent: number;
  cableRun: Record<SizeId, number>;
  perFloorRun: number;
  bitrate: Record<Tier, number>;
  zones: Zone[];
  siteVisitFee: number;
  tiers: Record<Tier, TierInfo>;
  /** Price-list rates include GST, the way the owner writes his quotations. */
  pricesIncludeGst?: boolean;
  /** How many of each accessory a camera needs in the package builder. */
  kit?: { bncPerCamera: number; dcPerCamera: number; rj45PerCamera: number; boxesPerCamera: number; spikeGuards: number };
}

export interface Coupon {
  code: string;
  label: string;
  type: 'percent' | 'flat';
  value: number;
  maxDiscount: number;
  active: boolean;
}

export interface Package {
  id: string;
  name: string;
  service: ServiceId;
  tagline: string;
  badge?: string;
  input: EstimateInput;
  active: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  phone: string;
  /** For job cards while WhatsApp is not connected. */
  email?: string;
  role: string;
}

export interface Settings {
  businessName: string;
  ownerName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagram: string;
  address: string;
  hours: string;
  gstin: string;
  upiId: string;
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  quoteValidDays: number;
  advancePercent: number;
  quoteTerms: string[];
  ownerWhatsapp: string;
  alertEmail: string;
  dailySummaryTime: string;
  googleReviewUrl: string;
  referral: ReferralProgram;
  team: TeamMember[];
  slots: string[];
  closedDays: number[];
  siteUrl: string;
}

// ---- sales -------------------------------------------------------------------

export type LeadStatus = 'new' | 'contacted' | 'visit' | 'quoted' | 'won' | 'lost';
export type LeadKind = 'estimate' | 'urgent' | 'contact' | 'business' | 'package';
export type LeadSource = 'website' | 'google' | 'instagram' | 'facebook' | 'whatsapp' | 'referral' | 'phone' | 'walk-in';

export interface Activity {
  id: string;
  at: string;
  text: string;
  by?: string;
}

export interface Visit {
  date: string;
  slot: string;
  status: 'booked' | 'done' | 'cancelled';
}

export interface Customer {
  name: string;
  phone: string;
  email?: string;
  area: string;
  address?: string;
}

export interface Lead {
  id: string;
  ref: string;
  token: string;
  createdAt: string;
  updatedAt: string;
  kind: LeadKind;
  service: ServiceId;
  name: string;
  phone: string;
  email?: string;
  area: string;
  address?: string;
  company?: string;
  message?: string;
  attachments?: string[];
  source: LeadSource;
  referredBy?: string;
  referralCode: string;
  input?: EstimateInput;
  estimate?: EstimateResult;
  status: LeadStatus;
  urgent: boolean;
  notes: Activity[];
  activity: Activity[];
  visit?: Visit;
  quoteId?: string;
  contactedAt?: string;
  lostReason?: string;
}

export interface QuoteLine {
  id: string;
  key?: string;
  name: string;
  detail?: string;
  hsn: string;
  qty: number;
  unit: string;
  rate: number;
  gst: number;
  cost: number;
  /** Where the line sits in the breakdown: equipment, wiring, labour or travel. */
  category?: LineCategory;
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined';

export interface Quote {
  /** The rates include GST (copied from the estimator settings when it was made). */
  gstIncluded?: boolean;
  id: string;
  number: string;
  token: string;
  leadId?: string;
  service: ServiceId;
  title: string;
  customer: Customer;
  lines: QuoteLine[];
  discount: number;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  acceptedAt?: string;
  paymentClaimedAt?: string;
  validDays: number;
  status: QuoteStatus;
  version: number;
  versions: { version: number; at: string; total: number }[];
  notes: string;
  /** Referral credit taken off this quotation; included in `discount`. */
  referralCredit?: { amount: number; ids: string[] };
}

// ---- referrals ---------------------------------------------------------------

export type ReferralStatus = 'pending' | 'earned' | 'redeemed' | 'cancelled';

/** One friend referred by a customer. The customer earns credit once the friend's work is done. */
export interface Referral {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** The code the friend used; it belongs to the referrer. */
  code: string;
  referrer: { leadId?: string; name: string; phone: string };
  friend: { leadId: string; name: string; phone: string; area: string };
  /** What the friend saved on their first estimate. */
  friendDiscount: number;
  status: ReferralStatus;
  /** Credit in rupees, fixed when it is earned. */
  reward: number;
  earnedAt?: string;
  redeemedAt?: string;
  /** The quotation number the credit was used on. */
  redeemedOn?: string;
  note?: string;
}

export interface ReferralProgram {
  enabled: boolean;
  /** The friend's welcome offer on their first job. */
  friendOffer: { type: 'percent' | 'flat'; value: number; max: number };
  /** Credit the customer earns for each friend. */
  reward: { type: 'percent' | 'flat'; value: number; max: number };
  /** The customer earns when the friend accepts the quotation, or when the friend's job is completed. */
  earnOn: 'accepted' | 'completed';
  /** The friend's job must be worth at least this much. */
  minJobValue: number;
  /** Unused credit lapses after this many days. 0: never. */
  expiryDays: number;
  /** Extra perks for customers who refer many friends. */
  milestones: { count: number; perk: string }[];
  terms: string[];
}

// ---- operations --------------------------------------------------------------

export type JobStatus = 'scheduled' | 'in-progress' | 'completed' | 'cancelled';

export interface JobDevice {
  id: string;
  name: string;
  serial: string;
  warrantyMonths: number;
}

export interface Job {
  id: string;
  number: string;
  quoteId?: string;
  leadId?: string;
  service: ServiceId;
  title: string;
  customer: Customer;
  date: string;
  slot: string;
  technician: string;
  status: JobStatus;
  checklist: { id: string; label: string; done: boolean }[];
  devices: JobDevice[];
  value: number;
  materialsCost: number;
  notes: string;
  completedAt?: string;
}

export interface AmcContract {
  id: string;
  number: string;
  customer: Customer;
  service: ServiceId;
  plan: string;
  start: string;
  end: string;
  visitsPerYear: number;
  visitsDone: number;
  nextVisit: string;
  amount: number;
  jobId?: string;
}

export type TicketStatus = 'open' | 'assigned' | 'resolved';

export interface Ticket {
  id: string;
  number: string;
  token: string;
  createdAt: string;
  customer: Customer;
  service: ServiceId;
  category: string;
  description: string;
  photo?: string;
  reference?: string;
  status: TicketStatus;
  technician?: string;
  updates: Activity[];
}

export interface Payment {
  id: string;
  at: string;
  amount: number;
  mode: 'UPI' | 'Cash' | 'Bank transfer' | 'Card';
  note?: string;
}

export interface Invoice {
  /** The rates include GST (copied from the estimator settings when it was made). */
  gstIncluded?: boolean;
  id: string;
  number: string;
  quoteId?: string;
  jobId?: string;
  customer: Customer;
  lines: QuoteLine[];
  discount: number;
  date: string;
  dueDate: string;
  payments: Payment[];
  /** The customer pressed "I have paid" on their page. Cleared when a payment is recorded. */
  paymentClaimedAt?: string;
  /** The last payment reminder. From then on the customer's page asks for the balance. */
  remindedAt?: string;
}

export interface TestReport {
  id: string;
  number: string;
  date: string;
  customer: Customer;
  property: string;
  supply: 'single' | 'three';
  earthResistance: number;
  insulation: { circuit: string; value: number }[];
  rccbTripCurrent: number;
  rccbTripTime: number;
  polarityOk: boolean;
  observations: string;
  recommendations: string;
  technician: string;
  result: 'pass' | 'attention' | 'fail';
}

// ---- alerts and content ------------------------------------------------------

export type Channel = 'whatsapp' | 'email' | 'push';

export interface Notice {
  id: string;
  at: string;
  channel: Channel;
  audience: 'owner' | 'customer' | 'technician';
  to: string;
  title: string;
  body: string;
  link?: string;
  /**
   * sending: on its way. sent, delivered, read: how far it got. failed: it did not go out (see error).
   * off: that channel is not connected. manual: the owner sent it from his own WhatsApp.
   */
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'off' | 'manual';
  /** Why it did not go out, in plain words. */
  error?: string;
  /** The approved WhatsApp template, and what fills its blanks. */
  template?: { name: string; params: string[] };
  /** WhatsApp's id for the message: delivery reports refer to it. */
  messageId?: string;
  /** On WhatsApp messages: the email that goes out if WhatsApp does not take it. */
  email?: { to: string; subject: string };
  /** Where a reply to the email goes, when it is not the business address. */
  replyTo?: string;
  read: boolean;
}

export interface Project {
  id: string;
  title: string;
  area: string;
  type: PropertyType;
  service: ServiceId;
  summary: string;
  highlights: string[];
  date: string;
  /** Photos of the job, first one is the cover. */
  images: MediaRef[];
  /** Shown on the home page. */
  featured?: boolean;
  sample: boolean;
  published: boolean;
}

export interface Testimonial {
  id: string;
  name: string;
  area: string;
  service: ServiceId;
  rating: number;
  text: string;
  sample: boolean;
  published: boolean;
}

export interface Faq {
  id: string;
  category: 'General' | 'CCTV' | 'Electrical' | 'Security' | 'Payments';
  q: string;
  a: string;
}

// ---- website content, photos and promotions ---------------------------------

/** An image: 'idb:<id>' for a photo uploaded in admin (kept in this browser until the
 *  backend stores it), or an ordinary URL. */
export type MediaRef = string;

export interface MediaItem {
  /** Also the storage key; referenced as "idb:" + id. */
  id: string;
  name: string;
  width: number;
  height: number;
  /** Bytes, after resizing. */
  size: number;
  type: string;
  createdAt: string;
  /** Where the photo is served from once it is uploaded to the server (Cloudinary). */
  url?: string;
}

export type AccentId = 'filament' | 'ocean' | 'emerald' | 'crimson' | 'gold' | 'violet';

export type HomeSectionId = 'estimate' | 'builder' | 'services' | 'story' | 'work' | 'process' | 'packages' | 'founder' | 'reviews' | 'faq' | 'cta';

export interface SiteContent {
  theme: { accent: AccentId };
  home: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    text: string;
    /** The large photo beside the home page headline. */
    image?: MediaRef;
    primaryCta: string;
    secondaryCta: string;
    stats: { value: string; label: string }[];
    statement: string;
    statementSub: string;
    sections: { id: HomeSectionId; visible: boolean }[];
  };
  about: {
    photo?: MediaRef;
    photoCaption: string;
    headline: string;
    intro: string;
    story: string[];
    quote: string;
    quote2: string;
    mission: string;
    timeline: { when: string; title: string; text: string }[];
    gallery: MediaRef[];
  };
  services: Record<ServiceId, { headline: string; text: string; image?: MediaRef }>;
  /** How the home page appears in search results. The other pages: src/data/pages.ts. */
  seo: { title: string; description: string };
  footer: { blurb: string };
}

export type PromoPlacement = 'topbar' | 'hero' | 'popup' | 'offers';
export type PromoStyle = 'midnight' | 'accent' | 'light';

export interface Promotion {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image?: MediaRef;
  style: PromoStyle;
  ctaLabel: string;
  ctaLink: string;
  coupon?: string;
  startsAt: string;
  endsAt: string;
  countdown: boolean;
  placements: PromoPlacement[];
  active: boolean;
  createdAt: string;
}
