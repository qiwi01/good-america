import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../services/api.js';
import ProjectionCalculator from '../components/ProjectionCalculator.jsx';
import ActiveInvestments from '../components/ActiveInvestments.jsx';

export default function Investments() {
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);
  // Which plan the cards highlight; also seeds the calculator's open selection.
  const [selectedPlan, setSelectedPlan] = useState('');

  useEffect(() => {
    api.get('/investments')
      // The API returns { plans: [...] } (camelCase), not { offerings }.
      .then((d) => setOfferings(d.plans || []))
      .catch(() => setOfferings([]))
      .finally(() => setLoading(false));
  }, []);

  // Normalise into the shape the calculator expects. The catalog already
  // speaks camelCase and ships `rate` as a percentage (e.g. "16.00"), so we
  // pass it through without dividing again.
  const plans = offerings.map((o) => ({
    id: o.id,
    slug: o.slug,
    title: o.title,
    tagline: o.tagline,
    summary: o.summary,
    minAmount: Number(o.minAmount || 0),
    maxAmount: o.maxAmount ? Number(o.maxAmount) : null,
    rate: Number(o.rate || 0),
    minTermMonths: o.minTermMonths || 2,
    maxTermMonths: o.maxTermMonths || 60
  }));

  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Investment Plans</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>
            Three plans. The more you invest, the more you earn.
          </h1>
          <p className="lead">
            Choose a plan, enter any amount within its range, and pick a term from 2 months to 5
            years. Bigger plans carry bigger rates, and longer terms earn more.
          </p>
        </div>
      </section>

      {/* The user's own investments sit above the plans. */}
      <ActiveInvestments />

      <section className="section bg-white">
        <div className="container">
          {loading && <div className="empty">Loading plans…</div>}

          {!loading && plans.length === 0 && (
            <div className="empty">
              No plans are published at this time. Check back soon, or{' '}
              <Link to="/contact">contact the firm</Link> with questions.
            </div>
          )}

          {plans.length > 0 && (
            <>
              <div className="calc-wrap" id="outcome-calculator">
                <ProjectionCalculator plans={plans} selectedPlan={selectedPlan} onSelectPlan={setSelectedPlan} />
              </div>

              <h2 className="plans-heading">Choose your plan</h2>
              <p className="plans-sub">
                Three tiers. The more you invest, the bigger the rate — and the longer you hold,
                the more you earn.
              </p>
              <div className="plan-cards">
                {plans.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className={'plan-card' + (i === plans.length - 1 ? ' is-top' : '')}
                    onClick={() => {
                      const el = document.getElementById('outcome-calculator');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    <span className="plan-card-rank">0{i + 1}</span>
                    <h3>{p.title}</h3>
                    <p className="plan-card-rate">{p.rate.toFixed(0)}%</p>
                    <p className="plan-card-rate-label">base annual rate</p>
                    <p className="plan-card-band">
                      {money(p.minAmount)} – {p.maxAmount ? money(p.maxAmount) : 'no limit'}
                    </p>
                    <span className="plan-card-term">{p.minTermMonths}–{p.maxTermMonths} months</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container grid grid-3">
          <div className="card">
            <h3>How the rates work</h3>
            <p className="text-muted mb-0">
              Each plan has a base annual rate. Larger plans carry higher rates, and every extra
              year you hold adds to your effective rate.
            </p>
          </div>
          <div className="card">
            <h3>How your outcome is calculated</h3>
            <p className="text-muted mb-0">
              Interest compounds hourly, so your balance grows every hour the investment is live.
              The calculator shows the total at the end of your chosen term.
            </p>
          </div>
          <div className="card">
            <h3>Adding more later</h3>
            <p className="text-muted mb-0">
              Once your investment is live you can add more money to the same plan at any time,
              and the new amount starts earning straight away.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

