import { useEffect, useState } from 'react';
import { api, money, fmtDate } from '../../services/api.js';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [state, setState] = useState({});

  const load = () => api.get('/admin/users').then((d) => setUsers(d.users)).catch((e) => setState({ err: e.message }));
  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    try {
      await api.post(`/admin/users/${id}/status`, { status });
      load();
    } catch (err) { setState({ err: err.message }); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Users</h1>
        <span className="text-muted">{users.length} accounts</span>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Verified</th>
              <th className="num">Cash balance</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.first_name} {u.last_name}</td>
                <td>{u.email}</td>
                <td><span className="badge badge-navy">{u.role}</span></td>
                <td>
                  {u.email_verified_at
                    ? <span className="badge badge-green">yes</span>
                    : <span className="badge badge-amber">no</span>}
                </td>
                <td className="num">{money(u.cash_balance)}</td>
                <td>
                  <span className={`badge ${u.status === 'active' ? 'badge-green' : 'badge-red'}`}>{u.status}</span>
                </td>
                <td>
                  {u.role !== 'admin' && (
                    <button className="btn btn-outline btn-sm"
                      onClick={() => setStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}>
                      {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="disclosure mt-3">
        <strong>Note.</strong> Suspending a user blocks login but never alters their financial
        records — ledger history is append-only and unaffected by account status.
      </div>
    </>
  );
}
