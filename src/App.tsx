import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { SiteLayout } from '@/components/layout/SiteLayout';
import { RouteError } from '@/components/layout/RouteError';
import { Toaster } from '@/components/ui/Feedback';
import { ThemeVars } from '@/components/layout/ThemeVars';
import Home from '@/pages/Home';
import ServicePage from '@/pages/ServicePage';
import EstimatePage from '@/pages/EstimatePage';
import CctvBuilderPage from '@/pages/CctvBuilderPage';
import PackagesPage from '@/pages/PackagesPage';
import ProjectsPage from '@/pages/ProjectsPage';
import AboutPage from '@/pages/AboutPage';
import ContactPage from '@/pages/ContactPage';
import FaqPage from '@/pages/FaqPage';
import SupportPage from '@/pages/SupportPage';
import BusinessPage from '@/pages/BusinessPage';
import CustomerHub from '@/pages/CustomerHub';
import ReferPage from '@/pages/ReferPage';
import LegalPage from '@/pages/LegalPage';
import NotFound from '@/pages/NotFound';

const AdminLogin = lazy(() => import('@/admin/AdminLogin'));
const AdminLayout = lazy(() => import('@/admin/AdminLayout'));
const Dashboard = lazy(() => import('@/admin/pages/Dashboard'));
const Enquiries = lazy(() => import('@/admin/pages/Enquiries'));
const EnquiryDetail = lazy(() => import('@/admin/pages/EnquiryDetail'));
const Quotes = lazy(() => import('@/admin/pages/Quotes'));
const QuoteBuilder = lazy(() => import('@/admin/pages/QuoteBuilder'));
const Visits = lazy(() => import('@/admin/pages/Visits'));
const Customers = lazy(() => import('@/admin/pages/Customers'));
const Jobs = lazy(() => import('@/admin/pages/Jobs'));
const JobDetail = lazy(() => import('@/admin/pages/JobDetail'));
const Amc = lazy(() => import('@/admin/pages/Amc'));
const Support = lazy(() => import('@/admin/pages/Support'));
const Invoices = lazy(() => import('@/admin/pages/Invoices'));
const TestReports = lazy(() => import('@/admin/pages/TestReports'));
const Stock = lazy(() => import('@/admin/pages/Stock'));
const PriceList = lazy(() => import('@/admin/pages/PriceList'));
const EstimatorSettings = lazy(() => import('@/admin/pages/EstimatorSettings'));
const PackagesAdmin = lazy(() => import('@/admin/pages/PackagesAdmin'));
const ReferralsAdmin = lazy(() => import('@/admin/pages/ReferralsAdmin'));
const WebsiteAdmin = lazy(() => import('@/admin/pages/WebsiteAdmin'));
const PromotionsAdmin = lazy(() => import('@/admin/pages/PromotionsAdmin'));
const MediaLibrary = lazy(() => import('@/admin/pages/MediaLibrary'));
const Alerts = lazy(() => import('@/admin/pages/Alerts'));
const Reports = lazy(() => import('@/admin/pages/Reports'));
const SettingsPage = lazy(() => import('@/admin/pages/SettingsPage'));

function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-mist-400">
      <LoaderCircle className="h-6 w-6 animate-spin" aria-label="Loading" />
    </div>
  );
}

const L = ({ children }: { children: ReactNode }) => <Suspense fallback={<Loading />}>{children}</Suspense>;

const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/services/:service', element: <ServicePage /> },
      { path: '/estimate', element: <EstimatePage /> },
      { path: '/cctv-builder', element: <CctvBuilderPage /> },
      { path: '/offers', element: <PackagesPage /> },
      { path: '/packages', element: <Navigate to="/offers" replace /> },
      { path: '/work', element: <ProjectsPage /> },
      { path: '/projects', element: <Navigate to="/work" replace /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/faq', element: <FaqPage /> },
      { path: '/support', element: <SupportPage /> },
      { path: '/business', element: <BusinessPage /> },
      { path: '/q/:token', element: <CustomerHub /> },
      { path: '/refer', element: <ReferPage /> },
      { path: '/r/:code', element: <ReferPage /> },
      { path: '/privacy', element: <LegalPage kind="privacy" /> },
      { path: '/terms', element: <LegalPage kind="terms" /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '/admin/login', element: <L><AdminLogin /></L>, errorElement: <RouteError /> },
  {
    path: '/admin',
    element: <L><AdminLayout /></L>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <L><Dashboard /></L> },
      { path: 'enquiries', element: <L><Enquiries /></L> },
      { path: 'enquiries/:id', element: <L><EnquiryDetail /></L> },
      { path: 'quotes', element: <L><Quotes /></L> },
      { path: 'quotes/:id', element: <L><QuoteBuilder /></L> },
      { path: 'visits', element: <L><Visits /></L> },
      { path: 'customers', element: <L><Customers /></L> },
      { path: 'jobs', element: <L><Jobs /></L> },
      { path: 'jobs/:id', element: <L><JobDetail /></L> },
      { path: 'amc', element: <L><Amc /></L> },
      { path: 'support', element: <L><Support /></L> },
      { path: 'invoices', element: <L><Invoices /></L> },
      { path: 'test-reports', element: <L><TestReports /></L> },
      { path: 'stock', element: <L><Stock /></L> },
      { path: 'prices', element: <L><PriceList /></L> },
      { path: 'estimator', element: <L><EstimatorSettings /></L> },
      { path: 'packages', element: <L><PackagesAdmin /></L> },
      { path: 'referrals', element: <L><ReferralsAdmin /></L> },
      { path: 'website', element: <L><WebsiteAdmin /></L> },
      { path: 'content', element: <Navigate to="/admin/website" replace /> },
      { path: 'promotions', element: <L><PromotionsAdmin /></L> },
      { path: 'media', element: <L><MediaLibrary /></L> },
      { path: 'alerts', element: <L><Alerts /></L> },
      { path: 'reports', element: <L><Reports /></L> },
      { path: 'settings', element: <L><SettingsPage /></L> },
    ],
  },
]);

export function App() {
  return (
    <>
      <ThemeVars />
      <RouterProvider router={router} />
      <Toaster />
    </>
  );
}
