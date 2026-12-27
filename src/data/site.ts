// Default website content. Everything here is editable in Admin → Website and
// Admin → Promotions; these are only the starting values.
import type { AccentId, HomeSectionId, Promotion, SiteContent } from '@/types';
import { addDays, iso } from '@/lib/utils';
import { STORY } from './content';
import { PHOTOS, TEAM_PHOTOS } from './photos';

export const HOME_SECTIONS: { id: HomeSectionId; label: string; hint: string }[] = [
  { id: 'estimate', label: 'Instant price', hint: 'The quick estimate card' },
  { id: 'builder', label: 'CCTV package builder', hint: 'Invites visitors to build their own system' },
  { id: 'services', label: 'Services', hint: 'CCTV, electrical and security tiles' },
  { id: 'story', label: 'Statement and numbers', hint: 'Big statement with your key figures' },
  { id: 'work', label: 'Recent work', hint: 'Photos of jobs you have done' },
  { id: 'process', label: 'How it works', hint: 'Four steps, from price to installation' },
  { id: 'packages', label: 'Packages', hint: 'Ready setups with prices' },
  { id: 'founder', label: 'Founder', hint: 'Your photo and a quote' },
  { id: 'reviews', label: 'Reviews', hint: 'What customers say' },
  { id: 'faq', label: 'Areas and questions', hint: 'Where you work, and common questions' },
  { id: 'cta', label: 'Closing call to action', hint: 'Final prompt to get a price' },
];

export interface AccentPreset {
  name: string;
  /** "r g b" per shade, fed into CSS variables. */
  scale: Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>;
  gradient: [string, string, string];
}

export const ACCENTS: Record<AccentId, AccentPreset> = {
  filament: {
    name: 'Logo amber',
    scale: { 50: '255 247 237', 100: '255 236 214', 200: '254 215 170', 300: '253 186 116', 400: '251 152 69', 500: '245 122 35', 600: '224 98 20', 700: '186 75 17', 800: '150 60 20', 900: '122 51 20' },
    gradient: ['#fbbf24', '#f57a23', '#e4572e'],
  },
  ocean: {
    name: 'Ocean blue',
    scale: { 50: '239 246 255', 100: '219 234 254', 200: '191 219 254', 300: '147 197 253', 400: '96 165 250', 500: '59 130 246', 600: '37 99 235', 700: '29 78 216', 800: '30 64 175', 900: '30 58 138' },
    gradient: ['#7dd3fc', '#3b82f6', '#4f46e5'],
  },
  emerald: {
    name: 'Emerald',
    scale: { 50: '236 253 245', 100: '209 250 229', 200: '167 243 208', 300: '110 231 183', 400: '52 211 153', 500: '16 185 129', 600: '5 150 105', 700: '4 120 87', 800: '6 95 70', 900: '6 78 59' },
    gradient: ['#bef264', '#10b981', '#0e7490'],
  },
  crimson: {
    name: 'Crimson',
    scale: { 50: '254 242 242', 100: '254 226 226', 200: '254 202 202', 300: '252 165 165', 400: '248 113 113', 500: '239 68 68', 600: '220 38 38', 700: '185 28 28', 800: '153 27 27', 900: '127 29 29' },
    gradient: ['#fdba74', '#ef4444', '#be123c'],
  },
  gold: {
    name: 'Gold',
    scale: { 50: '255 251 235', 100: '254 243 199', 200: '253 230 138', 300: '252 211 77', 400: '251 191 36', 500: '245 158 11', 600: '217 119 6', 700: '180 83 9', 800: '146 64 14', 900: '120 53 15' },
    gradient: ['#fef08a', '#f59e0b', '#b45309'],
  },
  violet: {
    name: 'Violet',
    scale: { 50: '245 243 255', 100: '237 233 254', 200: '221 214 254', 300: '196 181 253', 400: '167 139 250', 500: '139 92 246', 600: '124 58 237', 700: '109 40 217', 800: '91 33 182', 900: '76 29 149' },
    gradient: ['#f0abfc', '#8b5cf6', '#4f46e5'],
  },
};

