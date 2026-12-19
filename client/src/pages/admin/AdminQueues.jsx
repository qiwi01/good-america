import { useEffect, useState } from 'react';
import { api, moneyBoth, fmtDate } from '../../services/api.js';
import { SkeletonTable } from '../../components/Skeleton.jsx';

export default function AdminQueues() {
  const [queues, setQueues] = useState({ deposits: [], withdrawals: [] });
  const [reasons, setReasons] = useState({});
  const [state, setState] = useState({});
  const [proofs, setProofs] = useState({}); // deposit id -> attachments
  const [lightbox, setLightbox] = useState(null); // enlarged proof image data URL
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    return api.get('/admin/queues')
      .then(setQueues)
      .catch((e) => setState({ err: e.message }))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const act = async (kind, id, action) => {
    setState({ busy: `${kind}-${id}` });
    try {
      await api.post(`/admin/${kind}/${id}/${action}`, reasons[id] ? { reason: reasons[id] } : {});
      load();
      const past = { confirm: 'confirmed', reject: 'rejected', approve: 'approved' }[action] || action;
      setState({ ok: `Request #${id} ${past}.` });
    } catch (err) { setState({ err: err.message }); }
  };

  // Fetch and toggle the proof images the user attached to a deposit.
  const toggleProofs = async (id) => {
    if (proofs[id]) {
      setProofs((p) => ({ ...p, [id]: undefined }));
      return;
    }
    try {
      const d = await api.get(`/admin/deposits/${id}/attachments`);
      setProofs((p) => ({ ...p, [id]: d.attachments || [] }));
    } catch (err) { setState({ err: err.message }); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Deposit & withdrawal queues</h1>
        <span className="text-muted">
          {queues.deposits.length} deposit{queues.deposits.length === 1 ? '' : 's'} ·{' '}
          {queues.withdrawals.length} withdrawal{queues.withdrawals.length === 1 ? '' : 's'} pending
        </span>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}
      {loading && !state.err && <SkeletonTable rows={5} cols={5} />}
      {state.ok && <div className="form-success" style={{ marginBottom: 18 }}>{state.ok}</div>}

      <div className="card">
        <h3>Deposits awaiting confirmation</h3>
        {queues.deposits.length === 0 && <div className="empty">No pending deposits.</div>}
        {queues.deposits.map((d) => (
          <div key={d.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 16, marginBottom: 12 }}>
            <div className="flex-between">
              <div>
                <strong>#{d.id} — {d.first_name} {d.last_name}</strong>{' '}
                <span className="text-muted">({d.email})</span>
                <div className="text-muted" style={{ fontSize: '0.86rem' }}>
                  {moneyBoth(d.amount)} via {d.method}{d.gift_card_type ? ` (${d.gift_card_type})` : ''} · ref: {d.reference} · {fmtDate(d.created_at)}
                  {d.plan_title ? ` · ${d.plan_title} ${d.term_months}mo` : ''}
                </div>
                {Number(d.attachment_count) > 0 && (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => toggleProofs(d.id)}
                  >
                    {proofs[d.id] ? 'Hide proof image' : `View proof image (${d.attachment_count})`}
                  </button>
                )}
                {proofs[d.id] && proofs[d.id].length > 0 && (
                  <div className="proof-grid">
                    {proofs[d.id].map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        className="proof-thumb"
                        onClick={() => setLightbox(a.data)}
                        title="View full image"
                      >
                        <img src={a.data} alt={`Proof for deposit #${d.id}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="btn btn-gold btn-sm" disabled={state.busy === `deposits-${d.id}`}
                  onClick={() => act('deposits', d.id, 'confirm')}>
                  Confirm & credit
                </button>
                <button className="btn btn-danger btn-sm" disabled={state.busy === `deposits-${d.id}`}
                  onClick={() => act('deposits', d.id, 'reject')}>
                  Reject
                </button>
              </div>
            </div>
            <input
              placeholder="Reason (required when rejecting)"
              style={{ marginTop: 10 }}
              value={reasons[`deposits-${d.id}`] || ''}
              onChange={(e) => setReasons({ ...reasons, [`deposits-${d.id}`]: e.target.value })}
            />
          </div>
        ))}
        <p className="hint">
          Confirm only after verifying the funds actually arrived in the business account (check the
          crypto transaction on-chain, the Venmo receipt, or redeem the gift card code) and review
          any proof image the user attached.
        </p>
      </div>

      <div className="card mt-2">
        <h3>Withdrawals awaiting review</h3>
        {queues.withdrawals.length === 0 && <div className="empty">No pending withdrawals.</div>}
        {queues.withdrawals.map((w) => (
          <div key={w.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 16, marginBottom: 12 }}>
            <div className="flex-between">
              <div>
                <strong>#{w.id} — {w.first_name} {w.last_name}</strong>{' '}
                <span className="text-muted">({w.email})</span>
                <div className="text-muted" style={{ fontSize: '0.86rem' }}>
                  {moneyBoth(w.amount)} → {w.destination} · {fmtDate(w.created_at)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-gold btn-sm" disabled={state.busy === `withdrawals-${w.id}`}
                  onClick={() => act('withdrawals', w.id, 'approve')}>
                  Approve (debit ledger)
                </button>
                <button className="btn btn-danger btn-sm" disabled={state.busy === `withdrawals-${w.id}`}
                  onClick={() => act('withdrawals', w.id, 'reject')}>
                  Reject
                </button>
              </div>
            </div>
            <input
              placeholder="Reason (required when rejecting)"
              style={{ marginTop: 10 }}
              value={reasons[`withdrawals-${w.id}`] || ''}
              onChange={(e) => setReasons({ ...reasons, [`withdrawals-${w.id}`]: e.target.value })}
            />
          </div>
        ))}
        <p className="hint">
          Approving a withdrawal atomically debits the user's cash ledger entry — the balance itself
          is never edited.
        </p>
      </div>

      {lightbox && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox} alt="Payment proof" />
            <div className="lightbox-actions">
              <a className="btn btn-outline-light btn-sm" href={lightbox} download="payment-proof">
                Download
              </a>
              <button type="button" className="btn btn-gold btn-sm" onClick={() => setLightbox(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
