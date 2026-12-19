import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, money, fmtDate, localizeUsd } from '../../services/api.js';
import PaymentPanel from '../../components/PaymentPanel.jsx';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import { parseAmount, formatUsd } from '../../lib/currency.js';

const STATUS_BADGE = { pending: 'badge-amber', confirmed: 'badge-green', approved: 'badge-green', rejected: 'badge-red', paid: 'badge-green' };

export default function Funding() {
  const location = useLocation();
  const loanNotice = localizeUsd(location.state?.loanDepositNotice);
  const { currencyMeta } = useCurrency();
  const [methods, setMethods] = useState([]);
  const [note, setNote] = useState('');
  const [deposits, setDeposits] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [bal, setBal] = useState('0.00');
  const [dep, setDep] = useState({ method: 'venmo', amount: '', reference: '' });
  const [wd, setWd] = useState({ method: 'venmo', amount: '', value: '' });
  const [msg, setMsg] = useState({});
  // Deposit uses the same payment panel as the investments page (all methods,
  // payment details, image upload) so the details go straight to the admin.
  const [payOpen, setPayOpen] = useState(false);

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

  // Accept "1,000" as well as "1000": parseAmount strips separators.
  const depAmountNum = Number(parseAmount(dep.amount));
  const depAmountValid = dep.amount !== '' && Number.isFinite(depAmountNum) && depAmountNum > 0;

  const submitWithdrawal = async (e) => {
    e.preventDefault();
    setMsg({});
    try {
      const data = await api.post('/funding/withdrawals', {
        amount: parseAmount(wd.amount),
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

      {loanNotice && (
        <div className="disclosure" style={{ marginBottom: 24 }}>
          <strong>Loan application.</strong> {loanNotice}
        </div>
      )}

      <div className="disclosure" style={{ marginBottom: 24 }}>
        <strong>Payment safety.</strong> {note} Never send funds to personal accounts or wallets —
        only to the business instructions shown with your request.
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3>Make a deposit</h3>
          <p className="text-muted">
            Enter the amount you are sending, then choose a payment method. The payment details
            and any proof image are sent to an administrator for confirmation.
          </p>
          <div className="form" style={{ maxWidth: 'none' }}>
            <div>
              <label htmlFor="damt">Amount ({currencyMeta.code})</label>
              <input id="damt" inputMode="decimal" placeholder="500.00" value={dep.amount}
                onChange={(e) => setDep({ ...dep, amount: e.target.value })} />
              {depAmountValid && currencyMeta.code !== 'USD' && (
                <p className="hint mb-0">Ledger amount: {formatUsd(parseAmount(dep.amount))} USD</p>
              )}
            </div>
            {msg.depErr && <div className="form-error">{msg.depErr}</div>}
            {msg.depOk && <div className="form-success">{msg.depOk}</div>}
            <button className="btn btn-gold" type="button" disabled={!depAmountValid} onClick={() => setPayOpen(true)}>
              Choose payment method
            </button>
          </div>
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
                <label htmlFor="wamt">Amount ({currencyMeta.code})</label>
                <input id="wamt" inputMode="decimal" placeholder="250.00" value={wd.amount}
                  onChange={(e) => setWd({ ...wd, amount: e.target.value })} required />
                {Number(parseAmount(wd.amount)) > 0 && currencyMeta.code !== 'USD' && (
                  <p className="hint mb-0">Ledger amount: {formatUsd(parseAmount(wd.amount))} USD</p>
                )}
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
          {deposits.length === 0 ? <div className="empty">No deposits yet.</div> : (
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

      {payOpen && (
        <div className="pay-modal" role="dialog" aria-modal="true">
          <div className="pay-modal-backdrop" onClick={() => setPayOpen(false)} />
          <div className="pay-modal-body">
            <PaymentPanel
              amount={parseAmount(dep.amount)}
              onClose={() => setPayOpen(false)}
              onSubmitted={() => {
                setMsg({ depOk: 'Your deposit has been submitted and is waiting for confirmation.' });
                setDep({ ...dep, amount: '' });
                setPayOpen(false);
                load();
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