export const DEFAULT_SITE: SiteContent = {
  theme: { accent: 'filament' },
  home: {
    eyebrow: 'Electrical · CCTV · Security, across Goa since 2017',
    title: 'Your safety,',
    titleAccent: 'our priority.',
    image: PHOTOS.heroVilla,
    text: 'Complete electrical and CCTV security solutions, designed for your peace of mind. See an itemised price in a minute, then book a visit with Sankesh Sutar’s team.',
    primaryCta: 'Get an instant price',
    secondaryCta: 'WhatsApp us',
    stats: [
      { value: '2017', label: 'Founded by Sankesh Sutar' },
      { value: '3 in 1', label: 'Electrical, CCTV and security' },
      { value: 'All Goa', label: 'North and South' },
      { value: '9–6', label: 'Working hours' },
    ],
    statement: 'Started at 14, with ₹50. Built across Goa one job at a time.',
    statementSub: 'No office, no big investment, no shortcuts. Just careful work that people recommend to their neighbours.',
    sections: (['services', 'estimate', 'builder', 'story', 'work', 'process', 'packages', 'founder', 'reviews', 'faq', 'cta'] as HomeSectionId[]).map((id) => ({ id, visible: true })),
  },
  about: {
    photo: TEAM_PHOTOS[0],
    photoCaption: 'Sankesh Sutar, founder',
    headline: 'From ₹50 to all of Goa.',
    intro: STORY.opening,
    story: STORY.paragraphs,
    quote: STORY.quote,
    quote2: STORY.quote2,
    mission: STORY.mission,
    timeline: STORY.timeline,
    gallery: [...TEAM_PHOTOS],
  },
  services: {
    cctv: { headline: 'See everything that matters.', text: 'HD and IP cameras placed where they count, recording sized to the days you need, and live view on your phone before we leave.', image: PHOTOS.cctvFacade },
    electrical: { headline: 'Power, done properly.', text: 'Fire-retardant wiring, protected circuits and tidy finishing, tested and documented before handover.', image: PHOTOS.electrician },
    security: { headline: 'Every door, under control.', text: 'Alarms, video door phones, access control, barriers and EPABX that work together with your cameras.', image: PHOTOS.fingerprint },
  },
  seo: {
    title: 'Sutar Solutions · Electrical, CCTV and Security in Goa',
    description: 'Electrical works, CCTV installation and security systems across Goa. Get an itemised price in a minute and book a site visit.',
    image: PHOTOS.villaEntrance,
  },
  footer: {
    blurb: 'Reliable electrical and CCTV security solutions since 2017. Quality materials, transparent pricing, professional installation and trusted service across Goa.',
  },
};

/** The saved order of the home page, plus any section added to the website after it was saved. */
export function homeSections(saved: SiteContent['home']['sections']): SiteContent['home']['sections'] {
  const out = [...saved];
  DEFAULT_SITE.home.sections.forEach((d, i, all) => {
    if (out.some((s) => s.id === d.id)) return;
    const before = i > 0 ? out.findIndex((s) => s.id === all[i - 1].id) : -1;
    out.splice(before + 1, 0, { ...d });
  });
  return out;
}

/** Two sample promotions so the feature is visible in the preview. Dates are relative to the first visit. */
export function samplePromotions(now = new Date()): Promotion[] {
  return [
    {
      id: 'pr_monsoon',
      badge: 'Limited time',
      title: 'Monsoon safety sale',
      subtitle: '10% off CCTV systems and electrical safety checks booked this month.',
      style: 'midnight',
      image: PHOTOS.villaEntrance,
      ctaLabel: 'Claim 10% off',
      ctaLink: '/estimate?coupon=MONSOON10',
      coupon: 'MONSOON10',
      startsAt: iso(addDays(now, -2)),
      endsAt: iso(addDays(now, 9)),
      countdown: true,
      placements: ['topbar', 'hero', 'offers'],
      active: true,
      createdAt: iso(addDays(now, -3)),
    },
    {
      id: 'pr_welcome',
      badge: 'New customers',
      title: '₹500 off your first job',
      subtitle: 'Book any installation this week and save ₹500 with code WELCOME500.',
      style: 'accent',
      image: PHOTOS.livingWarm,
      ctaLabel: 'Get my price',
      ctaLink: '/estimate?coupon=WELCOME500',
      coupon: 'WELCOME500',
      startsAt: iso(addDays(now, -1)),
      endsAt: iso(addDays(now, 6)),
      countdown: false,
      placements: ['popup', 'offers'],
      active: true,
      createdAt: iso(addDays(now, -1)),
    },
  ];
}

export type PromoStatus = 'live' | 'scheduled' | 'ended' | 'off';

export function promoStatus(p: Promotion, now = Date.now()): PromoStatus {
  if (!p.active) return 'off';
  if (new Date(p.startsAt).getTime() > now) return 'scheduled';
  if (new Date(p.endsAt).getTime() < now) return 'ended';
  return 'live';
}
