import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, moneyBoth } from '../../services/api.js';
import { SkeletonStats, SkeletonTable } from '../../components/Skeleton.jsx';

export default function AdminDashboard() {
  const [queues, setQueues] = useState({ deposits: [], withdrawals: [] });
  const [recon, setRecon] = useState(null);
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/queues'),
      api.get('/admin/reconciliation'),
      api.get('/admin/users')
    ]).then(([q, r, u]) => {
      setQueues(q); setRecon(r); setUsers(u.users);
    }).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-title">
        <h1>Operations overview</h1>
        <Link to="/admin/queues" className="btn btn-gold btn-sm">Review queues</Link>
      </div>

      {err && <div className="form-error" style={{ marginBottom: 20 }}>{err}</div>}
      {loading && !err && (
        <div role="status" aria-live="polite">
          <SkeletonStats count={4} />
          <div style={{ height: 22 }} />
          <SkeletonTable rows={5} cols={4} />
        </div>
      )}

      <div className="stat-strip">
        <div className="stat">
          <div className="stat-label">Pending deposits</div>
          <div className="stat-value">{queues.deposits.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Pending withdrawals</div>
          <div className="stat-value">{queues.withdrawals.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Registered users</div>
          <div className="stat-value">{users.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Total user cash (ledger)</div>
          <div className="stat-value">{recon ? moneyBoth(recon.totalUserCash) : '—'}</div>
        </div>
      </div>

      <div className="grid grid-2 mt-3">
        <div className="card">
          <div className="flex-between">
            <h3 style={{ margin: 0 }}>Pending deposits</h3>
            <Link to="/admin/queues" className="btn btn-outline btn-sm">Open queue</Link>
          </div>
          {queues.deposits.length === 0 ? (
            <div className="empty mt-2">Queue is clear.</div>
          ) : (
            <ul style={{ paddingLeft: 18, marginTop: 14 }}>
              {queues.deposits.slice(0, 5).map((d) => (
                <li key={d.id}>#{d.id} — {d.first_name} {d.last_name} — {moneyBoth(d.amount)} via {d.method}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="flex-between">
            <h3 style={{ margin: 0 }}>Ledger totals</h3>
            <Link to="/admin/ledger" className="btn btn-outline btn-sm">Full ledger</Link>
          </div>
          <div className="table-wrap mt-2" style={{ border: 'none' }}>
            <table>
              <thead><tr><th>Entry type</th><th>Dir.</th><th className="num">Count</th><th className="num">Total</th></tr></thead>
              <tbody>
                {recon?.byType?.map((r, i) => (
                  <tr key={i}>
                    <td>{r.type}</td>
                    <td>{r.direction}</td>
                    <td className="num">{r.count}</td>
                    <td className="num">{moneyBoth(r.total)}</td>
                  </tr>
                ))}
                {recon?.byType?.length === 0 && (
                  <tr><td colSpan={4} className="text-muted">No ledger entries yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

    </>
  );
}
