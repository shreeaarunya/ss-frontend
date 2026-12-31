// Website copy, based on Sankesh's founder story and service notes.
// Projects and testimonials marked `sample: true` are placeholders until real ones are added in Admin → Website content.
import type { Faq, Package, Project, ServiceId, Settings, Testimonial } from '@/types';
import type { LucideIcon } from 'lucide-react';
import {
  BadgeCheck, BatteryCharging, Bell, Cable, Cctv, ClipboardCheck, DoorOpen, FingerprintPattern, Gauge, Handshake, HardDrive, IndianRupee,
  LifeBuoy, MapPin, PhoneCall, Plug, ShieldCheck, Smartphone, Wifi, Wrench, Zap, Layers, Siren, Award, UserRound, Building,
} from 'lucide-react';
import { defaultInput } from '@/lib/pricing/defaults';
import { PHOTOS } from './photos';

export const DEFAULT_SETTINGS: Settings = {
  businessName: 'Sutar Solutions',
  ownerName: 'Sankesh Sutar',
  tagline: 'Any Instant Solutions? Only Sutar Solutions!',
  phone: '+91 70308 66653',
  whatsapp: '917030866653',
  email: 'sutarsolutions2017@gmail.com',
  instagram: 'sutar_solutions_',
  address: '17/155/1, Shree Maruti Krupa, Galli Waddo, Taleigao, Goa 403002',
  hours: '9:00 AM – 6:00 PM',
  gstin: '30OSOPS0395Q1ZM',
  upiId: '',
  bankName: '',
  bankAccount: '',
  bankIfsc: '',
  quoteValidDays: 15,
  advancePercent: 75,
  quoteTerms: [
    'Rates include GST. This quotation is valid for the number of days shown above.',
    'Payment: 75% advance to confirm, and the remaining 25% on completion of the installation. Cheques in favour of "Sutar Solutions" only.',
    'Cameras and installation materials are from reputed brands, as listed in this quotation.',
    'Any material or work beyond this quotation is charged separately.',
    'Civil work, concealed wiring, painting and major modifications are not included unless listed.',
    'Product warranty is as per the manufacturer’s terms.',
    'Installation is subject to site conditions and access.',
    'Internet connection, router and additional electrical work are the client’s responsibility unless listed.',
    'Sutar Solutions is not responsible for faults from power fluctuations, external damage, misuse or unauthorised changes.',
    'Please report any installation concern promptly, so we can inspect and fix it.',
    'The final bill follows the actual quantity of material used and work done; any difference from this estimate is adjusted in the final invoice.',
  ],
  ownerWhatsapp: '917030866653',
  alertEmail: 'sutarsolutions2017@gmail.com',
  dailySummaryTime: '09:00',
  googleReviewUrl: '',
  // Starting values; Sankesh edits them in Admin → Referrals.
  referral: {
    enabled: true,
    friendOffer: { type: 'flat', value: 500, max: 500 },
    reward: { type: 'flat', value: 500, max: 0 },
    earnOn: 'completed',
    minJobValue: 5000,
    expiryDays: 365,
    milestones: [
      { count: 3, perk: 'A free maintenance visit for your CCTV or wiring' },
      { count: 5, perk: '₹1,000 extra off your next AMC' },
      { count: 10, perk: 'One year of AMC free on one system' },
    ],
    terms: [
      'The welcome offer is for new customers, on their first job.',
      'Credit comes off your next quotation automatically. It cannot be exchanged for cash.',
      'Sutar Solutions may cancel a referral that looks fake or self-made.',
    ],
  },
  team: [{ id: 'tm_owner', name: 'Sankesh Sutar', phone: '917030866653', role: 'Owner' }],
  slots: ['10:00 AM', '12:00 PM', '3:00 PM', '5:00 PM'],
  closedDays: [0],
  siteUrl: '',
};

/** Made-up technicians for the preview. */
export const SAMPLE_TEAM: Settings['team'] = [
  { id: 'tm_1', name: 'Rohan Naik', phone: '9876543201', role: 'Technician' },
  { id: 'tm_2', name: 'Suraj Gawas', phone: '9876543202', role: 'Technician' },
];

export interface Offering {
  title: string;
  text: string;
  icon: LucideIcon;
}

export interface ServiceContent {
  id: ServiceId;
  name: string;
  title: string;
  icon: LucideIcon;
  short: string;
  intro: string;
  heroPoints: string[];
  offerings: Offering[];
  priceFactors: { title: string; text: string }[];
  estimateLabel: string;
}

