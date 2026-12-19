import { useEffect, useState } from 'react';
import { api, moneyBoth, fmtDate } from '../../services/api.js';
import { SkeletonTable } from '../../components/Skeleton.jsx';

export default function AdminLedger() {
  const [ledger, setLedger] = useState([]);
  const [audit, setAudit] = useState([]);
  const [tab, setTab] = useState('ledger');
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/admin/ledger'), api.get('/admin/audit')])
      .then(([l, a]) => { setLedger(l.entries); setAudit(a.logs); })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-title">
        <h1>Ledger & audit</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`btn btn-sm ${tab === 'ledger' ? 'btn-navy' : 'btn-outline'}`} onClick={() => setTab('ledger')}>
            Ledger entries
          </button>
          <button className={`btn btn-sm ${tab === 'audit' ? 'btn-navy' : 'btn-outline'}`} onClick={() => setTab('audit')}>
            Audit log
          </button>
        </div>
      </div>

      {err && <div className="form-error" style={{ marginBottom: 18 }}>{err}</div>}
      {loading && !err && <SkeletonTable rows={8} cols={6} />}

      {tab === 'ledger' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>User</th><th>Type</th><th>Dir.</th><th className="num">Amount</th>
                <th>Reference</th><th>Memo</th><th>Recorded</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td>{e.email}</td>
                  <td>{e.type}</td>
                  <td>
                    <span className={`badge ${e.direction === 'credit' ? 'badge-green' : 'badge-red'}`}>
                      {e.direction}
                    </span>
                  </td>
                  <td className="num">{moneyBoth(e.amount)}</td>
                  <td className="text-muted">{e.reference || '—'}</td>
                  <td>{e.memo || '—'}</td>
                  <td>{fmtDate(e.created_at)}</td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr><td colSpan={8} className="text-muted" style={{ textAlign: 'center', padding: 26 }}>
                  The ledger is empty.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Actor</th><th>Action</th><th>Entity</th><th>Detail</th><th>IP</th><th>Time</th></tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a.id}>
                  <td>{a.id}</td>
                  <td>{a.actor_email || 'system'}</td>
                  <td>{a.action}</td>
                  <td>{a.entity ? `${a.entity}#${a.entity_id || ''}` : '—'}</td>
                  <td className="text-muted" style={{ maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {a.detail ? JSON.stringify(a.detail) : '—'}
                  </td>
                  <td>{a.ip}</td>
                  <td>{fmtDate(a.created_at)}</td>
                </tr>
              ))}
              {audit.length === 0 && (
                <tr><td colSpan={7} className="text-muted" style={{ textAlign: 'center', padding: 26 }}>
                  No audit entries yet.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

    </>
  );
}
