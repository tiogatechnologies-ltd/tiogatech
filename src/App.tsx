import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { ThemeProvider } from "next-themes";
import AutoReveal from "@/components/AutoReveal";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import RequireRole from "@/components/auth/RequireRole";
import RequirePage from "@/components/auth/RequirePage";

import { usePageTracker } from "@/hooks/usePageTracker";
import ScrollToTop from "@/components/ScrollToTop";
import ScrollToTopButton from "@/components/ScrollToTopButton";
import SmoothScroll from "@/components/SmoothScroll";
import RouteFade from "@/components/RouteFade";
import LeadFormHost from "@/components/LeadFormHost";
import { CartProvider } from "@/contexts/CartContext";
import { isShopRoute } from "@/lib/shopRoutes";
import PreloadCritical from "@/components/PreloadCritical";
import SiteAnalytics from "@/components/SiteAnalytics";
import DeferredMount from "@/components/DeferredMount";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useEffect } from "react";
import { consumeUpdatedNotice, initCacheBustCheck } from "@/lib/cache";
import { toast } from "sonner";

import Index from "./pages/Index.tsx";

const CartDrawer = lazy(() => import("@/components/CartDrawer"));
const ProductCompareTray = lazy(() => import("@/components/retail/ProductCompareTray"));
const StillDecidingBar = lazy(() => import("@/components/retail/StillDecidingBar"));
const SocialProofToast = lazy(() => import("@/components/retail/SocialProofToast"));
const PowerUpGame = lazy(() => import("@/components/retail/game/PowerUpGame"));

/** Power Up Rewards loads only on shop routes, so other pages never download it. */
const ShopPowerUp = () => {
  const { pathname } = useLocation();
  return isShopRoute(pathname) ? <PowerUpGame /> : null;
};
const EnergyCalculatorDialog = lazy(() => import("@/components/EnergyCalculatorDialog"));
const WaitlistDialog = lazy(() => import("@/components/WaitlistDialog"));
const FeatureHighlightPopup = lazy(() => import("@/components/FeatureHighlightPopup"));

const About = lazy(() => import("./pages/About.tsx"));
const AdsLanding = lazy(() => import("./pages/AdsLanding.tsx"));
const Catalog = lazy(() => import("./pages/Catalog.tsx"));
const Retail = lazy(() => import("./pages/Retail.tsx"));
const Wishlist = lazy(() => import("./pages/Wishlist.tsx"));
const ProductDetail = lazy(() => import("./pages/ProductDetail.tsx"));
const TrackOrder = lazy(() => import("./pages/TrackOrder.tsx"));
const ShortLink = lazy(() => import("./pages/ShortLink.tsx"));
const Lumi = lazy(() => import("./pages/Lumi.tsx"));
const SizingReport = lazy(() => import("./pages/SizingReport.tsx"));
const Solutions = lazy(() => import("./pages/Solutions.tsx"));
const SmartLocks = lazy(() => import("./pages/SmartLocks.tsx"));
const HomeAutomation = lazy(() => import("./pages/HomeAutomation.tsx"));
const CCTV = lazy(() => import("./pages/CCTV.tsx"));
const SolarPackages = lazy(() => import("./pages/SolarPackages.tsx"));