export const SERVICES: ServiceContent[] = [
  {
    id: 'cctv',
    name: 'CCTV & Surveillance',
    title: 'CCTV & surveillance',
    icon: Cctv,
    short: 'HD and IP cameras, DVR and NVR recording, and live view on your phone.',
    intro: 'We plan camera positions around your gates, doors and blind corners, install neatly, and set up live viewing on your phone before we leave.',
    heroPoints: ['HD and IP cameras up to 4K', 'Recording sized to the days you need', 'Live view and playback on your phone'],
    offerings: [
      { title: 'IP and HD CCTV cameras', text: 'From budget 2 MP HD to 8 MP 4K IP cameras, for clear pictures by day and by night.', icon: Cctv },
      { title: 'DVR and NVR systems', text: 'Recorders sized to your camera count, with the hard disk for the days of recording you want.', icon: HardDrive },
      { title: 'Wi-Fi and PTZ cameras', text: 'Wireless cameras where cabling is hard, and pan-tilt-zoom cameras for wide areas.', icon: Wifi },
      { title: 'Remote mobile monitoring', text: 'Watch live and play back recordings on your phone, from anywhere.', icon: Smartphone },
      { title: 'Maintenance and troubleshooting', text: 'Camera offline, no recording or a blurry picture: we find the fault and fix it.', icon: Wrench },
      { title: 'Annual maintenance (AMC)', text: 'Scheduled check-ups that keep every camera recording, all year round.', icon: ClipboardCheck },
    ],
    priceFactors: [
      { title: 'Number of cameras', text: 'Indoor domes and weatherproof outdoor bullets, placed where they matter.' },
      { title: 'Picture quality', text: '2 MP HD, 4 MP IP or 8 MP 4K. Higher resolution reads faces and number plates from further away.' },
      { title: 'Days of recording', text: 'More days need a bigger hard disk. We size it so nothing important gets overwritten.' },
      { title: 'Wiring finish', text: 'PVC casing on the wall, or concealed inside it for a cleaner look.' },
    ],
    estimateLabel: 'Estimate my CCTV cost',
  },
  {
    id: 'electrical',
    name: 'Electrical Works',
    title: 'Electrical works',
    icon: Zap,
    short: 'New wiring, rewiring, inverters, load changes, new connections and safety testing.',
    intro: 'Safe, tidy electrical work with quality wires and switches, a properly protected distribution board, and every circuit tested before handover.',
    heroPoints: ['Fire-retardant wires and quality switches', 'MCB and RCCB protection on every circuit', 'Tested and documented before handover'],
    offerings: [
      { title: 'New electrical wiring', text: 'Complete wiring for new homes, shops and offices, planned point by point.', icon: Cable },
      { title: 'Rewiring and power points', text: 'Replace old or unsafe wiring, and add lights, sockets, AC and geyser points.', icon: Plug },
      { title: 'Inverter installation', text: 'Inverter and battery sized to the appliances you want running in a power cut.', icon: BatteryCharging },
      { title: 'Load enhancement or reduction', text: 'Paperwork and site work to change your sanctioned load.', icon: Gauge },
      { title: 'New electricity connections', text: 'Meter board, protection and paperwork for a fresh connection.', icon: Zap },
      { title: 'Electrical testing and reports', text: 'Earth, insulation and RCCB tests, with a written report you can keep.', icon: ClipboardCheck },
      { title: 'Annual maintenance (AMC)', text: 'Regular checks that catch loose connections and overloads early.', icon: Wrench },
    ],
    priceFactors: [
      { title: 'Number and type of points', text: 'Lights, fans, sockets, power points, AC and geyser points each need different wire and switches.' },
      { title: 'Wire and switch quality', text: 'FR, FRLS or HFFR low-smoke wire, with standard, premium or designer switches.' },
      { title: 'Concealed or surface', text: 'Concealed wiring needs wall chasing and finishing; surface wiring runs in neat casing.' },
      { title: 'Protection', text: 'A distribution board with an MCB per circuit, an RCCB and proper earthing.' },
    ],
    estimateLabel: 'Estimate my electrical work',
  },
  {
    id: 'security',
    name: 'Security & Automation',
    title: 'Security & automation',
    icon: ShieldCheck,
    short: 'Alarms, video door phones, access control, biometric attendance, barriers and EPABX.',
    intro: 'Complete security for homes, societies, schools and businesses, designed to work together with your CCTV.',
    heroPoints: ['Alarms with app alerts', 'Card, fingerprint and face access', 'Boom and flap barriers, EPABX'],
    offerings: [
      { title: 'Alarm systems', text: 'Door, window and motion sensors with a loud siren and alerts on your phone.', icon: Siren },
      { title: 'Security solutions', text: 'One plan that combines cameras, alarms and access control for your property.', icon: ShieldCheck },
      { title: 'EPABX systems', text: 'Intercom and phone systems for offices, hotels and housing societies.', icon: PhoneCall },
      { title: 'Access control', text: 'Card, fingerprint or face entry with electromagnetic locks.', icon: DoorOpen },
      { title: 'Biometric attendance', text: 'Fingerprint or face attendance with monthly reports.', icon: FingerprintPattern },
      { title: 'Boom barriers', text: 'Vehicle gates with RFID tags for societies, offices and parking.', icon: Layers },
      { title: 'Flap barriers', text: 'Fast, orderly entry lanes for offices, schools and gyms.', icon: Bell },
    ],
    priceFactors: [
      { title: 'Systems you choose', text: 'Pick one system or combine several; they can share cabling and work together.' },
      { title: 'Doors, sensors and lanes', text: 'Each door, sensor, monitor or barrier lane adds a device and installation.' },
      { title: 'Device grade', text: 'Essential, Professional or Premium devices, from reliable basics to top-end.' },
      { title: 'Cabling and setup', text: 'Cable runs, programming and training your staff to use it.' },
    ],
    estimateLabel: 'Estimate my security system',
  },
];

