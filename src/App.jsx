import { lazy, Suspense, useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams, useNavigate } from 'react-router-dom'
import { isSafePath } from './lib/returnPath'
import { LanguageProvider } from './lib/i18n/LanguageProvider'
import { AuthProvider, useAuth } from './lib/auth/AuthProvider'
import { LocationProvider } from './lib/location/LocationProvider'
import { Spinner } from './components/ui'
import PwaPrompts from './components/PwaPrompts'
import InstallSheets from './components/install/InstallSheets'
import BuyerComplianceGate from './components/BuyerComplianceGate'
import Footer from './components/layout/Footer'
import ScrollManager from './components/ScrollManager'
import BottomTabBar from './components/BottomTabBar'
import { SiteJsonLd } from './components/layout/Seo'
import RouteSeo from './components/layout/RouteSeo'
import { isNative } from './lib/native'
import { useRefreshKey } from './lib/offline/useOffline'

// Route-level code splitting (perf budget: keep the initial bundle small).
// Batch 10D E — layout-shift fix: main.jsx preloads the homepage chunk on "/" before the first
// render; then "/" draws the loaded module directly, so the first commit replaces the prerendered
// page with the real homepage instead of the Suspense spinner (which made the footer jump).
// Anywhere else (or if the preload has not finished) it is the usual lazy route. The choice is
// made once per mount, so a mounted homepage never switches component type.
const loadHomepage = () => import('./screens/Homepage')
let homepageModule = null
export const preloadHomepage = () => loadHomepage().then((m) => { homepageModule = m })
const HomepageLazy = lazy(loadHomepage)
function Homepage() {
  const [Page] = useState(() => homepageModule?.default || HomepageLazy)
  return <Page />
}
const Welcome = lazy(() => import('./screens/Welcome'))
const Privacy = lazy(() => import('./screens/Privacy'))
const DeleteAccount = lazy(() => import('./screens/DeleteAccount'))
const Terms = lazy(() => import('./screens/Terms'))
const Signup = lazy(() => import('./screens/Signup'))
const Login = lazy(() => import('./screens/Login'))
const SignupEmail = lazy(() => import('./screens/SignupEmail'))
const Home = lazy(() => import('./screens/Home'))
const Browse = lazy(() => import('./screens/Browse'))
const Bazaar = lazy(() => import('./screens/Bazaar'))
const Post = lazy(() => import('./screens/Post'))
const ListingDetail = lazy(() => import('./screens/ListingDetail'))
const MyListings = lazy(() => import('./screens/MyListings'))
const Experts = lazy(() => import('./screens/Experts'))
const ExpertDetail = lazy(() => import('./screens/ExpertDetail'))
const Profile = lazy(() => import('./screens/Profile'))
const Admin = lazy(() => import('./screens/Admin'))
const AdminMorning = lazy(() => import('./screens/AdminMorning'))
const Articles = lazy(() => import('./screens/Articles'))
const ArticleDetail = lazy(() => import('./screens/ArticleDetail'))
const Resources = lazy(() => import('./screens/Resources'))
const Info = lazy(() => import('./screens/Info'))
const Sawaal = lazy(() => import('./screens/Sawaal'))
const SawaalDetail = lazy(() => import('./screens/SawaalDetail'))
const SawaalHub = lazy(() => import('./screens/SawaalHub'))
const Safalta = lazy(() => import('./screens/Safalta'))
const Yojana = lazy(() => import('./screens/Yojana'))
const SchemeDetail = lazy(() => import('./screens/SchemeDetail'))
const Videos = lazy(() => import('./screens/Videos'))
const DroneDidi = lazy(() => import('./screens/DroneDidi'))
const Mausam = lazy(() => import('./screens/Mausam'))
const Msp = lazy(() => import('./screens/Msp'))
const FasalSalah = lazy(() => import('./screens/FasalSalah'))
const KamPani = lazy(() => import('./screens/KamPani'))
const AgroForestry = lazy(() => import('./screens/AgroForestry'))
// Batch 19: the Pashupalan (animal husbandry) section - one lazy chunk per route, text included.
const PashuHub = lazy(() => import('./screens/pashupalan/PashuHub'))
const PashuDesiGay = lazy(() => import('./screens/pashupalan/DesiGay'))
const PashuKamdhenu = lazy(() => import('./screens/pashupalan/Kamdhenu'))
const PashuGaushala = lazy(() => import('./screens/pashupalan/Gaushala'))
const PashuKcc = lazy(() => import('./screens/pashupalan/PashuKcc'))
const PashuKendriya = lazy(() => import('./screens/pashupalan/KendriyaYojanayen'))
const PashuNasle = lazy(() => import('./screens/pashupalan/DesiNasle'))
const PashuIncome = lazy(() => import('./screens/pashupalan/PashuIncome'))
const Credits = lazy(() => import('./screens/Credits'))
const KisanMela = lazy(() => import('./screens/KisanMela'))
const KisanMelaSubmit = lazy(() => import('./screens/KisanMelaSubmit'))
const Grievance = lazy(() => import('./screens/Grievance'))
const Contact = lazy(() => import('./screens/Contact'))
const Founder = lazy(() => import('./screens/Founder'))
const About = lazy(() => import('./screens/About'))
const HowToUse = lazy(() => import('./screens/HowToUse'))
const Install = lazy(() => import('./screens/Install'))
// Batch 10C — live guide demos (own lazy chunks; public, not auth-gated).
const GuideHub = lazy(() => import('./features/guide/GuideHub'))
const GuideDemoPage = lazy(() => import('./features/guide/GuideDemoPage'))
const ColdStorage = lazy(() => import('./screens/ColdStorage'))
const ColdStorageDistrict = lazy(() => import('./screens/ColdStorageDistrict'))
const Greenhouse = lazy(() => import('./screens/Greenhouse'))
const GreenhouseSubsidy = lazy(() => import('./screens/GreenhouseSubsidy'))
const CarbonCredit = lazy(() => import('./screens/CarbonCredit'))
const CarbonBrief = lazy(() => import('./screens/CarbonBrief'))
const Jugaad = lazy(() => import('./screens/Jugaad'))
const JugaadJankari = lazy(() => import('./screens/JugaadJankari'))
const Join = lazy(() => import('./screens/Join'))
const Search = lazy(() => import('./screens/Search'))
const NotFound = lazy(() => import('./screens/NotFound'))
// Batch 8A — Android app only (back button, link routing); never loaded on the website.
const NativeShell = lazy(() => import('./components/NativeShell'))

