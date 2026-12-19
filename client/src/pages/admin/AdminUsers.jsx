import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, moneyBoth } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const ROLE_LABEL = {
  investor: 'Investor',
  mini_admin: 'Mini admin',
  compliance: 'Compliance',
  admin: 'Super admin'
};
const ASSIGNABLE = ['investor', 'mini_admin', 'compliance', 'admin'];

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [state, setState] = useState({});
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    return api.get('/admin/users')
      .then((d) => { setUsers(d.users || []); setState({}); })
      .catch((e) => setState({ err: e.message }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    try {
      await api.post(`/admin/users/${id}/status`, { status });
      load();
    } catch (err) { setState({ err: err.message }); }
  };

  const setRole = async (id, role) => {
    setState({});
    try {
      await api.post(`/admin/users/${id}/role`, { role });
      setState({ ok: `Role updated to ${ROLE_LABEL[role] || role}.` });
      load();
    } catch (err) { setState({ err: err.message }); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Users</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="text-muted">
            {loading ? 'Loading…' : `${users.length} account${users.length === 1 ? '' : 's'}`}
          </span>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}>Refresh</button>
        </div>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}
      {state.ok && <div className="form-success" style={{ marginBottom: 18 }}>{state.ok}</div>}

      <div className="disclosure" style={{ marginBottom: 18 }}>
        <strong>Roles.</strong> <strong>Super admin</strong> and <strong>compliance</strong> run the
        full console. A <strong>mini admin</strong> signs in at <code>/mini-admin</code>, can search
        one client at a time, and can review that client's deposits, withdrawals, investments and
        loans — never the full user list, never the ledger. Nobody can delete transaction or deposit
        history: the ledger is append-only.
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Verified</th>
              <th className="num">Cash balance</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: '16px 0' }}>
                  <span className="skeleton sk-line" />
                  <span className="skeleton sk-line" />
                  <span className="skeleton sk-line" />
                  <span className="skeleton sk-line" />
                </td>
              </tr>
            )}
            {users.map((u) => {
              const isMe = me && Number(me.id) === Number(u.id);
              return (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>
                    {u.first_name} {u.last_name}
                    {u.role === 'mini_admin' && (
                      <div><Link to="/mini-admin" className="hint">scoped console →</Link></div>
                    )}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    {isMe ? (
                      <span className="badge badge-navy">{ROLE_LABEL[u.role] || u.role}</span>
                    ) : (
                      <select
                        value={u.role}
                        onChange={(e) => setRole(u.id, e.target.value)}
                        aria-label={`Role for ${u.email}`}
                        style={{ minWidth: 132 }}
                      >
                        {ASSIGNABLE.map((r) => (
                          <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    {u.email_verified_at
                      ? <span className="badge badge-green">yes</span>
                      : <span className="badge badge-amber">no</span>}
                  </td>
                  <td className="num">{moneyBoth(u.cash_balance)}</td>
                  <td>
                    <span className={`badge ${u.status === 'active' ? 'badge-green' : 'badge-red'}`}>{u.status}</span>
                  </td>
                  <td>
                    {!isMe && u.role !== 'admin' && (
                      <button className="btn btn-outline btn-sm"
                        onClick={() => setStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}>
                        {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </>
  );
}