export const SERVICE_BY_ID: Record<ServiceId, ServiceContent> = Object.fromEntries(SERVICES.map((s) => [s.id, s])) as Record<ServiceId, ServiceContent>;

export const USPS: { title: string; text: string; icon: LucideIcon }[] = [
  { title: 'One-stop technical solutions', text: 'Electrical work, CCTV, alarms and other technical installations under one roof.', icon: Building },
  { title: 'Quality materials', text: 'Reliable products, with the specification of every item written into your quotation.', icon: BadgeCheck },
  { title: 'Transparent pricing', text: 'Clear, itemised quotations with no unnecessary surprises.', icon: IndianRupee },
  { title: 'Personal attention', text: 'Talk directly to the founder, Sankesh Sutar, about your job.', icon: UserRound },
  { title: 'Experience since 2017', text: 'Built from scratch, one job and one referral at a time.', icon: Award },
  { title: 'Goa-focused service', text: 'Homes, shops, offices and businesses across North and South Goa.', icon: MapPin },
];

export const PROMISES = ['Quality materials', 'Transparent pricing', 'Professional installation', 'Trusted service'];

export const STORY = {
  opening: 'Every big dream begins with a small step.',
  paragraphs: [
    'Sutar Solutions began in 2017 with a 14-year-old boy, a passion for electrical work, and a dream to build something of his own. Starting from home with basic electrical and wiring work, the journey began with just ₹50 in earnings, determination, and a strong belief in hard work.',
    'With no office, no big investment and no shortcuts, the business was built one project at a time. Every customer, every challenge and every installation became a chance to learn, improve and grow.',
    'Today, Sutar Solutions provides electrical services, CCTV surveillance, security systems and technical solutions for homes, shops, offices and businesses across Goa.',
    'Our growth is not just about the services we provide. It is about the trust we earn, the quality we deliver, and the relationships we build.',
  ],
  quote: 'People didn’t trust me because I looked like a kid. I proved them wrong, not by words, but through my work.',
  quote2: 'Struggles made me stronger. Every problem became a stepping stone to the next solution.',
  mission:
    'To deliver dependable, high-quality electrical and security solutions with transparent pricing, professional service and attention to detail, and to build lasting relationships by providing the right solution for every requirement and budget.',
  challenges: [
    'Lack of tools and transport made bigger projects difficult.',
    'Late nights and weekends, sometimes working for free, just to prove the quality of the work.',
    'Handling materials, travel and costs single-handedly.',
  ],
  timeline: [
    { when: '2017', title: 'The first ₹50', text: 'At 14, Sankesh starts helping neighbours with wiring and basic setups. Sutar Solutions is founded on 17 September 2017.' },
    { when: 'Early years', title: 'Earning trust', text: 'Late nights, weekends and free jobs to prove the work. One happy customer leads to the next.' },
    { when: 'Growing', title: 'Into security', text: 'CCTV, alarms, access control and other security systems join electrical work.' },
    { when: 'Expanding', title: 'New ventures', text: 'Ekdant Deco for event decorations, and Ekdant Cases for sound flight cases and cables.' },
    { when: 'Today', title: 'Trusted across Goa', text: 'Homes, shops, offices, schools and businesses rely on Sutar Solutions for instant, dependable help.' },
  ],
  brands: [
    { name: 'Ekdant Deco', text: 'Event decorations, built on the same commitment and creativity.' },
    { name: 'Ekdant Cases', text: 'Sound flight cases and cables for events and performers.' },
  ],
};

