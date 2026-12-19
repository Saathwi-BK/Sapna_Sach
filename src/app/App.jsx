import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from '../context/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { SkeletonCard } from '../components/ui/Buttons';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';

// Eager landing route
import { WelcomePage } from '../features/onboarding/WelcomePage';
const WhoAreYouPage = lazy(() =>
  import('../features/onboarding/WhoAreYouPage').then((m) => ({ default: m.WhoAreYouPage }))
);
const NearMePage = lazy(() =>
  import('../features/grow/NearMePage').then((m) => ({ default: m.NearMePage }))
);
const AccountProfilePage = lazy(() =>
  import('../features/grow/AccountProfilePage').then((m) => ({ default: m.AccountProfilePage }))
);

// Lazy-loaded feature bundles (PRD Section 9.3 & Audit Section 8.2 code splitting)
const ProfilePage = lazy(() =>
  import('../features/onboarding/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const PhotoToShopPage = lazy(() =>
  import('../features/onboarding/PhotoToShopPage').then((m) => ({ default: m.PhotoToShopPage }))
);
const HomePage = lazy(() =>
  import('../features/home/HomePage').then((m) => ({ default: m.HomePage }))
);
const StartHubPage = lazy(() =>
  import('../features/start/StartPages').then((m) => ({ default: m.StartHubPage }))
);
const QuizPage = lazy(() =>
  import('../features/start/StartPages').then((m) => ({ default: m.QuizPage }))
);
const AreaScanPage = lazy(() =>
  import('../features/start/StartPages').then((m) => ({ default: m.AreaScanPage }))
);
const StartPlanPage = lazy(() =>
  import('../features/start/StartPages').then((m) => ({ default: m.StartPlanPage }))
);
const TrustedSitesPage = lazy(() =>
  import('../features/start/StartPages').then((m) => ({ default: m.TrustedSitesPage }))
);

const AdMakerPage = lazy(() =>
  import('../features/promote/PromotePages').then((m) => ({ default: m.AdMakerPage }))
);
const FestivalPlannerPage = lazy(() =>
  import('../features/promote/PromotePages').then((m) => ({ default: m.FestivalPlannerPage }))
);
const SocialSetupPage = lazy(() =>
  import('../features/promote/PromotePages').then((m) => ({ default: m.SocialSetupPage }))
);

const TalkToFindPage = lazy(() =>
  import('../features/match/MatchPages').then((m) => ({ default: m.TalkToFindPage }))
);
const MatchResultsPage = lazy(() =>
  import('../features/match/MatchPages').then((m) => ({ default: m.MatchResultsPage }))
);
const EventBundlePage = lazy(() =>
  import('../features/match/MatchPages').then((m) => ({ default: m.EventBundlePage }))
);
const SupplierMatchPage = lazy(() =>
  import('../features/match/MatchPages').then((m) => ({ default: m.SupplierMatchPage }))
);

const MarketPage = lazy(() =>
  import('../features/market/MarketPages').then((m) => ({ default: m.MarketPage }))
);
const ListingDetailPage = lazy(() =>
  import('../features/market/MarketPages').then((m) => ({ default: m.ListingDetailPage }))
);
const PostNeedPage = lazy(() =>
  import('../features/market/MarketPages').then((m) => ({ default: m.PostNeedPage }))
);

const ChatListPage = lazy(() =>
  import('../features/chat/ChatPages').then((m) => ({ default: m.ChatListPage }))
);
const ChatThreadPage = lazy(() =>
  import('../features/chat/ChatPages').then((m) => ({ default: m.ChatThreadPage }))
);

const MeHubPage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.MeHubPage }))
);
const MyShopEditorPage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.MyShopEditorPage }))
);
const PublicShopPage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.PublicShopPage }))
);
const HealthScorePage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.HealthScorePage }))
);
const HelperPage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.HelperPage }))
);
const SettingsPage = lazy(() =>
  import('../features/grow/MeAndGrowPages').then((m) => ({ default: m.SettingsPage }))
);
const ShareShopPage = lazy(() =>
  import('../features/grow/ShareAndCataloguePages').then((m) => ({ default: m.ShareShopPage }))
);
const CataloguePdfPage = lazy(() =>
  import('../features/grow/ShareAndCataloguePages').then((m) => ({ default: m.CataloguePdfPage }))
);
const SavedSellersPage = lazy(() =>
  import('../features/grow/ShareAndCataloguePages').then((m) => ({ default: m.SavedSellersPage }))
);
const OrdersListPage = lazy(() =>
  import('../features/market/OrdersAndReviewPages').then((m) => ({ default: m.OrdersListPage }))
);
const OrderDetailPage = lazy(() =>
  import('../features/market/OrdersAndReviewPages').then((m) => ({ default: m.OrderDetailPage }))
);
const VoiceReviewPage = lazy(() =>
  import('../features/market/OrdersAndReviewPages').then((m) => ({ default: m.VoiceReviewPage }))
);
const AboutPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.AboutPage }))
);
const HowItWorksPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.HowItWorksPage }))
);
const ShopsDirectoryPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.ShopsDirectoryPage }))
);
const PrivacyPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.TermsPage }))
);
const MentorsPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.MentorsPage }))
);
const GrowthCoachPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.GrowthCoachPage }))
);
const WorkProofPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.WorkProofPage }))
);
const SpotlightPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.SpotlightPage }))
);
const GroupBuyPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.GroupBuyPage }))
);
const DisputesPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.DisputesPage }))
);
const DisputeDetailPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.DisputeDetailPage }))
);
const ImpactPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.ImpactPage }))
);
const ReportPage = lazy(() =>
  import('../features/more/MorePages').then((m) => ({ default: m.ReportPage }))
);
const SignInPage = lazy(() =>
  import('../features/onboarding/SignInPage').then((m) => ({ default: m.SignInPage }))
);
const NotFoundPage = lazy(() =>
  import('../features/public/PublicPages').then((m) => ({ default: m.NotFoundPage }))
);

