import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, money, fmtDate } from '../../services/api.js';

export default function Portfolio() {
  const [positions, setPositions] = useState([]);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api.get('/investments/positions/all')
      .then((d) => setPositions(d.positions))
      .catch((e) => setErr(e.message));
  }, []);

  const active = positions.filter((p) => p.status === 'active');
  const closed = positions.filter((p) => p.status === 'closed');
  const totals = positions.reduce(
    (acc, p) => ({
      principal: acc.principal + Number(p.principal),
      value: acc.value + Number(p.latest_value)
    }),
    { principal: 0, value: 0 }
  );

  return (
    <>
      <div className="page-title">
        <h1>Portfolio</h1>
        <Link to="/investments" className="btn btn-gold btn-sm">Browse offerings</Link>
      </div>

      <div className="stat-strip">
        <div className="stat">
          <div className="stat-label">Total principal</div>
          <div className="stat-value">{money(totals.principal.toFixed(2))}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Current value</div>
          <div className="stat-value">{money(totals.value.toFixed(2))}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Unrealized P/L</div>
          <div className="stat-value" style={{ color: totals.value - totals.principal >= 0 ? 'var(--success)' : 'var(--danger)' }}>
            {(totals.value - totals.principal >= 0 ? '+' : '')}{money((totals.value - totals.principal).toFixed(2))}
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">Positions</div>
          <div className="stat-value">{positions.length}</div>
        </div>
      </div>

      {err && <div className="form-error mt-3">{err}</div>}

      <div className="card mt-3">
        <h3>Active positions</h3>
        {active.length === 0 ? (
          <div className="empty">No active positions. <Link to="/investments">Browse offerings →</Link></div>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>Offering</th><th>Committed</th><th className="num">Principal</th>
                  <th className="num">Latest value</th><th className="num">Unrealized P/L</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {active.map((p) => (
                  <tr key={p.id}>
                    <td>{p.offering_title}</td>
                    <td>{fmtDate(p.committed_at)}</td>
                    <td className="num">{money(p.principal)}</td>
                    <td className="num">{money(p.latest_value)}</td>
                    <td className="num" style={{ color: Number(p.unrealized_pnl) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {Number(p.unrealized_pnl) >= 0 ? '+' : ''}{money(p.unrealized_pnl)}
                    </td>
                    <td><span className="badge badge-green">{p.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {closed.length > 0 && (
        <div className="card mt-2">
          <h3>Closed positions</h3>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr><th>Offering</th><th>Committed</th><th className="num">Principal</th><th className="num">Final value</th><th className="num">Result</th><th>Closed</th></tr>
              </thead>
              <tbody>
                {closed.map((p) => (
                  <tr key={p.id}>
                    <td>{p.offering_title}</td>
                    <td>{fmtDate(p.committed_at)}</td>
                    <td className="num">{money(p.principal)}</td>
                    <td className="num">{money(p.latest_value)}</td>
                    <td className="num" style={{ color: Number(p.unrealized_pnl) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {Number(p.unrealized_pnl) >= 0 ? '+' : ''}{money(p.unrealized_pnl)}
                    </td>
                    <td>{fmtDate(p.closed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="disclosure mt-3">
        <strong>Valuation notice.</strong> Values shown are the most recent recorded valuations for
        each position. They are estimates for reporting purposes and are not cash available for
        withdrawal until a position is closed. Returns are not guaranteed.
      </div>
    </>
  );
}