const VoltAi = lazy(() => import("./pages/VoltAi.tsx"));
const Finance = lazy(() => import("./pages/Finance.tsx"));
const Contact = lazy(() => import("./pages/Contact.tsx"));
const Support = lazy(() => import("./pages/Support.tsx"));
const Blog = lazy(() => import("./pages/Blog.tsx"));
const BlogPost = lazy(() => import("./pages/BlogPost.tsx"));
const Privacy = lazy(() => import("./pages/Privacy.tsx"));
const Terms = lazy(() => import("./pages/Terms.tsx"));
const Packages = lazy(() => import("./pages/Packages.tsx"));
const SolarPackageDetail = lazy(() => import("./pages/SolarPackageDetail.tsx"));
const SmartLockDetail = lazy(() => import("./pages/SmartLockDetail.tsx"));
const AutomationPackageDetail = lazy(() => import("./pages/AutomationPackageDetail.tsx"));
const CctvPackageDetail = lazy(() => import("./pages/CctvPackageDetail.tsx"));
const EnergyCalculator = lazy(() => import("./pages/EnergyCalculator.tsx"));
const Customize = lazy(() => import("./pages/Customize.tsx"));
const Career = lazy(() => import("./pages/Career.tsx"));
const Jobs = lazy(() => import("./pages/Jobs.tsx"));
const ComingSoon = lazy(() => import("./pages/ComingSoon.tsx"));
const NewsletterConfirm = lazy(() => import("./pages/NewsletterConfirm.tsx"));
const NewsletterUnsubscribe = lazy(() => import("./pages/NewsletterUnsubscribe.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

const Auth = lazy(() => import("./pages/Auth.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const Account = lazy(() => import("./pages/Account.tsx"));
const Checkout = lazy(() => import("./pages/Checkout.tsx"));
const CheckoutSuccess = lazy(() => import("./pages/CheckoutSuccess.tsx"));
const AffiliateDashboard = lazy(() => import("./pages/AffiliateDashboard.tsx"));
const DashboardRouter = lazy(() => import("./pages/DashboardRouter.tsx"));

const AdminLogin = lazy(() => import("./pages/AdminLogin.tsx"));
const AdminSetup = lazy(() => import("./pages/AdminSetup.tsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.tsx"));
const StaffDashboard = lazy(() => import("./pages/StaffDashboard.tsx"));
const AdminProducts = lazy(() => import("./pages/AdminProducts.tsx"));
const AdminLeads = lazy(() => import("./pages/AdminLeads.tsx"));
const AdminSettings = lazy(() => import("./pages/AdminSettings.tsx"));
const AdminFormQuestions = lazy(() => import("./pages/AdminFormQuestions.tsx"));
const AdminLandingPage = lazy(() => import("./pages/AdminLandingPage.tsx"));
const AdminRetailPromotions = lazy(() => import("./pages/AdminRetailPromotions.tsx"));
const AdminContent = lazy(() => import("./pages/AdminContent.tsx"));
const AdminEmail = lazy(() => import("./pages/AdminEmail.tsx"));
const AdminEmailStatus = lazy(() => import("./pages/AdminEmailStatus.tsx"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe.tsx"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics.tsx"));
const AdminCareers = lazy(() => import("./pages/AdminCareers.tsx"));
const AdminCareerApplications = lazy(() => import("./pages/AdminCareerApplications.tsx"));
const AdminSolarPackages = lazy(() => import("./pages/AdminSolarPackages.tsx"));
const AdminSmartLocks = lazy(() => import("./pages/AdminSmartLocks.tsx"));
const AdminHomeAutomation = lazy(() => import("./pages/AdminHomeAutomation.tsx"));
const AdminCCTV = lazy(() => import("./pages/AdminCCTV.tsx"));
const AdminWaitlist = lazy(() => import("./pages/AdminWaitlist.tsx"));
const AdminBlog = lazy(() => import("./pages/AdminBlog.tsx"));
const AdminNewsletter = lazy(() => import("./pages/AdminNewsletter.tsx"));
const AdminOrders = lazy(() => import("./pages/AdminOrders.tsx"));
const AdminInventory = lazy(() => import("./pages/AdminInventory.tsx"));
const AdminAffiliates = lazy(() => import("./pages/AdminAffiliates.tsx"));
const AdminAffiliatePayouts = lazy(() => import("./pages/AdminAffiliatePayouts.tsx"));
const AdminAffiliateAnalytics = lazy(() => import("./pages/AdminAffiliateAnalytics.tsx"));
const AdminUsers = lazy(() => import("./pages/AdminUsers.tsx"));
const AdminDiscounts = lazy(() => import("./pages/AdminDiscounts.tsx"));
const AdminAuditLog = lazy(() => import("./pages/AdminAuditLog.tsx"));
const AdminCustomers = lazy(() => import("./pages/AdminCustomers.tsx"));
const AdminFinanceApplications = lazy(() => import("./pages/AdminFinanceApplications.tsx"));
const AdminFinanceSchedules = lazy(() => import("./pages/AdminFinanceSchedules.tsx"));
const AdminReports = lazy(() => import("./pages/AdminReports.tsx"));
const AdminStorage = lazy(() => import("./pages/AdminStorage.tsx"));
const AdminAssessments = lazy(() => import("./pages/AdminAssessments.tsx"));
const AdminCustomRequests = lazy(() => import("./pages/AdminCustomRequests.tsx"));
const AdminLumiSizings = lazy(() => import("./pages/AdminLumiSizings.tsx"));
const SolarAssessment = lazy(() => import("./pages/SolarAssessment.tsx"));
const SolarAssessmentReport = lazy(() => import("./pages/SolarAssessmentReport.tsx"));
const AccountAssessments = lazy(() => import("./pages/AccountAssessments.tsx"));


const FinanceApply = lazy(() => import("./pages/FinanceApply.tsx"));
const AccountFinance = lazy(() => import("./pages/AccountFinance.tsx"));
const AccountOrders = lazy(() => import("./pages/AccountOrders.tsx"));
const Pricing = lazy(() => import("./pages/Pricing.tsx"));
const AccountSubscription = lazy(() => import("./pages/AccountSubscription.tsx"));
const AdminAiSubscriptions = lazy(() => import("./pages/AdminAiSubscriptions.tsx"));
const AdminAiCreditUsage = lazy(() => import("./pages/AdminAiCreditUsage.tsx"));
const AdminSupportTickets = lazy(() => import("./pages/AdminSupportTickets.tsx"));
const AdminReviews = lazy(() => import("./pages/AdminReviews.tsx"));
const AdminRoles = lazy(() => import("./pages/AdminRoles.tsx"));
const AdminQuotes = lazy(() => import("./pages/AdminQuotes.tsx"));
const AdminWarranty = lazy(() => import("./pages/AdminWarranty.tsx"));
const AdminAutomations = lazy(() => import("./pages/AdminAutomations.tsx"));
const AdminWarehouseInventory = lazy(() => import("./pages/AdminWarehouseInventory.tsx"));
const AdminInvoices = lazy(() => import("./pages/AdminInvoices.tsx"));
const AdminWorkOrders = lazy(() => import("./pages/AdminWorkOrders.tsx"));
const AdminApprovals = lazy(() => import("./pages/AdminApprovals.tsx"));
const AdminAccounting = lazy(() => import("./pages/AdminAccounting.tsx"));
const AdminJobCosting = lazy(() => import("./pages/AdminJobCosting.tsx"));
const AdminEngineerCommissions = lazy(() => import("./pages/AdminEngineerCommissions.tsx"));
const AiChatWidget = lazy(() => import("@/components/AiChatWidget"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RouteFallback = () => (
  <div className="min-h-[40vh] flex items-center justify-center">
    <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

const ADMIN_BASE_ROLES: ("admin" | "staff" | "engineer" | "affiliate")[] = ["admin", "staff", "engineer", "affiliate"];

// Admin routes are first limited to non-customer team roles, then every page is
// enforced by the admin-managed permission matrix. The per-page matrix is the
// source of truth, so direct URLs and bookmarked admin pages cannot bypass it.
const Admin = ({ children }: { children: React.ReactNode }) => (
  <RequireRole roles={ADMIN_BASE_ROLES} redirectTo="/admin/login">
    <RequirePage>{children}</RequirePage>
  </RequireRole>
);


const PageTracker = () => { usePageTracker(); return null; };
const CacheBoot = () => {
  useEffect(() => {
    if (consumeUpdatedNotice()) toast.info("Site updated", { description: "The latest Tioga content is now loaded." });
    initCacheBustCheck();
  }, []);
  return null;
};

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<RouteFade><Index /></RouteFade>} />
          <Route path="/about" element={<RouteFade><About /></RouteFade>} />
          <Route path="/solutions" element={<RouteFade><Solutions /></RouteFade>} />
          <Route path="/smart-locks" element={<RouteFade><SmartLocks /></RouteFade>} />
          <Route path="/home-automation" element={<RouteFade><HomeAutomation /></RouteFade>} />
          <Route path="/cctv" element={<RouteFade><CCTV /></RouteFade>} />
          <Route path="/security" element={<RouteFade><CCTV /></RouteFade>} />
          <Route path="/solar-packages" element={<RouteFade><SolarPackages /></RouteFade>} />
          <Route path="/solar-solutions" element={<RouteFade><SolarPackages /></RouteFade>} />
          <Route path="/lumi" element={<RouteFade><Lumi /></RouteFade>} />
          <Route path="/get-started" element={<RouteFade><AdsLanding /></RouteFade>} />
          <Route path="/lp/:campaign" element={<RouteFade><AdsLanding /></RouteFade>} />
          <Route path="/lumivolt" element={<Navigate to="/lumi" replace />} />
          <Route path="/voltai" element={<RouteFade><VoltAi /></RouteFade>} />
          <Route path="/lumivolt-ai" element={<Navigate to="/lumi" replace />} />
          <Route path="/finance" element={<RouteFade><Finance /></RouteFade>} />
          <Route path="/contact" element={<RouteFade><Contact /></RouteFade>} />
          <Route path="/support" element={<RouteFade><Support /></RouteFade>} />
          <Route path="/packages" element={<RouteFade><Packages /></RouteFade>} />
          <Route path="/packages/solar/:id" element={<RouteFade><SolarPackageDetail /></RouteFade>} />
          <Route path="/packages/lock/:id" element={<RouteFade><SmartLockDetail /></RouteFade>} />
          <Route path="/packages/locks/:id" element={<RouteFade><SmartLockDetail /></RouteFade>} />
          <Route path="/packages/automation/:id" element={<RouteFade><AutomationPackageDetail /></RouteFade>} />
          <Route path="/packages/cctv/:id" element={<RouteFade><CctvPackageDetail /></RouteFade>} />
          <Route path="/energy-calculator" element={<RouteFade><EnergyCalculator /></RouteFade>} />
          <Route path="/customize/:type/:id" element={<RouteFade><Customize /></RouteFade>} />

          <Route path="/career" element={<RouteFade><Career /></RouteFade>} />
          <Route path="/careers/jobs" element={<RouteFade><Jobs /></RouteFade>} />
          <Route path="/coming-soon" element={<RouteFade><ComingSoon /></RouteFade>} />
          <Route path="/retail" element={<RouteFade><Retail /></RouteFade>} />
          <Route path="/store" element={<Navigate to="/retail" replace />} />
          <Route path="/retail/wishlist" element={<RouteFade><Wishlist /></RouteFade>} />
          <Route path="/privacy" element={<RouteFade><Privacy /></RouteFade>} />
          <Route path="/terms" element={<RouteFade><Terms /></RouteFade>} />
          <Route path="/catalog" element={<RouteFade><Catalog /></RouteFade>} />
          <Route path="/product/:slug" element={<RouteFade><ProductDetail /></RouteFade>} />
          <Route path="/track" element={<RouteFade><TrackOrder /></RouteFade>} />
          <Route path="/r/:slug" element={<ShortLink />} />
          <Route path="/finance/apply" element={<RouteFade><FinanceApply /></RouteFade>} />
          <Route path="/blog" element={<RouteFade><Blog /></RouteFade>} />
          <Route path="/blog/:slug" element={<RouteFade><BlogPost /></RouteFade>} />
          <Route path="/newsletter/confirm" element={<RouteFade><NewsletterConfirm /></RouteFade>} />
          <Route path="/newsletter/unsubscribe" element={<RouteFade><NewsletterUnsubscribe /></RouteFade>} />
          <Route path="/unsubscribe" element={<RouteFade><Unsubscribe /></RouteFade>} />
          <Route path="/solar-assessment" element={<RouteFade><SolarAssessment /></RouteFade>} />
          <Route path="/solar-assessment/:id/full" element={<RouteFade><SolarAssessmentReport /></RouteFade>} />
          <Route path="/sizing/:token" element={<RouteFade><SizingReport /></RouteFade>} />

          <Route path="/ai-pricing" element={<RouteFade><Pricing /></RouteFade>} />
          <Route path="/pricing" element={<Navigate to="/ai-pricing" replace />} />
          <Route path="/subscription" element={<Navigate to="/account/subscription" replace />} />
          
          <Route path="/account/assessments" element={<RequireRole><AccountAssessments /></RequireRole>} />
          <Route path="/account/subscription" element={<RequireRole><AccountSubscription /></RequireRole>} />

          {/* Auth + Account */}
          <Route path="/auth" element={<Auth />} />
          <Route path="/login" element={<Navigate to="/auth" replace />} />
          <Route path="/signup" element={<Navigate to="/auth?mode=signup" replace />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/dashboard" element={<DashboardRouter />} />
          <Route path="/account" element={<RequireRole><Account /></RequireRole>} />
          <Route path="/account/orders" element={<RequireRole><AccountOrders /></RequireRole>} />
          <Route path="/account/finance" element={<RequireRole><AccountFinance /></RequireRole>} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/success" element={<CheckoutSuccess />} />
          <Route path="/affiliate" element={<RequireRole roles={["affiliate", "admin"]}><AffiliateDashboard /></RequireRole>} />

          {/* Admin */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/setup" element={<AdminSetup />} />
          <Route path="/admin" element={<Admin><AdminDashboard /></Admin>} />
          <Route path="/staff" element={<Admin><StaffDashboard /></Admin>} />
          <Route path="/admin/products" element={<Admin><AdminProducts /></Admin>} />
          <Route path="/admin/inventory" element={<Admin><AdminInventory /></Admin>} />
          <Route path="/admin/leads" element={<Admin><AdminLeads /></Admin>} />
          <Route path="/admin/forms" element={<Admin><AdminFormQuestions /></Admin>} />
          <Route path="/admin/landing" element={<Admin><AdminLandingPage /></Admin>} />
          <Route path="/admin/retail-promotions" element={<Admin><AdminRetailPromotions /></Admin>} />
          <Route path="/admin/content" element={<Admin><AdminContent /></Admin>} />
          <Route path="/admin/orders" element={<Admin><AdminOrders /></Admin>} />
          <Route path="/admin/email" element={<Admin><AdminEmail /></Admin>} />
          <Route path="/admin/email-status" element={<Admin><AdminEmailStatus /></Admin>} />
          <Route path="/admin/analytics" element={<Admin><AdminAnalytics /></Admin>} />
          <Route path="/admin/careers" element={<Admin><AdminCareers /></Admin>} />
          <Route path="/admin/career-applications" element={<Admin><AdminCareerApplications /></Admin>} />
          <Route path="/admin/solar-packages" element={<Admin><AdminSolarPackages /></Admin>} />
          <Route path="/admin/smart-locks" element={<Admin><AdminSmartLocks /></Admin>} />
          <Route path="/admin/home-automation" element={<Admin><AdminHomeAutomation /></Admin>} />
          <Route path="/admin/cctv-packages" element={<Admin><AdminCCTV /></Admin>} />
          <Route path="/admin/waitlist" element={<Admin><AdminWaitlist /></Admin>} />
          <Route path="/admin/blog" element={<Admin><AdminBlog /></Admin>} />
          <Route path="/admin/newsletter" element={<Admin><AdminNewsletter /></Admin>} />
          <Route path="/admin/affiliates" element={<Admin><AdminAffiliates /></Admin>} />
          <Route path="/admin/affiliates/payouts" element={<Admin><AdminAffiliatePayouts /></Admin>} />
          <Route path="/admin/affiliates/analytics" element={<Admin><AdminAffiliateAnalytics /></Admin>} />
          <Route path="/admin/users" element={<Admin><AdminUsers /></Admin>} />
          <Route path="/admin/roles" element={<Admin><AdminRoles /></Admin>} />
          <Route path="/admin/discounts" element={<Admin><AdminDiscounts /></Admin>} />
          <Route path="/admin/customers" element={<Admin><AdminCustomers /></Admin>} />
          <Route path="/admin/audit-log" element={<Admin><AdminAuditLog /></Admin>} />
          
          <Route path="/admin/finance/applications" element={<Admin><AdminFinanceApplications /></Admin>} />
          <Route path="/admin/finance/schedules" element={<Admin><AdminFinanceSchedules /></Admin>} />
          <Route path="/admin/settings" element={<Admin><AdminSettings /></Admin>} />
          <Route path="/admin/reports" element={<Admin><AdminReports /></Admin>} />
          <Route path="/admin/storage" element={<Admin><AdminStorage /></Admin>} />
          <Route path="/admin/assessments" element={<Admin><AdminAssessments /></Admin>} />
          <Route path="/admin/custom-requests" element={<Admin><AdminCustomRequests /></Admin>} />
          <Route path="/admin/lumivolt-sizings" element={<Admin><AdminLumiSizings /></Admin>} />
          <Route path="/admin/ai-subscriptions" element={<Admin><AdminAiSubscriptions /></Admin>} />
          <Route path="/admin/ai-usage" element={<Admin><AdminAiCreditUsage /></Admin>} />
          <Route path="/admin/tickets" element={<Admin><AdminSupportTickets /></Admin>} />
          <Route path="/admin/reviews" element={<Admin><AdminReviews /></Admin>} />
          <Route path="/admin/quotes" element={<Admin><AdminQuotes /></Admin>} />
          <Route path="/admin/warranty" element={<Admin><AdminWarranty /></Admin>} />
          <Route path="/admin/automations" element={<Admin><AdminAutomations /></Admin>} />
          <Route path="/admin/approvals" element={<Admin><AdminApprovals /></Admin>} />
          <Route path="/admin/accounting" element={<Admin><AdminAccounting /></Admin>} />
          <Route path="/admin/job-profitability" element={<Admin><AdminJobCosting /></Admin>} />
          <Route path="/admin/engineer-commissions" element={<Admin><AdminEngineerCommissions /></Admin>} />
          <Route path="/admin/warehouse" element={<Admin><AdminWarehouseInventory /></Admin>} />
          <Route path="/admin/invoices" element={<Admin><AdminInvoices /></Admin>} />
          <Route path="/admin/work-orders" element={<Admin><AdminWorkOrders /></Admin>} />

          <Route path="*" element={<RouteFade><NotFound /></RouteFade>} />
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem storageKey="tioga-theme">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <CartProvider>
              <PageTracker />
              <CacheBoot />
              <PreloadCritical />
              <SiteAnalytics />
              <ScrollToTop />
              <SmoothScroll />
              <AutoReveal />
              <LeadFormHost />
              <Suspense fallback={null}>
                <EnergyCalculatorDialog />
                <WaitlistDialog />
                <FeatureHighlightPopup />
                <CartDrawer />
                <ProductCompareTray />
                <StillDecidingBar />
                <SocialProofToast />
                <ShopPowerUp />
                <DeferredMount delay={2500}>
                  <AiChatWidget />
                </DeferredMount>
              </Suspense>
              <ScrollToTopButton />
              <ErrorBoundary>
                <AnimatedRoutes />
              </ErrorBoundary>
            </CartProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
