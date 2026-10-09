import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

const CATEGORY_CARDS = [
  {
    num: '01',
    title: 'Real estate',
    to: '/investments/real-estate-portfolio',
    text: 'Understand property ownership, rental income, valuation, liquidity, fees and risks before any capital is committed.'
  },
  {
    num: '02',
    title: 'Private funds',
    to: '/investments/private-funds',
    text: 'Explore fund structures, the investment manager, underlying assets, eligibility, holding periods and possible loss of capital.'
  },
  {
    num: '03',
    title: 'Retirement & employee plans',
    to: '/investments/retirement-plans',
    text: 'Learn how 401(k) plans, employer matching, vesting and investment choices work — generally employer-sponsored arrangements.'
  },
  {
    num: '04',
    title: 'Legal support for investors',
    to: '/investments/legal-support-for-investors',
    text: 'Review investment agreements, business formation, real estate transactions and securities-related legal work where qualified.'
  }
];

export default function Home() {
  const [offerings, setOfferings] = useState([]);

  useEffect(() => {
    api.get('/investments').then((d) => setOfferings(d.offerings)).catch(() => setOfferings([]));
  }, []);

  return (
    <>
      {/* 1–2. Hero with visible investment entry point */}
      <section className="hero">
        <div className="container">
          <span className="hero-eyebrow">Legal Counsel · Investment Education</span>
          <h1>Clarity for Your Legal and Financial Decisions.</h1>
          <p className="lead">
            Explore legal services, understand investment structures, and access transparent
            information about the opportunities offered by properly identified and authorized entities.
          </p>
          <div className="hero-actions">
            <Link to="/investments" className="btn btn-gold">Explore Investment Opportunities</Link>
            <Link to="/legal-services" className="btn btn-outline-light">View Legal Services</Link>
          </div>
          <p className="hero-note">
            Investment availability and eligibility depend on the actual offering. Investments are not
            deposits, are not bank guaranteed, and may lose value.
          </p>
        </div>
      </section>

      {/* 3. Investment categories */}
      <section className="section bg-white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Investment Resources</span>
            <h2>Explore Our Investment Resources</h2>
            <p>
              Educational summaries of how each investment category works, what it costs, what can go
              wrong, and who is eligible. Specific offerings are published only when documentation exists.
            </p>
          </div>

          <div className="grid grid-4">
            {CATEGORY_CARDS.map((c) => (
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

          {offerings.length > 0 && (
            <div className="disclosure mt-3">
              <strong>Current offerings.</strong> {offerings.length} offering
              {offerings.length > 1 ? 's are' : ' is'} published. Each offering page identifies the
              operator, fees, risks, terms and eligibility before you commit any capital.{' '}
              <Link to="/investments">Review all offerings →</Link>
            </div>
          )}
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
            <p>A transparent, documented path from education to participation — with review steps at every stage.</p>
          </div>
          <div className="steps">
            <div className="step">
              <h3>Learn & review</h3>
              <p className="text-muted">Read the offering, operator, fees, risks and eligibility. Ask questions before committing.</p>
            </div>
            <div className="step">
              <h3>Create your account</h3>
              <p className="text-muted">Register, verify your email, and secure your account with two-factor authentication.</p>
            </div>
            <div className="step">
              <h3>Fund & invest</h3>
              <p className="text-muted">Fund your account through an approved method. Deposits are credited after confirmation.</p>
            </div>
            <div className="step">
              <h3>Track your records</h3>
              <p className="text-muted">Monitor positions, valuations, statements and complete transaction history in your portal.</p>
            </div>
          </div>
          <div className="disclosure mt-3">
            <strong>Important.</strong> Every figure in your portal is derived from recorded ledger
            transactions and valuations. Displayed valuations are estimates and are not cash available
            for withdrawal until an investment is liquidated. Past performance does not guarantee
            future results.
          </div>
        </div>
      </section>

      {/* 6. Disclosures and operator information */}
      <section className="section bg-navy">
        <div className="container">
          <div className="grid grid-2">
            <div>
              <span className="text-gold" style={{ letterSpacing: '0.24em', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700 }}>
                Disclosures
              </span>
              <h2 style={{ color: '#fff' }}>Risk & Operator Disclosures</h2>
              <p style={{ color: '#C6CFDA' }}>
                Each offering identifies the legal entity operating it, how returns are calculated, what
                fees apply, when withdrawals are permitted, and what can go wrong — including the risk
                of losing your entire investment.
              </p>
              <div className="hero-actions" style={{ marginTop: 10 }}>
                <Link to="/disclosures" className="btn btn-gold">Read full disclosures</Link>
                <Link to="/faqs" className="btn btn-outline-light">Investor FAQs</Link>
              </div>
            </div>
            <div className="disclosure-dark">
              <strong style={{ color: '#C5A66A' }}>Before you invest:</strong>
              <ul style={{ margin: '10px 0 0', paddingLeft: 20, lineHeight: 1.9 }}>
                <li>Confirm the operator's full legal name and details.</li>
                <li>Read the offering documents and fee schedule.</li>
                <li>Understand how returns are calculated and whether they are variable.</li>
                <li>Know the risks, including loss of principal and limited liquidity.</li>
                <li>Keep copies of all documents and communications.</li>
              </ul>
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