export const HOW_IT_WORKS = [
  { title: 'Answer a few questions', text: 'Pick the service, your property and what you need. It takes about a minute.' },
  { title: 'See your price instantly', text: 'An itemised estimate in Essential, Professional and Premium options.' },
  { title: 'Book a site visit', text: 'Choose a slot. We measure, check the walls and confirm the final quotation.' },
  { title: 'We install and support', text: 'Neat installation, a handover certificate, and help whenever you need it.' },
];

export const SAMPLE_PROJECTS: Project[] = [
  { id: 'pj_1', title: '10-camera IP system for a villa', area: 'Calangute', type: 'house', service: 'cctv', summary: 'Full perimeter coverage with colour night vision and phone access for the owners abroad.', highlights: ['10 × 4 MP IP cameras', '16-channel NVR, 4 TB', 'Concealed Cat6 wiring'], date: '2026-10-12', images: [PHOTOS.cctvDome, PHOTOS.heroVilla], featured: true, sample: true, published: true },
  { id: 'pj_2', title: 'Complete rewiring of a 2 BHK flat', area: 'Margao', type: 'flat', service: 'electrical', summary: 'Old aluminium wiring replaced with FRLS copper, new distribution board, RCCB and earthing.', highlights: ['42 points rewired', '8-way DB with RCCB', 'Test report handed over'], date: '2026-09-20', images: [PHOTOS.livingMinimal, PHOTOS.electrician], featured: true, sample: true, published: true },
  { id: 'pj_3', title: 'Biometric attendance for a school', area: 'Ponda', type: 'school', service: 'security', summary: 'Face-recognition attendance for staff, with monthly reports for the office.', highlights: ['3 face terminals', 'Attendance software set up', 'Staff trained on site'], date: '2026-08-28', images: [PHOTOS.fingerprint], featured: true, sample: true, published: true },
  { id: 'pj_4', title: '8-camera system for a supermarket', area: 'Mapusa', type: 'shop', service: 'cctv', summary: 'Every aisle, the cash counter and the loading door covered, with 30 days of recording.', highlights: ['8 × 2 MP HD cameras', '8-channel DVR, 2 TB', 'UPS backup'], date: '2026-08-02', images: [PHOTOS.cctvBullet], featured: true, sample: true, published: true },
  { id: 'pj_5', title: 'Inverter backup for a home office', area: 'Panaji', type: 'flat', service: 'electrical', summary: 'Fans, lights, router and two desktops kept running through monsoon power cuts.', highlights: ['1500 VA sine-wave inverter', '2 × 150 Ah tubular batteries', 'Separate backup circuit'], date: '2026-07-15', images: [PHOTOS.lampGlow], featured: false, sample: true, published: true },
  { id: 'pj_6', title: 'Video door phone and alarm for a bungalow', area: 'Vasco da Gama', type: 'house', service: 'security', summary: 'See visitors before opening the door, and an alarm that alerts the family’s phones.', highlights: ['HD video door phone', '5 sensors and a siren', 'App alerts set up'], date: '2026-06-30', images: [PHOTOS.intercom, PHOTOS.houseDusk], featured: false, sample: true, published: true },
];

export const SAMPLE_TESTIMONIALS: Testimonial[] = [
  { id: 'ts_1', name: 'Villa owner', area: 'Calangute', service: 'cctv', rating: 5, text: 'We live abroad most of the year. Now we can see the house on our phones any time, and the wiring is completely hidden.', sample: true, published: true },
  { id: 'ts_2', name: 'Flat owner', area: 'Margao', service: 'electrical', rating: 5, text: 'The quotation listed every wire and switch brand. The work matched it exactly, and they left the flat clean.', sample: true, published: true },
  { id: 'ts_3', name: 'School administrator', area: 'Ponda', service: 'security', rating: 5, text: 'Attendance used to take ages. The face terminals work fast and the monthly report is ready on time.', sample: true, published: true },
  { id: 'ts_4', name: 'Shop owner', area: 'Mapusa', service: 'cctv', rating: 4, text: 'Came the same day when our camera went offline. Clear pricing, no fuss.', sample: true, published: true },
];

