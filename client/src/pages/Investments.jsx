import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money } from '../services/api.js';

const CATEGORY_META = {
  real_estate: { num: '01', label: 'Real estate' },
  private_funds: { num: '02', label: 'Private funds' },
  retirement: { num: '03', label: 'Retirement & employee plans' },
  legal_support: { num: '04', label: 'Legal support' }
};

export default function Investments() {
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/investments')
      .then((d) => setOfferings(d.offerings))
      .catch(() => setOfferings([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero" style={{ padding: '64px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Investment Resources</span>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.6vw, 2.6rem)' }}>
            Understand Every Investment Before You Commit.
          </h1>
          <p className="lead">
            Detailed information on each investment category: how it works, who operates it, what it
            costs, how returns are calculated, and the risks — including loss of principal.
          </p>
        </div>
      </section>

      <section className="section bg-white">
        <div className="container">
          <div className="disclosure" style={{ marginBottom: 34 }}>
            <strong>Risk warning.</strong> Investments are not deposits and are not bank guaranteed.
            You may lose some or all of the amount you invest. Returns are variable unless a document
            states otherwise. Read the full offering documentation before investing.
          </div>

          {loading && <div className="empty">Loading offerings…</div>}
          {!loading && offerings.length === 0 && (
            <div className="empty">
              No offerings are published at this time. Check back soon, or{' '}
              <Link to="/contact">contact the firm</Link> with questions.
            </div>
          )}

          <div className="grid grid-2">
            {offerings.map((o) => {
              const meta = CATEGORY_META[o.category] || { num: '00', label: o.category };
              return (
                <Link key={o.id} to={`/investments/${o.slug}`} className="card card-link">
                  <span className="card-num">{meta.num} — {meta.label}</span>
                  <h3>{o.title}</h3>
                  <p className="text-gold" style={{ fontWeight: 600, fontSize: '0.9rem' }}>{o.tagline}</p>
                  <p className="text-muted">{o.summary}</p>
                  <div className="flex-between">
                    <span className="badge badge-navy">
                      Min. {Number(o.minimum_amount) > 0 ? money(o.minimum_amount) : 'None'}
                    </span>
                    <span className="badge badge-gold">Full disclosure →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid grid-3">
          <div className="card">
            <h3>Who operates each offering?</h3>
            <p className="text-muted mb-0">
              Every offering page names the legal entity responsible for the investment. The law
              firm's role, if any, is described separately from the operator's role.
            </p>
          </div>
          <div className="card">
            <h3>How are returns calculated?</h3>
            <p className="text-muted mb-0">
              Each offering explains its return methodology — and whether outcomes are variable,
              estimated or uncertain. No return is promised unless a document explicitly guarantees it.
            </p>
          </div>
          <div className="card">
            <h3>What can go wrong?</h3>
            <p className="text-muted mb-0">
              Risks are listed on every offering: loss of principal, illiquidity, fees that reduce
              returns, and the possibility that you cannot withdraw on your preferred schedule.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