const NO_TAB_PREFIXES = ['/welcome', '/onboarding', '/chat', '/helper'];

function AppRoutes() {
  const { state } = useApp();
  const location = useLocation();
  const showTabs = !NO_TAB_PREFIXES.some((p) => location.pathname.startsWith(p));

  return (
    <AppShell showTabs={showTabs}>
      <Suspense
        fallback={
          <div className="page-pad">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        }
      >
        <Routes>
          <Route
            path="/"
            element={state.user ? <HomePage /> : <WelcomePage />}
          />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/me/mentors" element={<MentorsPage />} />
          <Route path="/me/coach" element={<GrowthCoachPage />} />
          <Route path="/me/verify" element={<WorkProofPage />} />
          <Route path="/spotlight" element={<SpotlightPage />} />
          <Route path="/group-buys" element={<GroupBuyPage />} />
          <Route path="/disputes" element={<DisputesPage />} />
          <Route path="/disputes/:id" element={<DisputeDetailPage />} />
          <Route path="/impact" element={<ImpactPage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/shops" element={<ShopsDirectoryPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/onboarding/who" element={<WhoAreYouPage />} />
          <Route path="/onboarding/profile" element={<ProfilePage />} />
          <Route path="/onboarding/shop" element={<PhotoToShopPage />} />

          <Route path="/home" element={<HomePage />} />

          <Route path="/start" element={<StartHubPage />} />
          <Route path="/start/quiz" element={<QuizPage />} />
          <Route path="/start/area-scan" element={<AreaScanPage />} />
          <Route path="/start/plan" element={<StartPlanPage />} />
          <Route path="/start/plan/:stepId" element={<StartPlanPage />} />
          <Route path="/start/sites" element={<TrustedSitesPage />} />

          <Route path="/match" element={<TalkToFindPage />} />
          <Route path="/match/results" element={<MatchResultsPage />} />
          <Route path="/match/event-bundle" element={<EventBundlePage />} />
          <Route path="/match/supplier" element={<SupplierMatchPage />} />

          <Route path="/market" element={<MarketPage />} />
          <Route path="/market/listing/:id" element={<ListingDetailPage />} />
          <Route path="/market/wanted/new" element={<PostNeedPage />} />

          <Route path="/chat" element={<ChatListPage />} />
          <Route path="/chat/:threadId" element={<ChatThreadPage />} />

          <Route path="/me" element={<MeHubPage />} />
          <Route path="/me/shop" element={<MyShopEditorPage />} />
          <Route path="/shop/:slug" element={<PublicShopPage />} />
          <Route path="/me/ads" element={<AdMakerPage />} />
          <Route path="/me/ads/festival" element={<FestivalPlannerPage />} />
          <Route path="/me/social-setup" element={<SocialSetupPage />} />
          <Route path="/me/health" element={<HealthScorePage />} />
          <Route path="/me/share" element={<ShareShopPage />} />
          <Route path="/me/catalogue" element={<CataloguePdfPage />} />
          <Route path="/me/saved" element={<SavedSellersPage />} />
          <Route path="/orders" element={<OrdersListPage />} />
          <Route path="/orders/:orderId" element={<OrderDetailPage />} />
          <Route path="/review/:orderId" element={<VoiceReviewPage />} />
          <Route path="/helper" element={<HelperPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/me/profile" element={<AccountProfilePage />} />
          <Route path="/near-me" element={<NearMePage />} />

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