export const DEFAULT_FAQS: Faq[] = [
  { id: 'fq_1', category: 'General', q: 'How accurate is the online estimate?', a: 'It uses our current rates for equipment, cable and labour, so it is close to the final price. We confirm the exact quotation after a site visit, once we have measured the cable runs and checked the walls.' },
  { id: 'fq_2', category: 'General', q: 'Which areas do you cover?', a: 'All of North and South Goa: Panaji, Porvorim, Mapusa, Calangute, Margao, Vasco, Ponda and the villages around them.' },
  { id: 'fq_3', category: 'General', q: 'Is there a charge for a site visit?', a: 'Book a slot from your estimate. If a visit carries a charge for your area, we tell you when we confirm the slot, before anyone travels.' },
  { id: 'fq_4', category: 'General', q: 'What are your working hours?', a: 'We work from 9:00 AM to 6:00 PM. For urgent faults, use “Need help now” and we will call you back as soon as possible.' },
  { id: 'fq_5', category: 'CCTV', q: 'How many days of recording do I need?', a: 'Most homes keep 15 to 30 days. Shops and offices often keep 30 days or more. The estimator sizes the hard disk for the days you pick.' },
  { id: 'fq_6', category: 'CCTV', q: 'What is the difference between a DVR and an NVR?', a: 'A DVR records HD cameras over coaxial cable and is the budget choice. An NVR records IP cameras over network cable, gives sharper pictures and powers cameras through the same cable.' },
  { id: 'fq_7', category: 'CCTV', q: 'Can I watch my cameras on my phone?', a: 'Yes. We set up the app on your phone during installation so you can watch live and play back recordings from anywhere.' },
  { id: 'fq_8', category: 'CCTV', q: 'Will the cameras keep recording during a power cut?', a: 'Only with backup power. Add a UPS in the estimator, or run the system on your inverter, and recording continues through cuts.' },
  { id: 'fq_9', category: 'Electrical', q: 'What is load enhancement?', a: 'If your appliances need more power than your sanctioned load allows, the load has to be increased. We handle the paperwork and the site work; department fees are paid as per their schedule.' },
  { id: 'fq_10', category: 'Electrical', q: 'Do you give a written electrical test report?', a: 'Yes. Our testing service checks earth resistance, insulation and RCCB tripping, and you get a written report with observations and recommendations.' },
  { id: 'fq_11', category: 'Electrical', q: 'Which wire should I choose?', a: 'FR wire is standard. FRLS gives off less smoke in a fire, and HFFR is low-smoke and halogen-free, the safest choice for homes and schools.' },
  { id: 'fq_12', category: 'Security', q: 'Can access control also record attendance?', a: 'Yes. Fingerprint and face terminals can record staff attendance, and we set up the software for monthly reports.' },
  { id: 'fq_13', category: 'Payments', q: 'How do I pay?', a: 'By UPI, bank transfer or cash. Your quotation shows the advance that confirms the job and the balance due on completion.' },
  { id: 'fq_14', category: 'Payments', q: 'Do you offer annual maintenance (AMC)?', a: 'Yes, for CCTV and electrical work. AMC includes scheduled visits, priority service and a check of every device.' },
];

function pkgInput(base: ReturnType<typeof defaultInput>, patch: (i: ReturnType<typeof defaultInput>) => void) {
  patch(base);
  return base;
}

