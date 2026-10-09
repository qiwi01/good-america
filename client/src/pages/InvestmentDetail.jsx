import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api, money } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function Field({ label, children }) {
  if (!children) return null;
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--gold-dark)', fontWeight: 700, marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ whiteSpace: 'pre-wrap' }}>{children}</div>
    </div>
  );
}

export default function InvestmentDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [offering, setOffering] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    setMsg(null);
    api.get(`/investments/${slug}`)
      .then((d) => { setOffering(d.offering); setDocuments(d.documents); })
      .catch(() => setOffering(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const commit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!user) { navigate('/login'); return; }
    if (!user.email_verified_at) { setMsg({ err: 'Verify your email address before investing.' }); return; }
    setBusy(true);
    try {
      const data = await api.post(`/investments/${slug}/commit`, { amount });
      setMsg({ ok: `Investment of $${amount} recorded (position #${data.investment.id}). See your portfolio for details.` });
      setAmount('');
    } catch (err) {
      setMsg({ err: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="page-loading">Loading offering…</div>;
  if (!offering) {
    return (
      <div className="page-loading">
        This offering is not available. <Link to="/investments">View all offerings</Link>
      </div>
    );
  }

  const min = Number(offering.minimum_amount);
  return (
    <>
      <section className="hero" style={{ padding: '56px 0' }}>
        <div className="container">
          <span className="hero-eyebrow">Offering Information</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.4rem)' }}>{offering.title}</h1>
          <p className="lead">{offering.tagline}</p>
          {offering.operator_name && (
            <p className="hero-note">Operator: <strong style={{ color: '#C5A66A' }}>{offering.operator_name}</strong></p>
          )}
        </div>
      </section>

      <section className="section bg-white">
        <div className="container invest-layout">
          <div className="prose">
            <div className="disclosure" style={{ marginBottom: 26 }}>
              <strong>Risk disclosure.</strong> Investing involves risk, including the possible loss
              of your entire principal. Nothing on this page is a guarantee of returns. Read all
              offering documents before investing.
            </div>

            <h2>What this investment is</h2>
            <p>{offering.summary}</p>

            <h2>Investment strategy</h2>
            <p>{offering.strategy}</p>

            <div className="divider" />
            <Field label="Fees & expenses">{offering.fees}</Field>
            <Field label="How returns are determined">{offering.returns_text}</Field>
            <Field label="Risks">{offering.risks}</Field>
            <Field label="Term & holding period">{offering.term_text}</Field>
            <Field label="Withdrawals & exit">{offering.withdrawal_text}</Field>
            <Field label="Eligibility">{offering.eligibility_text}</Field>

            <h2>Documents</h2>
            {documents.length === 0 ? (
              <p className="text-muted">
                No documents have been published for this offering yet. Contact the firm to request
                available documentation before investing.
              </p>
            ) : (
              <ul>
                {documents.map((d) => (
                  <li key={d.id}>{d.title} <span className="text-muted">({d.kind})</span></li>
                ))}
              </ul>
            )}

            <div className="disclosure">
              <strong>Complaints & questions.</strong> Contact the firm through the{' '}
              <Link to="/contact">contact page</Link> to submit a question or complaint about an
              offering. Investor complaints are logged and reviewed by an authorized person.
            </div>
          </div>

          <aside>
            <div className="card" style={{ position: 'sticky', top: 96 }}>
              <h3 style={{ marginTop: 0 }}>Invest in this offering</h3>
              <p className="text-muted">
                Minimum: <strong>{min > 0 ? money(offering.minimum_amount) : 'No minimum'}</strong>
              </p>
              <form onSubmit={commit} className="form" style={{ maxWidth: 'none' }}>
                <div>
                  <label htmlFor="amt">Amount (USD)</label>
                  <input
                    id="amt" inputMode="decimal" placeholder="1000.00" value={amount}
                    onChange={(e) => setAmount(e.target.value)} required
                  />
                </div>
                {msg?.err && <div className="form-error">{msg.err}</div>}
                {msg?.ok && <div className="form-success">{msg.ok}</div>}
                <button className="btn btn-gold" disabled={busy} type="submit">
                  {busy ? 'Recording…' : user ? 'Invest now' : 'Log in to invest'}
                </button>
              </form>
              <p className="hint mt-1">
                Funds are drawn from your confirmed cash balance. A displayed valuation is not cash
                available for withdrawal.
              </p>
              {!user && (
                <p className="hint">
                  New here? <Link to="/register">Create an account</Link> first.
                </p>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}