// Batch 11A — the server refused this device's session (not_authenticated): the user is already signed out
// locally; show the login screen (it says why).
function SessionWatch() {
  const { sessionEnded } = useAuth()
  const navigate = useNavigate()
  useEffect(() => { if (sessionEnded) navigate('/login', { replace: true }) }, [sessionEnded, navigate])
  return null
}

// Gate for logged-in-only routes.
function Protected({ children }) {
  const { isLoggedIn } = useAuth()
  const location = useLocation()
  if (!isLoggedIn) return <Navigate to="/" replace state={{ from: location }} />
  return children
}

// Send already-logged-in users away from the public entry screens. Honour a
// ?next= return path (Batch1 item 3A) so a reveal→login round-trip still lands
// the user back on the listing they came from.
function PublicOnly({ children }) {
  const { isLoggedIn } = useAuth()
  const [params] = useSearchParams()
  if (isLoggedIn) {
    const next = params.get('next')
    return <Navigate to={isSafePath(next) ? next : '/home'} replace />
  }
  return children
}

// Admin-only gate: unauthenticated → login; authenticated but not admin →
// Access Denied is rendered by the Admin screen itself (so it's not a crash/404).
function AdminOnly({ children }) {
  const { isLoggedIn } = useAuth()
  const location = useLocation()
  if (!isLoggedIn) return <Navigate to="/login" replace state={{ from: location }} />
  return children
}

