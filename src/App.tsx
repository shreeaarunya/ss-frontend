import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { SiteLayout } from '@/components/layout/SiteLayout';
import { RouteError } from '@/components/layout/RouteError';
import { Toaster } from '@/components/ui/Feedback';
import { Loading } from '@/components/ui/PageProgress';
import { ThemeVars } from '@/components/layout/ThemeVars';
import { preloadPages } from '@/lib/preload';
import Home from '@/pages/Home';

type Load = () => Promise<{ default: ComponentType }>;

// The home page is part of the main file. Every other page is a file of its own, fetched when it is
// opened (or before, while the browser is idle).
const site = {
  service: () => import('@/pages/ServicePage'),
  estimate: () => import('@/pages/EstimatePage'),
  builder: () => import('@/pages/CctvBuilderPage'),
  offers: () => import('@/pages/PackagesPage'),
  work: () => import('@/pages/ProjectsPage'),
  about: () => import('@/pages/AboutPage'),
  contact: () => import('@/pages/ContactPage'),
  faq: () => import('@/pages/FaqPage'),
  support: () => import('@/pages/SupportPage'),
  business: () => import('@/pages/BusinessPage'),
  hub: () => import('@/pages/CustomerHub'),
  refer: () => import('@/pages/ReferPage'),
  legal: () => import('@/pages/LegalPage'),
  notFound: () => import('@/pages/NotFound'),
} satisfies Record<string, Load>;

const admin = {
  login: () => import('@/admin/AdminLogin'),
  layout: () => import('@/admin/AdminLayout'),
  dashboard: () => import('@/admin/pages/Dashboard'),
  enquiries: () => import('@/admin/pages/Enquiries'),
  enquiry: () => import('@/admin/pages/EnquiryDetail'),
  quotes: () => import('@/admin/pages/Quotes'),
  quote: () => import('@/admin/pages/QuoteBuilder'),
  visits: () => import('@/admin/pages/Visits'),
  customers: () => import('@/admin/pages/Customers'),
  jobs: () => import('@/admin/pages/Jobs'),
  job: () => import('@/admin/pages/JobDetail'),
  amc: () => import('@/admin/pages/Amc'),
  support: () => import('@/admin/pages/Support'),
  invoices: () => import('@/admin/pages/Invoices'),
  testReports: () => import('@/admin/pages/TestReports'),
  stock: () => import('@/admin/pages/Stock'),
  prices: () => import('@/admin/pages/PriceList'),
  estimator: () => import('@/admin/pages/EstimatorSettings'),
  packages: () => import('@/admin/pages/PackagesAdmin'),
  referrals: () => import('@/admin/pages/ReferralsAdmin'),
  website: () => import('@/admin/pages/WebsiteAdmin'),
  promotions: () => import('@/admin/pages/PromotionsAdmin'),
  media: () => import('@/admin/pages/MediaLibrary'),
  alerts: () => import('@/admin/pages/Alerts'),
  reports: () => import('@/admin/pages/Reports'),
  settings: () => import('@/admin/pages/SettingsPage'),
} satisfies Record<string, Load>;

/** The page before it stays on screen until the file has arrived; `Loading` is only for the first page. */
const page = (load: Load) => ({
  lazy: async () => ({ Component: (await load()).default }),
  hydrateFallbackElement: <Loading />,
});

const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/services', element: <Navigate to="/" replace /> },
      { path: '/services/:service', ...page(site.service) },
      { path: '/estimate', ...page(site.estimate) },
      { path: '/cctv-builder', ...page(site.builder) },
      { path: '/offers', ...page(site.offers) },
      { path: '/packages', element: <Navigate to="/offers" replace /> },
      { path: '/work', ...page(site.work) },
      { path: '/projects', element: <Navigate to="/work" replace /> },
      { path: '/about', ...page(site.about) },
      { path: '/contact', ...page(site.contact) },
      { path: '/faq', ...page(site.faq) },
      { path: '/support', ...page(site.support) },
      { path: '/business', ...page(site.business) },
      { path: '/q/:token', ...page(site.hub) },
      { path: '/refer', ...page(site.refer) },
      { path: '/r/:code', ...page(site.refer) },
      { path: '/privacy', ...page(site.legal) },
      { path: '/terms', ...page(site.legal) },
      { path: '*', ...page(site.notFound) },
    ],
  },
  { path: '/admin/login', errorElement: <RouteError />, ...page(admin.login) },
  {
    path: '/admin',
    errorElement: <RouteError />,
    ...page(admin.layout),
    children: [
      { index: true, ...page(admin.dashboard) },
      { path: 'enquiries', ...page(admin.enquiries) },
      { path: 'enquiries/:id', ...page(admin.enquiry) },
      { path: 'quotes', ...page(admin.quotes) },
      { path: 'quotes/:id', ...page(admin.quote) },
      { path: 'visits', ...page(admin.visits) },
      { path: 'customers', ...page(admin.customers) },
      { path: 'jobs', ...page(admin.jobs) },
      { path: 'jobs/:id', ...page(admin.job) },
      { path: 'amc', ...page(admin.amc) },
      { path: 'support', ...page(admin.support) },
      { path: 'invoices', ...page(admin.invoices) },
      { path: 'test-reports', ...page(admin.testReports) },
      { path: 'stock', ...page(admin.stock) },
      { path: 'prices', ...page(admin.prices) },
      { path: 'estimator', ...page(admin.estimator) },
      { path: 'packages', ...page(admin.packages) },
      { path: 'referrals', ...page(admin.referrals) },
      { path: 'website', ...page(admin.website) },
      { path: 'content', element: <Navigate to="/admin/website" replace /> },
      { path: 'promotions', ...page(admin.promotions) },
      { path: 'media', ...page(admin.media) },
      { path: 'alerts', ...page(admin.alerts) },
      { path: 'reports', ...page(admin.reports) },
      { path: 'settings', ...page(admin.settings) },
    ],
  },
]);

/** Fetches the rest of the website (or of the admin panel) in the background. */
export function preloadRest() {
  preloadPages(Object.values(window.location.pathname.startsWith('/admin') ? admin : site));
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeVars />
      <RouterProvider router={router} />
      <Toaster />
    </MotionConfig>
  );
}
