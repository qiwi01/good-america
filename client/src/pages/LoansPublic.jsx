import { Link } from 'react-router-dom';
import { money } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

// Mirrors LOAN_OFFERS in server/src/routes/loans.js. Shown per render so the
// figures follow the currency selected in the navbar.
const TIERS = [
  { id: 'tier_1', min: 500, max: 5000, minDeposit: 250 },
  { id: 'tier_2', min: 5001, max: 10000, minDeposit: 500 }
];

/**
 * Public loan information page.
 *
 * The navbar's "Get a loan" used to point straight at /portal/loans, which is
 * behind the sign-in wall — visitors got bounced to the login form and never
 * saw the offer. This page is public; applying still happens in the portal.
 */
export default function LoansPublic() {
  const { user } = useAuth();
  const applyTo = user ? '/portal/loans' : '/login?next=%2Fportal%2Floans';

  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Client financing</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>
            A pre-approved loan, handled in your own portal.
          </h1>
          <p className="lead">
            Two loan tiers between {money(500)} and {money(10000)}. Verify your identity, add your
            bank details, and the funds are credited to your wallet once the minimum balance is met.
          </p>
          <div className="hero-actions">
            <Link to={applyTo} className="btn btn-gold">
              {user ? 'Open my loan page' : 'Sign in to apply'}
            </Link>
            {!user && <Link to="/register" className="btn btn-outline-light">Create an account</Link>}
            <Link to="/faqs" className="btn btn-outline-light">Loan FAQs</Link>
          </div>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Loan offers</span>
            <h2>Two tiers, one process</h2>
            <p>
              Your pre-approved figure within the tier is fixed for your account. There is no
              application fee.
            </p>
          </div>
          <div className="grid grid-2">
            {TIERS.map((t) => (
              <div key={t.id} className="card">
                <span className="card-num">Loan offer</span>
                <h3>{money(t.min)} – {money(t.max)}</h3>
                <p className="text-muted">
                  Minimum wallet balance required before processing:{' '}
                  <strong>{money(t.minDeposit)}</strong>. Your pre-approved amount is issued on
                  request and stays fixed for your account.
                </p>
                <Link to={applyTo} className="btn btn-gold mt-2">
                  {user ? 'Get preapproved' : 'Sign in to get preapproved'}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How it works</span>
            <h2>Four steps from request to credit</h2>
          </div>
          <div className="steps">
            <div className="step">
              <h3>Create your account</h3>
              <p className="text-muted">Loans are only offered to clients, so an account is required to apply.</p>
            </div>
            <div className="step">
              <h3>Get preapproved</h3>
              <p className="text-muted">Choose a tier and your pre-approved amount is issued immediately.</p>
            </div>
            <div className="step">
              <h3>Verify your ID</h3>
              <p className="text-muted">Upload a photo of your ID card; an administrator reviews it.</p>
            </div>
            <div className="step">
              <h3>Add bank details</h3>
              <p className="text-muted">Once verified, add your bank account and the funds are credited to your wallet.</p>
            </div>
          </div>
          <div className="mt-3">
            <Link to={applyTo} className="btn btn-navy">
              {user ? 'Go to my loan page' : 'Start with an account'}
            </Link>{' '}
            <Link to="/contact" className="btn btn-outline">Ask a question</Link>
          </div>
        </div>
      </section>
    </>
  );
}
