// Title and description of every public page, for search results, shared links and the browser tab.
// The website uses them while you move around (src/lib/head.ts), and the build writes them into an
// HTML file per page (vite-pages.ts), so WhatsApp and Google see them without running the app.
// No "@/" imports here: the build reads this file directly.

export interface PageInfo {
  path: string;
  title: string;
  description: string;
  /** The component in src/pages. Its file starts loading together with the HTML. */
  file: string;
}

const NAME = 'Sutar Solutions';

export const PAGES: PageInfo[] = [
  {
    path: '/',
    file: 'Home',
    // The owner can change these two in Admin → Website → Look and search.
    title: `${NAME} · Electrical, CCTV and Security in Goa`,
    description: 'Electrical works, CCTV installation and security systems across Goa. Get an itemised price in a minute and book a site visit.',
  },
  {
    path: '/services/cctv',
    file: 'ServicePage',
    title: `CCTV installation in Goa · ${NAME}`,
    description: 'HD and IP cameras placed where they count, recording for the days you need, and live view on your phone. See your price in a minute.',
  },
  {
    path: '/services/electrical',
    file: 'ServicePage',
    title: `Electrical works in Goa: wiring, inverters, testing · ${NAME}`,
    description: 'New wiring, rewiring, inverters, load changes, new connections and safety testing across Goa. Every circuit is tested before handover.',
  },
  {
    path: '/services/security',
    file: 'ServicePage',
    title: `Alarms, video door phones and access control in Goa · ${NAME}`,
    description: 'Alarms, video door phones, access control, biometric attendance, barriers and EPABX for homes, societies, schools and businesses in Goa.',
  },
  {
    path: '/estimate',
    file: 'EstimatePage',
    title: `Instant price for CCTV and electrical work · ${NAME}`,
    description: 'Answer a few questions and see an itemised price for CCTV, wiring or security work in Goa, with GST included. It takes about a minute.',
  },
  {
    path: '/cctv-builder',
    file: 'CctvBuilderPage',
    title: `Build your CCTV system and see the price · ${NAME}`,
    description: 'Choose the cameras, recorder, hard disk and cable, and watch the total as you go. Prices include GST. Send it to us when it looks right.',
  },
  {
    path: '/offers',
    file: 'PackagesPage',
    title: `CCTV and electrical packages with prices · ${NAME}`,
    description: 'Ready packages for homes, flats, shops and offices in Goa, with clear prices and current offers. Take one as it is, or change anything.',
  },
  {
    path: '/work',
    file: 'ProjectsPage',
    title: `Our work across Goa · ${NAME}`,
    description: 'Photos of cameras, wiring and security systems installed by Sankesh Sutar’s team in homes and businesses across Goa.',
  },
  {
    path: '/about',
    file: 'AboutPage',
    title: `Our story: from ₹50 to all of Goa · ${NAME}`,
    description: 'Sankesh Sutar started at 14 with ₹50 and founded Sutar Solutions on 17 September 2017. This is how one job led to the next.',
  },
  {
    path: '/contact',
    file: 'ContactPage',
    title: `Call, WhatsApp or write to us · ${NAME}`,
    description: 'Talk to Sutar Solutions about CCTV, electrical or security work anywhere in North or South Goa, or ask for a call back.',
  },
  {
    path: '/faq',
    file: 'FaqPage',
    title: `Questions and answers · ${NAME}`,
    description: 'How accurate the online price is, which areas we cover, how many days of recording you need, how to pay, and more.',
  },
  {
    path: '/support',
    file: 'SupportPage',
    title: `Repairs and service requests · ${NAME}`,
    description: 'Camera offline, no recording or a fault in the wiring? Send a service request with a photo and follow its progress.',
  },
  {
    path: '/business',
    file: 'BusinessPage',
    title: `CCTV and electrical work for businesses in Goa · ${NAME}`,
    description: 'For schools, offices, hotels and housing societies: a site survey, a formal quotation with HSN codes and GST, and one team for the whole site.',
  },
  {
    path: '/refer',
    file: 'ReferPage',
    title: `Refer a friend · ${NAME}`,
    description: 'Share your code. Your friend gets a welcome offer on the first job, and you get credit towards your next one.',
  },
  {
    path: '/privacy',
    file: 'LegalPage',
    title: `Privacy policy · ${NAME}`,
    description: 'What we store when you ask for an estimate or send a request, why we need it, and how to have it corrected or deleted.',
  },
  {
    path: '/terms',
    file: 'LegalPage',
    title: `Terms of service · ${NAME}`,
    description: 'The terms for estimates, quotations, payments, warranty and referrals at Sutar Solutions.',
  },
];

/**
 * Pages that search engines should leave out: private customer links, invitations and the admin
 * panel. `path` is the folder of their HTML file; vercel.json sends every address below it there.
 */
export const HIDDEN_PAGES: (PageInfo & { manifest?: string })[] = [
  {
    path: '/q',
    file: 'CustomerHub',
    title: `Your estimate and quotation · ${NAME}`,
    description: 'See your estimate, book a site visit, and approve your quotation when it is ready.',
  },
  {
    path: '/r',
    file: 'ReferPage',
    title: `A friend recommends ${NAME}`,
    description: 'Open your invitation for a welcome offer on CCTV, electrical or security work in Goa.',
  },
  {
    path: '/admin',
    file: '',
    title: 'Sutar Admin',
    description: 'Sign in to manage enquiries, quotations and jobs.',
    manifest: '/admin.webmanifest',
  },
];

export const NOT_FOUND: PageInfo = {
  path: '/404',
  file: 'NotFound',
  title: `Page not found · ${NAME}`,
  description: 'The link may be old or mistyped. Get an instant price for CCTV, electrical or security work in Goa.',
};

/** What search engines read about the business (schema.org). */
export const BUSINESS = {
  '@context': 'https://schema.org',
  '@type': 'Electrician',
  name: NAME,
  description: 'Electrical works, CCTV installation and security systems for homes and businesses across Goa.',
  telephone: '+917030866653',
  email: 'sutarsolutions2017@gmail.com',
  foundingDate: '2017-09-17',
  founder: { '@type': 'Person', name: 'Sankesh Sutar' },
  address: { '@type': 'PostalAddress', addressLocality: 'Taleigao', addressRegion: 'Goa', postalCode: '403002', addressCountry: 'IN' },
  areaServed: { '@type': 'State', name: 'Goa' },
  currenciesAccepted: 'INR',
  sameAs: ['https://www.instagram.com/sutar_solutions_/'],
};
