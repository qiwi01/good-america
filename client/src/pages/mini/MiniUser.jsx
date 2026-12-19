import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, moneyBoth, fmtDate } from '../../services/api.js';

const STATUS_BADGE = {
  pending: 'badge-amber', confirmed: 'badge-green', approved: 'badge-green',
  rejected: 'badge-red', paid: 'badge-green'
};
const POSITION_BADGE = { pending: 'badge-amber', active: 'badge-green', closed: 'badge-navy' };
const LOAN_BADGE = {
  preapproved: 'badge-amber', id_submitted: 'badge-amber', verified: 'badge-green',
  pending_funds: 'badge-amber', funded: 'badge-green', rejected: 'badge-red'
};
const LOAN_TEXT = {
  preapproved: 'Pre-approved', id_submitted: 'ID under review', verified: 'ID verified',
  pending_funds: 'Awaiting deposit', funded: 'Credited', rejected: 'ID rejected'
};
const TYPE_LABEL = {
  deposit: 'Deposit', withdrawal: 'Withdrawal', investment_commitment: 'Investment',
  investment_maturity: 'Investment closed', distribution: 'Distribution', fee: 'Fee',
  realized_gain_loss: 'Realized P/L', adjustment: 'Adjustment', loan: 'Loan'
};

const tierRange = (tier) =>
  tier === 'tier_2'
    ? `${moneyBoth(5001)} – ${moneyBoth(10000)}`
    : `${moneyBoth(500)} – ${moneyBoth(5000)}`;