export const DEFAULT_PACKAGES: Package[] = [
  {
    id: 'pk_home4', name: 'Home Secure 4', service: 'cctv', tagline: '4 cameras for an independent house, 15 days of recording, live view on your phone.', badge: 'Most popular', active: true,
    input: pkgInput(defaultInput('cctv'), (i) => { i.tier = 'good'; i.property = { type: 'house', size: 's', floors: 1, area: 'Porvorim' }; i.cctv = { ...i.cctv, indoor: 1, outdoor: 3, days: 15 }; }),
  },
  {
    id: 'pk_flat3', name: 'Flat Watch 3', service: 'cctv', tagline: 'Door, corridor and living room covered for a 2 BHK flat.', active: true,
    input: pkgInput(defaultInput('cctv'), (i) => { i.tier = 'good'; i.property = { type: 'flat', size: 'm', floors: 1, area: 'Panaji' }; i.cctv = { ...i.cctv, indoor: 2, outdoor: 1, days: 15 }; }),
  },
  {
    id: 'pk_villa8', name: 'Villa Shield 8', service: 'cctv', tagline: '8 IP cameras around a villa, 30 days of recording, concealed wiring.', badge: 'Best value', active: true,
    input: pkgInput(defaultInput('cctv'), (i) => { i.tier = 'better'; i.property = { type: 'house', size: 'l', floors: 2, area: 'Calangute' }; i.cctv = { ...i.cctv, indoor: 2, outdoor: 6, days: 30, wiring: 'concealed' }; }),
  },
  {
    id: 'pk_shop4', name: 'Shop Watch 4', service: 'cctv', tagline: 'Cash counter, aisles and entrance covered, with UPS backup.', active: true,
    input: pkgInput(defaultInput('cctv'), (i) => { i.tier = 'good'; i.property = { type: 'shop', size: 'm', floors: 1, area: 'Mapusa' }; i.cctv = { ...i.cctv, indoor: 3, outdoor: 1, days: 30, ups: true }; }),
  },
  {
    id: 'pk_inv1100', name: 'Home Power Backup', service: 'electrical', tagline: 'Fans, lights, TV and Wi-Fi running for about 4 hours in a power cut.', active: true,
    input: pkgInput(defaultInput('electrical'), (i) => { i.tier = 'good'; i.property = { type: 'flat', size: 'm', floors: 1, area: 'Margao' }; i.electrical = { ...i.electrical, job: 'inverter', appliances: { fan: 3, light: 8, tv: 1, router: 1, fridge: 0, laptop: 1, cctv: 0, pump: 0 }, backupHours: 4 }; }),
  },
  {
    id: 'pk_safety', name: 'Pre-monsoon Safety Check', service: 'electrical', tagline: 'Earth, insulation and RCCB tests with a written report, before the rains.', badge: 'Seasonal', active: true,
    input: pkgInput(defaultInput('electrical'), (i) => { i.tier = 'good'; i.property = { type: 'flat', size: 'm', floors: 1, area: 'Panaji' }; i.electrical = { ...i.electrical, job: 'testing' }; }),
  },
  {
    id: 'pk_door', name: 'Smart Door Pack', service: 'security', tagline: 'Video door phone plus a burglar alarm with app alerts.', active: true,
    input: pkgInput(defaultInput('security'), (i) => { i.tier = 'better'; i.property = { type: 'house', size: 'm', floors: 1, area: 'Vasco da Gama' }; i.security = { ...i.security, systems: ['vdp', 'alarm'], alarm: { doors: 3, motion: 1, sirens: 1, remotes: 2 }, vdp: { doors: 1, monitors: 1 } }; }),
  },
];

export const AMC_PLANS = [
  { name: 'CCTV Care', service: 'cctv' as ServiceId, price: 'From ₹2,500 a year', visits: '2 visits a year', points: ['Cleaning and alignment of every camera', 'Recorder health and disk check', 'Priority fault visits'] },
  { name: 'CCTV Care Plus', service: 'cctv' as ServiceId, price: 'From ₹4,000 a year', visits: '4 visits a year', points: ['Everything in CCTV Care', 'Quarterly recording audit', 'Discount on spare parts'] },
  { name: 'Electrical Care', service: 'electrical' as ServiceId, price: 'From ₹3,000 a year', visits: '2 visits a year', points: ['Board and connection tightening', 'Earth and RCCB tests', 'Priority fault visits'] },
];

export const URGENT_ISSUES = ['Power trip or no power', 'Sparking or burning smell', 'CCTV not recording', 'Camera offline', 'Alarm or access issue', 'Something else'];

export const SUPPORT_CATEGORIES = ['Camera offline', 'No recording', 'Blurry or dark picture', 'Mobile app not working', 'MCB or RCCB tripping', 'Power point not working', 'Inverter problem', 'Alarm or sensor issue', 'Access control issue', 'Other'];

export const HELP_LINKS: { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Raise a service request', to: '/support', icon: LifeBuoy },
  { label: 'Packages and offers', to: '/offers', icon: Handshake },
];
