import { useEffect, useState } from 'react';
import { api, money, fmtDate } from '../../services/api.js';

const STATUS_BADGE = { pending: 'badge-amber', confirmed: 'badge-green', approved: 'badge-green', rejected: 'badge-red', paid: 'badge-green' };

export default function Funding() {
  const [methods, setMethods] = useState([]);
  const [note, setNote] = useState('');
  const [deposits, setDeposits] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [bal, setBal] = useState('0.00');
  const [dep, setDep] = useState({ method: 'venmo', amount: '', reference: '' });
  const [wd, setWd] = useState({ method: 'venmo', amount: '', value: '' });
  const [msg, setMsg] = useState({});

  const load = () => {
    Promise.all([
      api.get('/funding/methods'),
      api.get('/funding/deposits'),
      api.get('/funding/withdrawals'),
      api.get('/account/balance')
    ]).then(([m, d, w, b]) => {
      setMethods(m.methods); setNote(m.note);
      setDeposits(d.deposits); setWithdrawals(w.withdrawals);
      setBal(b.cash);
    }).catch((e) => setMsg({ err: e.message }));
  };
  useEffect(load, []);

  const submitDeposit = async (e) => {
    e.preventDefault();
    setMsg({});
    try {
      const data = await api.post('/funding/deposits', dep);
      setMsg({ depOk: `Request #${data.deposit.id} submitted. Follow the payment instructions below and include your reference. Funds credit after confirmation.` });
      setDep({ method: dep.method, amount: '', reference: '' });
      load();
    } catch (err) { setMsg({ depErr: err.message }); }
  };

  const submitWithdrawal = async (e) => {
    e.preventDefault();
    setMsg({});
    try {
      const data = await api.post('/funding/withdrawals', {
        amount: wd.amount,
        destination: `${methodLabel(wd.method)} — ${wd.value}`
      });
      setMsg({ wdOk: 'Withdrawal request sent.' });
      setWd({ method: wd.method, amount: '', value: '' });
      load();
    } catch (err) { setMsg({ wdErr: err.message }); }
  };

  const methodLabel = (k) => methods.find((m) => m.key === k)?.label || k;

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Fund & withdraw</h1>
          <p className="text-muted mb-0">Available cash: <strong>{money(bal)}</strong></p>
        </div>
      </div>

      <div className="disclosure" style={{ marginBottom: 24 }}>
        <strong>Payment safety.</strong> {note} Never send funds to personal accounts or wallets —
        only to the business instructions shown with your request.
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>Request a deposit</h3>
          <form className="form" onSubmit={submitDeposit} style={{ maxWidth: 'none' }}>
            <div className="form-row">
              <div>
                <label htmlFor="dmethod">Method</label>
                <select id="dmethod" value={dep.method} onChange={(e) => setDep({ ...dep, method: e.target.value })}>
                  {methods.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="damt">Amount (USD)</label>
                <input id="damt" inputMode="decimal" placeholder="500.00" value={dep.amount}
                  onChange={(e) => setDep({ ...dep, amount: e.target.value })} required />
              </div>
            </div>
            <div>
              <label htmlFor="dref">Payment reference / transaction ID</label>
              <input id="dref" placeholder="Tx hash, confirmation code, or transfer reference"
                value={dep.reference} onChange={(e) => setDep({ ...dep, reference: e.target.value })} required />
            </div>
            {msg.depErr && <div className="form-error">{msg.depErr}</div>}
            {msg.depOk && <div className="form-success">{msg.depOk}</div>}
            <button className="btn btn-gold" type="submit">Submit deposit request</button>
          </form>
          <p className="hint mt-1">Deposits are credited only after funds are received and confirmed by an authorized administrator.</p>

          <div className="divider" />
          <h3>Request a withdrawal</h3>
          <form className="form" onSubmit={submitWithdrawal} style={{ maxWidth: 'none' }}>
            <div className="form-row">
              <div>
                <label htmlFor="wmethod">Method</label>
                <select id="wmethod" value={wd.method} onChange={(e) => setWd({ ...wd, method: e.target.value })}>
                  {methods.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="wamt">Amount (USD)</label>
                <input id="wamt" inputMode="decimal" placeholder="250.00" value={wd.amount}
                  onChange={(e) => setWd({ ...wd, amount: e.target.value })} required />
              </div>
            </div>
            <div>
              <label htmlFor="wvalue">Your {methodLabel(wd.method).toLowerCase()} details</label>
              <input id="wvalue" placeholder="Wallet address, handle, or account number" value={wd.value}
                onChange={(e) => setWd({ ...wd, value: e.target.value })} required />
            </div>
            {msg.wdErr && <div className="form-error">{msg.wdErr}</div>}
            {msg.wdOk && <div className="form-success">{msg.wdOk}</div>}
            <button className="btn btn-navy" type="submit">Request withdrawal</button>
          </form>
          <p className="hint mt-1">Withdrawals are reviewed by an authorized administrator before payment.</p>
        </div>

        <div className="card">
          <h3>Deposit history</h3>
          {deposits.length === 0 ? <div className="empty">No deposit requests yet.</div> : (
            <div className="table-wrap" style={{ border: 'none' }}>
              <table>
                <thead><tr><th>Date</th><th>Method</th><th className="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {deposits.map((d) => (
                    <tr key={d.id}>
                      <td>{fmtDate(d.created_at)}</td>
                      <td>{methodLabel(d.method)}</td>
                      <td className="num">{money(d.amount)}</td>
                      <td>
                        <span className={`badge ${STATUS_BADGE[d.status] || 'badge-navy'}`}>{d.status}</span>
                        {d.reject_reason && <div className="hint">{d.reject_reason}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="divider" />
          <h3>Withdrawal history</h3>
          {withdrawals.length === 0 ? <div className="empty">No withdrawal requests yet.</div> : (
            <div className="table-wrap" style={{ border: 'none' }}>
              <table>
                <thead><tr><th>Date</th><th>Destination</th><th className="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {withdrawals.map((w) => (
                    <tr key={w.id}>
                      <td>{fmtDate(w.created_at)}</td>
                      <td>{w.destination}</td>
                      <td className="num">{money(w.amount)}</td>
                      <td>
                        <span className={`badge ${STATUS_BADGE[w.status] || 'badge-navy'}`}>{w.status}</span>
                        {w.reject_reason && <div className="hint">{w.reject_reason}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
