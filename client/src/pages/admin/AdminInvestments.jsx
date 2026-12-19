import { useEffect, useState } from 'react';
import { api, moneyBoth, fmtDate } from '../../services/api.js';
import { SkeletonTable } from '../../components/Skeleton.jsx';

export default function AdminInvestments() {
  const [rows, setRows] = useState([]);
  const [modal, setModal] = useState(null); // {id, kind: 'valuation'|'close', value: ''}
  const [state, setState] = useState({});
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    return api.get('/admin/investments')
      .then((d) => setRows(d.investments || []))
      .catch((e) => setState({ err: e.message }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      await api.post(`/admin/investments/${modal.id}/${modal.kind === 'close' ? 'close' : 'valuation'}`,
        { value: modal.value });
      setModal(null);
      setState({ ok: modal.kind === 'close' ? 'Investment closed and proceeds credited.' : 'Valuation recorded.' });
      load();
    } catch (err) { setState({ busy: false, err: err.message }); }
  };

  // Mark a pending position live so it starts earning hourly interest.
  const goLive = async (id) => {
    setState({ busy: `go-live-${id}` });
    try {
      await api.post(`/admin/investments/${id}/go-live`);
      setState({ ok: `Investment #${id} is now live and earning.` });
      load();
    } catch (err) { setState({ err: err.message }); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Investments & valuations</h1>
        <span className="text-muted">{rows.length} total positions</span>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}
      {loading && !state.err && <SkeletonTable rows={6} cols={6} />}
      {state.ok && <div className="form-success" style={{ marginBottom: 18 }}>{state.ok}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Investor</th><th>Offering</th><th className="num">Principal</th>
              <th className="num">Latest value</th><th>Status</th><th>Committed</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.first_name} {r.last_name}<div className="hint">{r.email}</div></td>
                <td>{r.offering_title}</td>
                <td className="num">{moneyBoth(r.principal)}</td>
                <td className="num">{moneyBoth(r.latest_value)}</td>
                <td><span className={`badge ${r.status === 'active' ? 'badge-green' : r.status === 'pending' ? 'badge-amber' : 'badge-navy'}`}>{r.status}</span></td>
                <td>{fmtDate(r.committed_at)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {r.status === 'pending' && (
                    <button className="btn btn-gold btn-sm" disabled={state.busy}
                      onClick={() => goLive(r.id)}>
                      Activate
                    </button>
                  )}{' '}
                  <button className="btn btn-outline btn-sm" onClick={() => setModal({ id: r.id, kind: 'valuation', value: '' })}>
                    Value
                  </button>{' '}
                  {r.status === 'active' && (
                    <button className="btn btn-navy btn-sm" onClick={() => setModal({ id: r.id, kind: 'close', value: '' })}>
                      Close
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={8} className="text-muted" style={{ textAlign: 'center', padding: 26 }}>No investments yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="card" style={{ maxWidth: 460, margin: '22px auto 0' }}>
          <h3>{modal.kind === 'close' ? `Close investment #${modal.id}` : `Record valuation — #${modal.id}`}</h3>
          <form onSubmit={submit}>
            <label>Value (USD)</label>
            <input inputMode="decimal" placeholder="1050.00" value={modal.value}
              onChange={(e) => setModal({ ...modal, value: e.target.value })} required />
            <p className="hint mt-1">
              {modal.kind === 'close'
                ? 'Closing credits these proceeds to the investor’s cash balance and realizes the gain or loss.'
                : 'Valuations update displayed unrealized P/L only — they never move cash.'}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
              <button className="btn btn-gold" disabled={state.busy} type="submit">
                {modal.kind === 'close' ? 'Close & credit' : 'Record valuation'}
              </button>
              <button className="btn btn-outline" type="button" onClick={() => setModal(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

    </>
  );
}
