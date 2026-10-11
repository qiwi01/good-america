import { useState, useEffect, useCallback } from 'react';
import { api, money, fmtDate } from '../services/api.js';
import { METHODS } from './ProjectionCalculator.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * The user's investments, shown above the plans.
 * Pending positions say "Pending activation" and earn nothing.
 * Live positions show interest growing every hour and can be topped up.
 * Refreshes on an interval so growth is visible without a manual reload.
 */
export default function ActiveInvestments() {
  const { user, loading: authLoading } = useAuth();
  const [positions, setPositions] = useState([]);
  const [pendingDeposits, setPendingDeposits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    // No session cookie for visitors: skip the authed endpoints entirely.
    // Firing them logged-out only produces 401 console noise.
    if (!user) {
      setPositions([]);
      setPendingDeposits([]);
      setLoading(false);
      return;
    }
    try {
      const [pos, dep] = await Promise.all([
        api.get('/api/investments/positions/all'),
        api.get('/api/funding/deposits').catch(() => ({ deposits: [] }))
      ]);
      setPositions(pos.positions || []);
      setPendingDeposits(
        (dep.deposits || []).filter((d) => d.status === 'pending')
      );
    } catch {
      /* signed-out visitors simply see nothing here */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return; // wait until /auth/me resolves
    load();
    // Logged-out visitors need no polling: there is nothing to refresh and
    // polling would only repeat unauthenticated requests every minute.
    if (!user) return;
    const id = setInterval(load, 60000); // every minute
    return () => clearInterval(id);
  }, [load, user, authLoading]);

  if (loading || (!positions.length && !pendingDeposits.length)) return null;

  return (
    <section className="active-investments">
      <div className="active-investments-head">
        <h2>Your investments</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      {notice && <div className="inline-notice is-pending">{notice}</div>}

      {pendingDeposits.length > 0 && (
        <div className="pending-deposits">
          {pendingDeposits.map((d) => (
            <div key={d.id} className="pending-deposit-row">
              <span className="inline-notice-dot" />
              <div>
                <strong>Deposit waiting for confirmation</strong>
                <span className="pending-deposit-meta">
                  {money(d.amount)} · {METHODS.find((m) => m.id === d.method)?.label || d.method}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="active-grid">
        {positions.map((p) => (
          <PositionCard key={p.id} position={p} onDone={(msg) => { setNotice(msg); load(); }} />
        ))}
      </div>
    </section>
  );
}

function PositionCard({ position: p, onDone }) {
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpMethod, setTopUpMethod] = useState('crypto');
  const [topUpRef, setTopUpRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const isLive = p.status === 'active';
  const isClosed = p.status === 'closed';

  async function submitTopUp() {
    const n = Number(topUpAmount);
    if (!n || n <= 0) {
      setErr('Enter an amount to add.');
      return;
    }
    if (topUpRef.trim().length < 4) {
      setErr('Enter the payment reference or transaction ID.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post(`/api/investments/positions/${p.id}/top-up`, {
        method: topUpMethod,
        reference: topUpRef.trim(),
        amount: n.toFixed(2)
      });
      setTopUpOpen(false);
      setTopUpAmount('');
      setTopUpRef('');
      onDone(`Added ${money(n)} to your ${p.offeringTitle} plan — waiting for confirmation.`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={'position-card' + (isLive ? ' is-live' : ' is-pending')}>
      <div className="position-head">
        <span className="position-plan">{p.offeringTitle}</span>
        {isLive ? (
          <span className="badge badge-live">Live</span>
        ) : isClosed ? (
          <span className="badge">Closed</span>
        ) : (
          <span className="badge badge-pending">Pending activation</span>
        )}
      </div>

      <div className="position-rows">
        <div className="position-row">
          <span>Principal</span>
          <strong>{money(p.principal)}</strong>
        </div>
        <div className="position-row is-accent">
          <span>Interest earned</span>
          <strong>{money(p.accrued)}</strong>
        </div>
        <div className="position-row is-total">
          <span>Current value</span>
          <strong>{money(p.currentValue)}</strong>
        </div>
        <div className="position-row">
          <span>Rate</span>
          <strong>{p.effectiveRate}</strong>
        </div>
        <div className="position-row">
          <span>Term</span>
          <strong>{p.termMonths} months</strong>
        </div>
        {isLive && p.lastAccrualAt && (
          <div className="position-row position-last">
            <span>Last accrual</span>
            <span>{fmtDate(p.lastAccrualAt)}</span>
          </div>
        )}
      </div>

      {!isLive && !isClosed && (
        <p className="position-note">
          Interest starts once an administrator activates this investment.
        </p>
      )}

      {isLive && p.projectedTotal && (
        <p className="position-note is-gold">
          Projected at the end of the term: {money(p.projectedTotal)}
        </p>
      )}

      {isLive && !isClosed && (
        <>
          <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => setTopUpOpen((v) => !v)}>
            {topUpOpen ? 'Close' : 'Add money to this plan'}
          </button>

          {topUpOpen && (
            <div className="topup-panel">
              <label className="field">
                <span className="field-label">Amount to add</span>
                <div className="amount-input">
                  <span className="amount-prefix">$</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={topUpAmount}
                    onChange={(e) => { setTopUpAmount(e.target.value); setErr(''); }}
                  />
                </div>
              </label>
              <label className="field">
                <span className="field-label">Payment method</span>
                <select value={topUpMethod} onChange={(e) => setTopUpMethod(e.target.value)}>
                  {/* Gift cards need the type + photo flow, which lives on the
                      main payment panel; card processing is unavailable. */}
                  {METHODS.filter((m) => m.id === 'venmo' || m.id === 'crypto').map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Payment reference or transaction ID</span>
                <input
                  type="text"
                  value={topUpRef}
                  onChange={(e) => { setTopUpRef(e.target.value); setErr(''); }}
                  placeholder={METHODS.find((m) => m.id === topUpMethod)?.placeholder}
                />
              </label>
              {err && <span className="field-error">{err}</span>}
              <button type="button" className="btn btn-gold btn-block" onClick={submitTopUp} disabled={busy}>
                {busy ? 'Sending…' : 'I have sent the money'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
