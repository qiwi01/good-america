import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money, fmtDate } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

// Performance chart from actual ledger history: running cash+invested value
// over time. Built from recorded entries only — no synthetic data.
function PerformanceChart({ transactions }) {
  if (!transactions.length) {
    return <div className="empty">Performance charts will appear once your account has recorded transactions.</div>;
  }
  const chronological = [...transactions].reverse();
  let running = 0;
  const points = chronological.map((t) => {
    running += t.direction === 'credit' ? Number(t.amount) : -Number(t.amount);
    return running;
  });
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = max - min || 1;
  const w = 720, h = 220, pad = 10;
  const coords = points.map((v, i) => {
    const x = pad + (i / Math.max(points.length - 1, 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', background: '#FBFCFD', border: '1px solid var(--line)', borderRadius: 8 }}>
        <polyline points={coords.join(' ')} fill="none" stroke="#C5A66A" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <p className="hint mt-1">
        Net recorded cash movement over {points.length} ledger {points.length === 1 ? 'entry' : 'entries'}.
        Based on recorded transactions only.
      </p>
    </div>
  );
}

const TYPE_LABELS = {
  deposit: 'Deposit', withdrawal: 'Withdrawal', investment_commitment: 'Investment',
  investment_maturity: 'Investment closed', distribution: 'Distribution', fee: 'Fee',
  realized_gain_loss: 'Realized P/L', adjustment: 'Adjustment'
};

export default function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [tx, setTx] = useState([]);
  const [notif, setNotif] = useState([]);
  const [err, setErr] = useState(null);

  const load = () => {
    Promise.all([
      api.get('/account/summary'),
      api.get('/account/transactions'),
      api.get('/support/notifications')
    ]).then(([s, t, n]) => {
      setSummary(s);
      setTx(t.transactions);
      setNotif(n.notifications.filter((x) => !x.read_at));
    }).catch((e) => setErr(e.message));
  };

  useEffect(load, []);

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Account summary</h1>
          <p className="text-muted mb-0">Welcome back, {user?.first_name}.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/portal/funding" className="btn btn-gold btn-sm">Fund account</Link>
          <Link to="/portal/portfolio" className="btn btn-outline btn-sm">Portfolio</Link>
        </div>
      </div>

      {err && <div className="form-error" style={{ marginBottom: 20 }}>{err}</div>}
      {!summary && !err && <div className="page-loading">Loading account…</div>}

      {summary && (
        <>
          <div className="stat-strip">
            <div className="stat">
              <div className="stat-label">Available cash</div>
              <div className="stat-value">{money(summary.cash)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Amount invested</div>
              <div className="stat-value">{money(summary.amountInvested)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Current value</div>
              <div className="stat-value">{money(summary.currentValue)}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Unrealized P/L</div>
              <div className="stat-value" style={{ color: Number(summary.unrealizedPnl) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {Number(summary.unrealizedPnl) >= 0 ? '+' : ''}{money(summary.unrealizedPnl)}
              </div>
            </div>
          </div>

          <div className="stat-strip mt-2">
            <div className="stat">
              <div className="stat-label">Realized P/L</div>
              <div className="stat-value" style={{ color: Number(summary.realizedPnl) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                {Number(summary.realizedPnl) >= 0 ? '+' : ''}{money(summary.realizedPnl)}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Pending deposits</div>
              <div className="stat-value">{summary.pending.deposits}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Pending withdrawals</div>
              <div className="stat-value">{summary.pending.withdrawals}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Open tickets</div>
              <div className="stat-value">{summary.pending.tickets}</div>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-2 mt-3">
        <div className="card">
          <h3>Portfolio performance</h3>
          <PerformanceChart transactions={tx} />
        </div>
        <div className="card">
          <h3>Positions</h3>
          {summary?.positions?.length ? (
            <div className="table-wrap" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr><th>Offering</th><th className="num">Principal</th><th className="num">Value</th><th className="num">Unrealized</th></tr>
                </thead>
                <tbody>
                  {summary.positions.map((p) => (
                    <tr key={p.id}>
                      <td>{p.offeringTitle}</td>
                      <td className="num">{money(p.principal)}</td>
                      <td className="num">{money(p.latestValue)}</td>
                      <td className="num" style={{ color: Number(p.unrealizedPnl) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                        {Number(p.unrealizedPnl) >= 0 ? '+' : ''}{money(p.unrealizedPnl)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              No active positions. <Link to="/investments">Browse offerings →</Link>
            </div>
          )}
          <p className="hint mt-1">
            Values are recorded valuations — estimates, not cash available for withdrawal.
          </p>
        </div>
      </div>

      <div className="grid grid-2 mt-3">
        <div className="card">
          <div className="flex-between">
            <h3 style={{ margin: 0 }}>Recent transactions</h3>
            <Link to="/portal/transactions" className="btn btn-outline btn-sm">View all</Link>
          </div>
          <div className="table-wrap mt-2" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr><th>Date</th><th>Type</th><th className="num">Amount</th><th>Status</th></tr>
              </thead>
              <tbody>
                {tx.slice(0, 6).map((t) => (
                  <tr key={t.id}>
                    <td>{fmtDate(t.createdAt)}</td>
                    <td>{TYPE_LABELS[t.type] || t.type}</td>
                    <td className="num" style={{ color: t.direction === 'credit' ? 'var(--success)' : 'var(--danger)' }}>
                      {t.direction === 'credit' ? '+' : '−'}{money(t.amount)}
                    </td>
                    <td><span className={`badge ${t.status === 'posted' ? 'badge-green' : 'badge-amber'}`}>{t.status}</span></td>
                  </tr>
                ))}
                {tx.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">No transactions yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="flex-between">
            <h3 style={{ margin: 0 }}>Notifications</h3>
            {notif.length > 0 && (
              <button className="btn btn-outline btn-sm" onClick={() => {
                api.post('/support/notifications/read').then(setNotif([]));
              }}>Mark all read</button>
            )}
          </div>
          {notif.length === 0 ? (
            <div className="empty mt-2">You're all caught up.</div>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: '16px 0 0' }}>
              {notif.slice(0, 8).map((n) => (
                <li key={n.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                  <strong style={{ color: 'var(--navy)' }}>{n.title}</strong>
                  <div className="text-muted" style={{ fontSize: '0.86rem' }}>{n.body}</div>
                  <div className="hint">{fmtDate(n.created_at)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="disclosure mt-3">
        <strong>How these numbers are produced.</strong> Cash balance, deposits, withdrawals and
        investments are computed from an append-only ledger of recorded transactions. Unrealized P/L
        is the difference between principal and the most recent recorded valuation. These figures are
        records — not projections or guarantees of future returns.
      </div>
    </>
  );
}