// Proof images are base64 data URLs returned only to reviewers.
function ProofStrip({ items, onRemove }) {
  if (!items) return null;
  if (!items.length) return <p className="hint">No proof image was attached.</p>;
  return (
    <div className="proof-grid">
      {items.map((a) => (
        <div key={a.id} className="proof-thumb" title="Payment proof" style={{ cursor: 'default' }}>
          <img src={a.data} alt="Uploaded proof" />
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>Hide</button>
    </div>
  );
}
function DepositSection({ rows, reasons, setReasons, busy, proofs, toggleProofs, onConfirm, onReject }) {
  return (
    <div className="card mt-2">
      <div className="flex-between">
        <h3 style={{ margin: 0 }}>Deposit history</h3>
        <span className="text-muted" style={{ fontSize: '0.86rem' }}>
          {rows.length} record{rows.length === 1 ? '' : 's'} · permanent
        </span>
      </div>
      {rows.length === 0 && <div className="empty mt-2">No deposits recorded for this client.</div>}
      {rows.length > 0 && (
        <div className="table-wrap mt-2" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Date</th><th>Method</th><th>Plan</th>
                <th className="num">Amount</th><th>Status</th><th>Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td>{fmtDate(d.created_at)}</td>
                  <td>
                    {d.method}
                    {d.gift_card_type ? ` (${d.gift_card_type})` : ''}
                    <div className="hint">{d.reference || '—'}</div>
                  </td>
                  <td>{d.plan_title || '—'}{d.term_months ? ` · ${d.term_months}mo` : ''}</td>
                  <td className="num">{moneyBoth(d.amount)}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[d.status] || 'badge-navy'}`}>{d.status}</span>
                    {d.reject_reason && <div className="hint">{d.reject_reason}</div>}
                  </td>
                  <td>
                    {d.status === 'pending' ? (
                      <div className="mini-actions">
                        <input
                          placeholder="Reason (reject only)"
                          value={reasons[d.id] || ''}
                          onChange={(e) => setReasons({ ...reasons, [d.id]: e.target.value })}
                        />
                        <button className="btn btn-gold btn-sm" disabled={busy === `dep-${d.id}`}
                          onClick={() => onConfirm(d)}>Confirm &amp; credit</button>
                        <button className="btn btn-danger btn-sm" disabled={busy === `dep-${d.id}`}
                          onClick={() => onReject(d)}>Reject</button>
                      </div>
                    ) : (
                      <span className="hint">Reviewed {d.reviewed_at ? fmtDate(d.reviewed_at) : ''}</span>
                    )}
                    {Number(d.attachment_count) > 0 && (
                      <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }}
                        onClick={() => toggleProofs('deposit', d.id)}>
                        {proofs[`deposit:${d.id}`] ? 'Hide proof' : `View proof (${d.attachment_count})`}
                      </button>
                    )}
                    <ProofStrip
                      items={proofs[`deposit:${d.id}`]}
                      onRemove={() => toggleProofs('deposit', d.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
function WithdrawalSection({ rows, reasons, setReasons, busy, onApprove, onReject }) {
  return (
    <div className="card mt-2">
      <div className="flex-between">
        <h3 style={{ margin: 0 }}>Withdrawal requests</h3>
        <span className="text-muted" style={{ fontSize: '0.86rem' }}>
          {rows.length} record{rows.length === 1 ? '' : 's'}
        </span>
      </div>
      {rows.length === 0 && <div className="empty mt-2">No withdrawal requests from this client.</div>}
      {rows.length > 0 && (
        <div className="table-wrap mt-2" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Date</th><th>Destination</th>
                <th className="num">Amount</th><th>Status</th><th>Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <tr key={w.id}>
                  <td>{w.id}</td>
                  <td>{fmtDate(w.created_at)}</td>
                  <td className="text-muted" style={{ fontSize: '0.86rem' }}>{w.destination}</td>
                  <td className="num">{moneyBoth(w.amount)}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[w.status] || 'badge-navy'}`}>{w.status}</span>
                    {w.reject_reason && <div className="hint">{w.reject_reason}</div>}
                  </td>
                  <td>
                    {w.status === 'pending' ? (
                      <div className="mini-actions">
                        <input
                          placeholder="Reason (reject only)"
                          value={reasons[`w${w.id}`] || ''}
                          onChange={(e) => setReasons({ ...reasons, [`w${w.id}`]: e.target.value })}
                        />
                        <button className="btn btn-gold btn-sm" disabled={busy === `wd-${w.id}`}
                          onClick={() => onApprove(w)}>Approve (debit)</button>
                        <button className="btn btn-danger btn-sm" disabled={busy === `wd-${w.id}`}
                          onClick={() => onReject(w)}>Reject</button>
                      </div>
                    ) : (
                      <span className="hint">Reviewed {w.reviewed_at ? fmtDate(w.reviewed_at) : ''}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
function PositionSection({ rows, busy, onGoLive, onClose, onValuation }) {
  return (
    <div className="card mt-2">
      <div className="flex-between">
        <h3 style={{ margin: 0 }}>Investments</h3>
        <span className="text-muted" style={{ fontSize: '0.86rem' }}>
          {rows.length} position{rows.length === 1 ? '' : 's'}
        </span>
      </div>
      {rows.length === 0 && <div className="empty mt-2">This client has no investments.</div>}
      {rows.length > 0 && (
        <div className="table-wrap mt-2" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Plan</th><th>Committed</th>
                <th className="num">Principal</th><th className="num">Accrued</th>
                <th className="num">Latest value</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.offering_title}<div className="hint">{p.term_months} months</div></td>
                  <td>{fmtDate(p.committed_at)}</td>
                  <td className="num">{moneyBoth(p.principal)}</td>
                  <td className="num">{moneyBoth(p.accrued)}</td>
                  <td className="num">{moneyBoth(p.latestValue)}</td>
                  <td><span className={`badge ${POSITION_BADGE[p.status] || 'badge-navy'}`}>{p.status}</span></td>
                  <td>
                    <div className="mini-actions">
                      {p.status === 'pending' && (
                        <button className="btn btn-gold btn-sm" disabled={busy === `pos-${p.id}`}
                          onClick={() => onGoLive(p)}>Activate</button>
                      )}
                      {p.status !== 'closed' && (
                        <button className="btn btn-outline btn-sm" onClick={() => onValuation(p)}>Value</button>
                      )}
                      {p.status === 'active' && (
                        <button className="btn btn-navy btn-sm" disabled={busy === `pos-${p.id}`}
                          onClick={() => onClose(p)}>Close</button>
                      )}
                      {p.status === 'closed' && (
                        <span className="hint">Closed {fmtDate(p.closed_at)}</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint mt-1 mb-0">
        Activating a position starts hourly interest. Valuations change the displayed value only and
        never move cash; closing returns the principal plus everything accrued to the client's cash.
      </p>
    </div>
  );
}
function LoanSection({ rows, reasons, setReasons, busy, proofs, toggleProofs, onVerify, onReject }) {
  return (
    <div className="card mt-2">
      <div className="flex-between">
        <h3 style={{ margin: 0 }}>Loans</h3>
        <span className="text-muted" style={{ fontSize: '0.86rem' }}>
          {rows.length} application{rows.length === 1 ? '' : 's'}
        </span>
      </div>
      {rows.length === 0 && <div className="empty mt-2">No loan applications from this client.</div>}
      {rows.length > 0 && (
        <div className="table-wrap mt-2" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Offer</th><th>Applied</th>
                <th className="num">Approved amount</th><th>Status</th><th>Bank on file</th><th>Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td>{l.id}</td>
                  <td>{tierRange(l.tier)}</td>
                  <td>{fmtDate(l.created_at)}</td>
                  <td className="num">{moneyBoth(l.amount)}</td>
                  <td>
                    <span className={`badge ${LOAN_BADGE[l.status] || 'badge-navy'}`}>
                      {LOAN_TEXT[l.status] || l.status}
                    </span>
                    {l.reject_reason && <div className="hint">{l.reject_reason}</div>}
                  </td>
                  <td className="text-muted" style={{ fontSize: '0.82rem' }}>
                    {l.bank_name
                      ? <>{l.bank_name}<br />{l.account_holder}<br />••••{String(l.account_number || '').slice(-4)} · {l.account_type}</>
                      : '—'}
                  </td>
                  <td>
                    {l.status === 'id_submitted' ? (
                      <div className="mini-actions">
                        <input
                          placeholder="Reason (reject only)"
                          value={reasons[`l${l.id}`] || ''}
                          onChange={(e) => setReasons({ ...reasons, [`l${l.id}`]: e.target.value })}
                        />
                        <button className="btn btn-gold btn-sm" disabled={busy === `loan-${l.id}`}
                          onClick={() => onVerify(l)}>Verify ID</button>
                        <button className="btn btn-danger btn-sm" disabled={busy === `loan-${l.id}`}
                          onClick={() => onReject(l)}>Reject ID</button>
                      </div>
                    ) : (
                      <span className="hint">No ID action needed</span>
                    )}
                    {Number(l.attachment_count) > 0 && (
                      <button className="btn btn-outline btn-sm" style={{ marginTop: 6 }}
                        onClick={() => toggleProofs('loan', l.id)}>
                        {proofs[`loan:${l.id}`] ? 'Hide ID image' : `View ID image (${l.attachment_count})`}
                      </button>
                    )}
                    <ProofStrip
                      items={proofs[`loan:${l.id}`]}
                      onRemove={() => toggleProofs('loan', l.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TransactionSection({ rows }) {
  return (
    <div className="card mt-2">
      <div className="flex-between">
        <h3 style={{ margin: 0 }}>Transaction history</h3>
        <span className="text-muted" style={{ fontSize: '0.86rem' }}>Last {rows.length} entries</span>
      </div>
      {rows.length === 0 && <div className="empty mt-2">No ledger entries for this client yet.</div>}
      {rows.length > 0 && (
        <div className="table-wrap mt-2" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Entry</th><th>Reference</th><th>Memo</th>
                <th className="num">Amount</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{fmtDate(t.created_at)}</td>
                  <td>{TYPE_LABEL[t.type] || t.type}</td>
                  <td className="text-muted">{t.reference || '—'}</td>
                  <td>{t.memo || '—'}</td>
                  <td className="num" style={{ color: t.direction === 'credit' ? 'var(--success)' : 'var(--danger)' }}>
                    {t.direction === 'credit' ? '+' : '−'}{moneyBoth(t.amount)}
                  </td>
                  <td><span className={`badge ${t.status === 'posted' ? 'badge-green' : 'badge-amber'}`}>{t.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint mt-1 mb-0">
        This history is append-only. Transactions and deposits can never be edited or deleted —
        corrections are posted as new ledger entries by a super admin.
      </p>
    </div>
  );
}
/**
 * One client, everything about them.
 *
 * Scoped console: every review action below (deposits, withdrawals, positions,
 * loans) belongs to this user only. There is no delete anywhere — the ledger and
 * the deposit history are permanent records.
 */
export default function MiniUser() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [state, setState] = useState({});
  const [reasons, setReasons] = useState({});
  const [proofs, setProofs] = useState({});
  const [valuation, setValuation] = useState(null);

  const load = useCallback(async () => {
    try {
      const d = await api.get(`/admin/users/${id}/overview`);
      setData(d);
      setState((s) => ({ ...s, err: '' }));
    } catch (err) {
      setState((s) => ({ ...s, err: err.message }));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Every action funnels through here so a failure is visible and the page
  // always re-reads the server state instead of guessing what changed.
  const run = async (key, fn, okMsg) => {
    setState({ busy: key, err: '', ok: '' });
    try {
      await fn();
      setState({ ok: okMsg });
      load();
    } catch (err) {
      setState({ busy: '', err: err.message });
    }
  };

  const toggleProofs = async (kind, rowId) => {
    const key = `${kind}:${rowId}`;
    if (proofs[key]) {
      setProofs((p) => ({ ...p, [key]: undefined }));
      return;
    }
    try {
      const path = kind === 'deposit' ? 'deposits' : 'loans';
      const d = await api.get(`/admin/${path}/${rowId}/attachments`);
      setProofs((p) => ({ ...p, [key]: d.attachments || [] }));
    } catch (err) {
      setState({ err: err.message });
    }
  };

  if (!data) {
    return (
      <>
        <Link to="/mini-admin" className="btn btn-outline btn-sm">← Search another client</Link>
        {state.err
          ? <div className="form-error mt-2">{state.err}</div>
          : <div className="page-loading mt-2">Loading account…</div>}
      </>
    );
  }

  const u = data.user;

  return (
    <>
      <div className="page-title">
        <div>
          <Link to="/mini-admin" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            ← Search another client
          </Link>
          <h1 style={{ marginBottom: 4 }}>{u.first_name} {u.last_name}</h1>
          <p className="text-muted mb-0">
            {u.email} · #{u.id} ·{' '}
            <span className={`badge ${u.status === 'active' ? 'badge-green' : 'badge-red'}`}>{u.status}</span>{' '}
            <span className="badge badge-navy">{u.role}</span>{' '}
            {u.email_verified_at
              ? <span className="badge badge-green">email verified</span>
              : <span className="badge badge-amber">email unverified</span>}
            {u.mfa_enabled && <span className="badge badge-green">2FA</span>}
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={load}>Refresh</button>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 16 }}>{state.err}</div>}
      {state.ok && <div className="form-success" style={{ marginBottom: 16 }}>{state.ok}</div>}

      <div className="stat-strip">
        <div className="stat">
          <div className="stat-label">Available cash</div>
          <div className="stat-value">{moneyBoth(data.cash)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Amount invested</div>
          <div className="stat-value">{moneyBoth(data.amountInvested)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Current value</div>
          <div className="stat-value">{moneyBoth(data.currentValue)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Open tickets</div>
          <div className="stat-value">{data.openTickets}</div>
        </div>
      </div>

      <p className="hint mt-2">
        Client since {fmtDate(u.created_at)} · currency on file: <strong>{u.currency}</strong> ·
        amounts show the selected currency with the USD ledger value in brackets.
      </p>

      <DepositSection
        rows={data.deposits}
        reasons={reasons}
        setReasons={setReasons}
        busy={state.busy}
        proofs={proofs}
        toggleProofs={toggleProofs}
        onConfirm={(d) => run(`dep-${d.id}`, () => api.post(`/admin/deposits/${d.id}/confirm`),
          `Deposit #${d.id} confirmed and credited.`)}
        onReject={(d) => run(`dep-${d.id}`, () => api.post(`/admin/deposits/${d.id}/reject`,
          reasons[d.id] ? { reason: reasons[d.id] } : {}), `Deposit #${d.id} rejected.`)}
      />

      <WithdrawalSection
        rows={data.withdrawals}
        reasons={reasons}
        setReasons={setReasons}
        busy={state.busy}
        onApprove={(w) => {
          if (!window.confirm(`Approve withdrawal #${w.id} and debit the ledger?`)) return;
          run(`wd-${w.id}`, () => api.post(`/admin/withdrawals/${w.id}/approve`),
            `Withdrawal #${w.id} approved and debited.`);
        }}
        onReject={(w) => run(`wd-${w.id}`, () => api.post(`/admin/withdrawals/${w.id}/reject`,
          reasons[`w${w.id}`] ? { reason: reasons[`w${w.id}`] } : {}), `Withdrawal #${w.id} rejected.`)}
      />
      <PositionSection
        rows={data.positions}
        busy={state.busy}
        onGoLive={(p) => run(`pos-${p.id}`, () => api.post(`/admin/investments/${p.id}/go-live`),
          `Investment #${p.id} is now live and earning.`)}
        onClose={(p) => {
          if (!window.confirm(`Close investment #${p.id} and credit the proceeds to cash?`)) return;
          run(`pos-${p.id}`, () => api.post(`/admin/investments/${p.id}/close`),
            `Investment #${p.id} closed and proceeds credited.`);
        }}
        onValuation={(p) => setValuation({ id: p.id, value: '' })}
      />

      {valuation && (
        <div className="card mt-2" style={{ maxWidth: 460 }}>
          <h3>Record valuation — investment #{valuation.id}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = valuation.value;
              const target = valuation.id;
              setValuation(null);
              run(`val-${target}`,
                () => api.post(`/admin/investments/${target}/valuation`, { value }),
                `Valuation recorded for investment #${target}.`);
            }}
          >
            <label>Value (USD — the ledger currency)</label>
            <input inputMode="decimal" placeholder="1050.00" value={valuation.value}
              onChange={(e) => setValuation({ ...valuation, value: e.target.value })} required />
            <p className="hint mt-1">Valuations change the displayed value only — they never move cash.</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
              <button className="btn btn-gold" type="submit">Record valuation</button>
              <button className="btn btn-outline" type="button" onClick={() => setValuation(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <LoanSection
        rows={data.loans}
        reasons={reasons}
        setReasons={setReasons}
        busy={state.busy}
        proofs={proofs}
        toggleProofs={toggleProofs}
        onVerify={(l) => run(`loan-${l.id}`, () => api.post(`/admin/loans/${l.id}/verify`),
          `ID for loan #${l.id} verified.`)}
        onReject={(l) => run(`loan-${l.id}`, () => api.post(`/admin/loans/${l.id}/reject`,
          reasons[`l${l.id}`] ? { reason: reasons[`l${l.id}`] } : {}), `ID for loan #${l.id} rejected.`)}
      />

      <TransactionSection rows={data.transactions} />
    </>
  );
}