function AppRoutes() {
  // Batch 8B (app only): "try again" / connection back → remount the page so it fetches again.
  const refreshKey = useRefreshKey()
  return (
    <Suspense fallback={<Spinner />}>
      <Routes key={refreshKey}>
        {/* Public landing page — viewable by everyone, including logged-in users
            (the logo links here; nav renders the logged-in state). */}
        <Route path="/" element={<Homepage />} />
        <Route path="/welcome" element={<PublicOnly><Welcome /></PublicOnly>} />
        <Route path="/signup" element={<PublicOnly><Signup /></PublicOnly>} />
        <Route path="/signup-email" element={<PublicOnly><SignupEmail /></PublicOnly>} />
        <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />

        {/* Informational pages — reachable by everyone (no auth gate). */}
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/grievance" element={<Grievance />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/founder" element={<Founder />} />
        <Route path="/about" element={<About />} />
        <Route path="/how-to-use" element={<HowToUse />} />
        <Route path="/install" element={<Install />} />
        <Route path="/guide" element={<GuideHub />} />
        <Route path="/guide/:id" element={<GuideDemoPage />} />
        {/* Static /cold-storage before the dynamic district route. */}
        <Route path="/cold-storage" element={<ColdStorage />} />
        <Route path="/cold-storage/:district" element={<ColdStorageDistrict />} />
        {/* Static /greenhouse/subsidy before /greenhouse (distinct literals; order safe). */}
        <Route path="/greenhouse/subsidy" element={<GreenhouseSubsidy />} />
        <Route path="/greenhouse" element={<Greenhouse />} />
        {/* Static /carbon-credit/niti-sujhav before /carbon-credit (distinct literals, order safe). */}
        <Route path="/carbon-credit/niti-sujhav" element={<CarbonBrief />} />
        <Route path="/carbon-credit" element={<CarbonCredit />} />
        {/* Static /jugaad/jankari before /jugaad (distinct literals; order safe). */}
        <Route path="/jugaad/jankari" element={<JugaadJankari />} />
        <Route path="/jugaad" element={<Jugaad />} />
        <Route path="/join" element={<Join />} />
        {/* Public category landing pages (Batch 4 item D) — indexable, prerendered. */}
        <Route path="/bazaar" element={<Bazaar />} />
        <Route path="/bazaar/:slug" element={<Bazaar />} />
        <Route path="/search" element={<Search />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/articles/:slug" element={<ArticleDetail />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/info" element={<Info />} />
        {/* Static /sawaal routes MUST precede the dynamic /sawaal/:slug route. */}
        <Route path="/sawaal" element={<Sawaal />} />
        <Route path="/sawaal/vishay/:category" element={<SawaalHub mode="category" />} />
        <Route path="/fasal/:crop/samasya" element={<SawaalHub mode="crop" />} />
        <Route path="/sawaal/:slug" element={<SawaalDetail />} />
        <Route path="/safalta" element={<Safalta />} />
        {/* Static /yojana routes MUST precede the dynamic /yojana/:slug route. */}
        <Route path="/yojana" element={<Yojana level={null} />} />
        <Route path="/yojana/central" element={<Yojana level="central" />} />
        <Route path="/yojana/mp" element={<Yojana level="state" />} />
        <Route path="/yojana/:slug" element={<SchemeDetail />} />
        <Route path="/videos" element={<Videos />} />
        <Route path="/drone-didi" element={<DroneDidi />} />
        <Route path="/mausam" element={<Mausam />} />
        <Route path="/fasal-salah" element={<FasalSalah />} />
        <Route path="/fasal-salah/kam-pani" element={<KamPani />} />
        <Route path="/agro-forestry" element={<AgroForestry />} />
        <Route path="/pashupalan" element={<PashuHub />} />
        <Route path="/pashupalan/desi-gay-anudan" element={<PashuDesiGay />} />
        <Route path="/pashupalan/kamdhenu-yojana" element={<PashuKamdhenu />} />
        <Route path="/pashupalan/gaushala-anudan" element={<PashuGaushala />} />
        <Route path="/pashupalan/pashu-kisan-credit-card" element={<PashuKcc />} />
        <Route path="/pashupalan/kendriya-yojanayen" element={<PashuKendriya />} />
        <Route path="/pashupalan/desi-nasle" element={<PashuNasle />} />
        <Route path="/pashupalan/pashupalan-se-kamai" element={<PashuIncome />} />
        {/* Static /msp before the dynamic /msp/:crop */}
        <Route path="/msp" element={<Msp />} />
        <Route path="/msp/:crop" element={<Msp />} />
        <Route path="/credits" element={<Credits />} />
        {/* Static /kisan-mela/submit before any dynamic route under /kisan-mela */}
        <Route path="/kisan-mela/submit" element={<KisanMelaSubmit />} />
        <Route path="/kisan-mela" element={<KisanMela />} />

        <Route path="/home" element={<Protected><Home /></Protected>} />
        {/* Public browsing (Batch1 item 3A): anyone can browse and open a listing.
            Login is needed only to reveal a phone number (handled in-component). */}
        <Route path="/browse" element={<Browse />} />
        <Route path="/post" element={<Protected><Post /></Protected>} />
        <Route path="/listing/:id" element={<ListingDetail />} />
        <Route path="/my" element={<Protected><MyListings /></Protected>} />
        <Route path="/experts" element={<Protected><Experts /></Protected>} />
        <Route path="/experts/:id" element={<Protected><ExpertDetail /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
        <Route path="/admin" element={<AdminOnly><Admin /></AdminOnly>} />
        <Route path="/admin/morning" element={<AdminOnly><AdminMorning /></AdminOnly>} />

        {/* Real 404 (noindex) — replaces the old soft-404 <Navigate to="/">. */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <LocationProvider>
        <BrowserRouter>
          {/* Per-route SEO for mapped public pages (central; before routes so head is set early). */}
          <RouteSeo />
          <SessionWatch />
          <ScrollManager />
          <AppRoutes />
          {/* Shared site footer + sitewide JSON-LD on every route (central layout). */}
          <Footer />
          <SiteJsonLd />
          {/* Fixed mobile bottom tab bar on every route (below md); desktop uses the top NavBar. */}
          <BottomTabBar />
          <PwaPrompts />
          {/* Batch 17F: the install sheets (steps, success, welcome); the Android app has no install. */}
          {!isNative() && <InstallSheets />}
          <BuyerComplianceGate />
          {isNative() && <Suspense fallback={null}><NativeShell /></Suspense>}
        </BrowserRouter>
        </LocationProvider>
      </AuthProvider>
    </LanguageProvider>
  )
}
