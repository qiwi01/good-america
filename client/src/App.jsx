import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { useCurrency } from './context/CurrencyContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import PortalLayout from './layouts/PortalLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import MiniAdminLayout from './layouts/MiniAdminLayout.jsx';

import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import LegalServices from './pages/LegalServices.jsx';
import Attorneys from './pages/Attorneys.jsx';
import Investments from './pages/Investments.jsx';
import Insights from './pages/Insights.jsx';
import Faqs from './pages/Faqs.jsx';
import Contact from './pages/Contact.jsx';
import LoansPublic from './pages/LoansPublic.jsx';
import Privacy from './pages/Privacy.jsx';
import Terms from './pages/Terms.jsx';
import Disclosures from './pages/Disclosures.jsx';

import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import VerifyEmail from './pages/auth/VerifyEmail.jsx';
import ForgotPassword from './pages/auth/ForgotPassword.jsx';
import ResetPassword from './pages/auth/ResetPassword.jsx';

import Dashboard from './pages/portal/Dashboard.jsx';
import Funding from './pages/portal/Funding.jsx';
import Loans from './pages/portal/Loans.jsx';
import Portfolio from './pages/portal/Portfolio.jsx';
import Transactions from './pages/portal/Transactions.jsx';
import Support from './pages/portal/Support.jsx';
import Account from './pages/portal/Account.jsx';

import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminQueues from './pages/admin/AdminQueues.jsx';
import AdminLoans from './pages/admin/AdminLoans.jsx';
import AdminOfferings from './pages/admin/AdminOfferings.jsx';
import AdminInvestments from './pages/admin/AdminInvestments.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminLedger from './pages/admin/AdminLedger.jsx';

import MiniSearch from './pages/mini/MiniSearch.jsx';
import MiniUser from './pages/mini/MiniUser.jsx';
import { PageLoading } from './components/Skeleton.jsx';

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoading label="Checking your session…" />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    // A mini admin has no business in the full console — send them to the
    // scoped search screen instead of the marketing home page.
    return <Navigate to={user.role === 'mini_admin' ? '/mini-admin' : '/'} replace />;
  }
  return children;
}

// Reset scroll to the top whenever the route changes, so each page starts at
// the top instead of keeping the previous scroll position.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  const { currency } = useCurrency();
  return (
    <>
      <ScrollToTop />
      {/* Keyed on the chosen currency only: a live-rate refresh must never
          remount the tree (that made every page fetch its data twice). */}
      <Routes key={currency}>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/legal-services" element={<LegalServices />} />
        <Route path="/attorneys" element={<Attorneys />} />
        <Route path="/investments" element={<Investments />} />
        {/* The 3 plans and their calculator live inline on /investments now;
            any legacy /investments/:slug link just returns to the plans page. */}
        <Route path="/investments/:slug" element={<Navigate to="/investments" replace />} />
        <Route path="/loans" element={<LoansPublic />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/faqs" element={<Faqs />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/disclosures" element={<Disclosures />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      <Route path="/portal" element={<Protected><PortalLayout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="funding" element={<Funding />} />
        <Route path="loans" element={<Loans />} />
        <Route path="portfolio" element={<Portfolio />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="support" element={<Support />} />
        <Route path="account" element={<Account />} />
      </Route>

      <Route path="/admin" element={<Protected roles={['admin', 'compliance']}><AdminLayout /></Protected>}>
        <Route index element={<AdminDashboard />} />
        <Route path="queues" element={<AdminQueues />} />
        <Route path="loans" element={<AdminLoans />} />
        <Route path="offerings" element={<AdminOfferings />} />
        <Route path="investments" element={<AdminInvestments />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="ledger" element={<AdminLedger />} />
      </Route>

      {/* Scoped console: search one client, then work inside that account only.
          Super admins can open it too (e.g. to help a client from the same
          screens), but they keep the full /admin console. */}
      <Route
        path="/mini-admin"
        element={<Protected roles={['mini_admin', 'admin', 'compliance']}><MiniAdminLayout /></Protected>}
      >
        <Route index element={<MiniSearch />} />
        <Route path="users/:id" element={<MiniUser />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
