import { useState, useEffect, useCallback } from 'react';
import { api, money, fmtDate } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PaymentPanel from './PaymentPanel.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';
import { parseAmount } from '../lib/currency.js';

/**
 * The user's investments, shown above the plans.
 * Pending positions say "Pending activation" and earn nothing.
 * Live positions show interest growing every hour and can be topped up.
 * Refreshes on an interval so growth is visible without a manual reload.
 */
export default function ActiveInvestments() {
  const { user, loading: authLoading } = useAuth();
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    // No session cookie for visitors: skip the authed endpoints entirely.
    // Firing them logged-out only produces 401 console noise.
    if (!user) {
      setPositions([]);
      setLoading(false);
      return;
    }
    try {
      const pos = await api.get('/api/investments/positions/all');
      setPositions(pos.positions || []);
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

  // Keep the notice visible long enough for the user to read it.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 20000);
    return () => clearTimeout(t);
  }, [notice]);

  if (loading || !positions.length) return null;

  return (
    <section className="active-investments">
      <div className="active-investments-head">
        <div>
          <span className="eyebrow">Your portfolio</span>
          <h2>Your investments</h2>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={load}>
          Refresh
        </button>
      </div>

      {notice && (
        <div className="inline-notice is-ok" role="status">
          <span className="inline-notice-dot" />
          <span>{notice}</span>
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
  const { currencyMeta } = useCurrency();
  const [payOpen, setPayOpen] = useState(false);
  // What the visitor typed (selected currency) and its USD ledger value.
  const [topUpText, setTopUpText] = useState('');

  const isLive = p.status === 'active';
  const isClosed = p.status === 'closed';

  const topUpAmount = parseAmount(topUpText);
  const topUpNum = Number(topUpAmount);
  const topUpValid = topUpText !== '' && Number.isFinite(topUpNum) && topUpNum > 0;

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

      {!isClosed && (
        <>
          <div className="increase-box">
            <label className="field">
              <span className="field-label">Amount to add</span>
              <div className="amount-input">
                <span className="amount-prefix">{currencyMeta.symbol}</span>
                <input
                  inputMode="decimal"
                  placeholder="0"
                  value={topUpText}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                    setTopUpText(cleaned);
                  }}
                />
              </div>
            </label>
            <button
              type="button"
              className="btn btn-gold btn-lg btn-block increase-btn"
              onClick={() => setPayOpen(true)}
              disabled={!topUpValid}
            >
              Increase investment
            </button>
          </div>

          {payOpen && (
            <div className="pay-modal" role="dialog" aria-modal="true">
              <div className="pay-modal-backdrop" onClick={() => setPayOpen(false)} />
              <div className="pay-modal-body">
                <PaymentPanel
                  amount={topUpAmount}
                  targetId={p.id}
                  onClose={() => setPayOpen(false)}
                  onSubmitted={() => {
                    setPayOpen(false);
                    setTopUpText('');
                    onDone(`Added ${money(topUpNum)} to your ${p.offeringTitle} plan — waiting for confirmation.`);
                  }}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
