import { Link } from 'react-router-dom';
import { money } from '../services/api.js';

// Plan minimums mirror server/src/db/seed.js. Built per render so every figure
// follows the country/currency selected in the navbar.
function categoryCards() {
  return [
    {
      num: '01',
      title: 'Starter — Energy & oil',
      to: '/investments',
      text: `Invest from ${money(100)} in energy and oil ventures that earn monthly dividends as production and fuel revenues come in. Earns 10% per month, compounding hourly.`
    },
    {
      num: '02',
      title: 'Growth — Real estate',
      to: '/investments',
      text: `Invest from ${money(1000)} in income-producing real estate. Your money earns dividends from tenant rent and property value gains — 12% per month, compounding hourly.`
    },
    {
      num: '03',
      title: 'Premier — Crypto mining',
      to: '/investments',
      text: `Invest from ${money(10000)} in cryptocurrency mining. Mining hardware generates digital coins that are converted into dividends — our highest rate, 15% per month.`
    },
    {
      num: '04',
      title: 'How the rates work',
      to: '/investments',
      text: 'The bigger the plan, the bigger the monthly rate — 10%, 12% or 15%. Interest compounds every hour and is paid as dividends over a term of 2 months to 3 years.'
    }
  ];
}

export default function Home() {
  const cards = categoryCards();
  return (
    <>
      {/* 1–2. Hero with visible investment entry point */}
      <section className="hero">
        <div className="container">
          <span className="hero-eyebrow">Legal Counsel · Investment</span>
          <h1>Clarity for Your Legal and Financial Decisions.</h1>
          <p className="lead">
            Three investment plans in real estate, energy &amp; oil, and crypto mining — with monthly
            rates up to 15% and interest that compounds every hour. Choose your plan, see exactly
            what you earn, and watch your investment grow.
          </p>
          <div className="hero-actions">
            <Link to="/investments" className="btn btn-gold">Explore Investment Opportunities</Link>
            <Link to="/portal/loans" className="btn btn-gold">Get a loan</Link>
            <Link to="/legal-services" className="btn btn-outline-light">View Legal Services</Link>
          </div>
        </div>
      </section>

      {/* 3. Investment categories */}
      <section className="section bg-white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Investment Plans</span>
            <h2>Three Simple Investment Plans</h2>
            <p>
              Pick your plan, enter any amount within its range, and choose a term from 2 months to
              3 years. The bigger the plan, the bigger the monthly rate — and interest compounds
              every hour.
            </p>
          </div>

          <div className="grid grid-4">
            {cards.map((c) => (
              <Link key={c.num} to={c.to} className="card card-link">
                <span className="card-num">{c.num}</span>
                <h3>{c.title}</h3>
                <p className="text-muted">{c.text}</p>
                <span className="text-gold" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  Learn more →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Legal services and attorneys */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Legal Services</span>
            <h2>Counsel Across Business, Real Estate and Investment Matters</h2>
            <p>
              The firm's practice areas focus on clear advice and careful documentation for
              individuals, families and businesses.
            </p>
          </div>
          <div className="grid grid-3">
            {[
              ['Business & corporate law', 'Entity formation, governance, contracts and commercial agreements structured to hold up over time.'],
              ['Real estate transactions', 'Purchase, sale, financing and lease matters for residential and commercial property.'],
              ['Investment & securities review', 'Attorney review of investment agreements, private fund documents and related disclosures where qualified.'],
              ['Estate & asset planning', 'Wills, trusts and succession planning designed around your family and business goals.'],
              ['Contract disputes', 'Negotiation, demand, mediation and litigation of commercial and contract disputes.'],
              ['Immigration & personal counsel', 'Individual immigration matters and personal legal guidance through complex decisions.']
            ].map(([title, text]) => (
              <div key={title} className="card">
                <h3>{title}</h3>
                <p className="text-muted mb-0">{text}</p>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <Link to="/legal-services" className="btn btn-navy">All practice areas</Link>{' '}
            <Link to="/attorneys" className="btn btn-outline">Meet the attorneys</Link>
          </div>
        </div>
      </section>

      {/* 5. How the investment process works */}
      <section className="section bg-white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">How It Works</span>
            <h2>The Investment Process, Start to Finish</h2>
            <p>Choose your plan, see your outcome, then invest in a few simple steps.</p>
          </div>
          <div className="steps">
            <div className="step">
              <h3>Choose a plan</h3>
              <p className="text-muted">Pick Starter, Growth or Premier and enter any amount within the plan's range.</p>
            </div>
            <div className="step">
              <h3>Set your term</h3>
              <p className="text-muted">Choose anywhere from 2 months to 3 years and see exactly what you earn.</p>
            </div>
            <div className="step">
              <h3>Create your account &amp; pay</h3>
              <p className="text-muted">Register, secure your account, then send your payment through your preferred method.</p>
            </div>
            <div className="step">
              <h3>Watch it grow</h3>
              <p className="text-muted">Your investment is confirmed, goes live, and interest is added every hour.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Plan rates */}
      <section className="section bg-navy">
        <div className="container">
          <div className="grid grid-2">
            <div>
              <span className="text-gold" style={{ letterSpacing: '0.24em', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700 }}>
                Three Plans
              </span>
              <h2 style={{ color: '#fff' }}>The More You Invest, The More You Earn</h2>
              <p style={{ color: '#C6CFDA' }}>
                Larger plans carry larger monthly rates — 10%, 12% or 15% — paid out as dividends.
                Interest compounds hourly, so your balance grows all on its own over a term of up
                to 3 years.
              </p>
              <div className="hero-actions" style={{ marginTop: 10 }}>
                <Link to="/investments" className="btn btn-gold">Explore Investment Opportunities</Link>
                <Link to="/faqs" className="btn btn-outline-light">Investor FAQs</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Insights / FAQ teasers */}
      <section className="section">
        <div className="container">
          <div className="grid grid-2">
            <div className="card">
              <span className="card-num">Insights</span>
              <h3>Educational articles & firm news</h3>
              <p className="text-muted">Plain-language explainers on legal topics and investment structures.</p>
              <Link to="/insights" className="btn btn-outline btn-sm">Browse insights</Link>
            </div>
            <div className="card">
              <span className="card-num">FAQ</span>
              <h3>Questions, answered</h3>
              <p className="text-muted">Common questions about accounts, funding, withdrawals and disclosures.</p>
              <Link to="/faqs" className="btn btn-outline btn-sm">Read FAQs</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7.5 Loan offer */}
      <section className="section bg-white">
        <div className="container flex-between">
          <div>
            <span className="eyebrow">Client Financing</span>
            <h2 className="mt-0">Need a loan?</h2>
            <p className="text-muted mb-0">
              Qualified clients can get a pre-approved loan from {money(500)} to {money(10000)}. Verify your ID, add your
              bank details, and the funds are credited to your wallet once the minimum balance is met.
            </p>
          </div>
          <Link to="/portal/loans" className="btn btn-gold">Get a loan</Link>
        </div>
      </section>

      {/* 8. Contact CTA */}
      <section className="section-tight bg-white">
        <div className="container flex-between">
          <div>
            <h2 className="mt-0">Questions? Talk to us.</h2>
            <p className="text-muted mb-0">
              Book a consultation or send a message — the firm responds during business hours.
            </p>
          </div>
          <Link to="/contact" className="btn btn-navy">Contact the firm</Link>
        </div>
      </section>
    </>
  );
}

