import { useEffect, useState } from 'react';
import { api, money, fmtDate } from '../../services/api.js';

const TYPE_LABELS = {
  deposit: 'Deposit', withdrawal: 'Withdrawal', investment_commitment: 'Investment committed',
  investment_maturity: 'Investment closed', distribution: 'Distribution', fee: 'Fee',
  realized_gain_loss: 'Realized gain/loss', adjustment: 'Adjustment'
};

export default function Transactions() {
  const [tx, setTx] = useState([]);
  const [filter, setFilter] = useState('all');
  const [err, setErr] = useState(null);

  useEffect(() => {
    api.get('/account/transactions')
      .then((d) => setTx(d.transactions))
      .catch((e) => setErr(e.message));
  }, []);

  const filtered = filter === 'all'
    ? tx
    : tx.filter((t) => (filter === 'credits' ? t.direction === 'credit' : t.direction === 'debit'));

  const sum = (dir) => tx
    .filter((t) => t.direction === dir)
    .reduce((acc, t) => acc + Number(t.amount), 0)
    .toFixed(2);

  return (
    <>
      <div className="page-title">
        <h1>Transactions</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          {['all', 'credits', 'debit'].map((f) => (
            <button key={f} className={`btn btn-sm ${filter === f ? 'btn-navy' : 'btn-outline'}`} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : f === 'credits' ? 'Money in' : 'Money out'}
            </button>
          ))}
        </div>
      </div>

      <div className="stat-strip">
        <div className="stat">
          <div className="stat-label">Total credits</div>
          <div className="stat-value text-success">{money(sum('credit'))}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Total debits</div>
          <div className="stat-value text-danger">{money(sum('debit'))}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Entries</div>
          <div className="stat-value">{tx.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Net recorded</div>
          <div className="stat-value">{money((Number(sum('credit')) - Number(sum('debit'))).toFixed(2))}</div>
        </div>
      </div>

      {err && <div className="form-error mt-3">{err}</div>}

      <div className="table-wrap mt-3">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Entry</th><th>Memo</th><th>Reference</th>
              <th className="num">Amount</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => (
              <tr key={t.id}>
                <td>{fmtDate(t.createdAt)}</td>
                <td>{TYPE_LABELS[t.type] || t.type}</td>
                <td>{t.memo || '—'}</td>
                <td className="text-muted">{t.reference || '—'}</td>
                <td className="num" style={{ color: t.direction === 'credit' ? 'var(--success)' : 'var(--danger)' }}>
                  {t.direction === 'credit' ? '+' : '−'}{money(t.amount)}
                </td>
                <td><span className={`badge ${t.status === 'posted' ? 'badge-green' : 'badge-amber'}`}>{t.status}</span></td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="text-muted" style={{ textAlign: 'center', padding: 30 }}>
                No transactions recorded yet.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="disclosure mt-3">
        <strong>Record integrity.</strong> Every entry above is written once to an append-only
        ledger — entries cannot be edited or deleted, including by administrators. Your cash balance
        is the sum of these entries.
      </div>
    </>
  );
}
