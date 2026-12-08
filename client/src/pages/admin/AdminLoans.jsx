import { useEffect, useState } from 'react';
import { api, money, fmtDate } from '../../services/api.js';

const STATUS_BADGE = { preapproved: 'badge-amber', id_submitted: 'badge-amber', verified: 'badge-green', pending_funds: 'badge-amber', funded: 'badge-green', rejected: 'badge-red' };
const TIER_LABEL = { tier_1: '$500 – $5,000', tier_2: '$5,001 – $10,000' };

export default function AdminLoans() {
  const [loans, setLoans] = useState([]);
  const [reasons, setReasons] = useState({});
  const [state, setState] = useState({});
  const [proofs, setProofs] = useState({});
  const [lightbox, setLightbox] = useState(null);

  const load = () => api.get('/admin/loans').then((d) => setLoans(d.loans || [])).catch((e) => setState({ err: e.message }));
  useEffect(() => { load(); }, []);

  const act = async (id, action) => {
    setState({ busy: `${action}-${id}` });
    try {
      await api.post(`/admin/loans/${id}/${action}`, reasons[id] ? { reason: reasons[id] } : {});
      load();
      setState({ ok: `Loan #${id} ${action === 'verify' ? 'verified' : 'rejected'}.` });
    } catch (err) { setState({ err: err.message }); }
  };

  const toggleProofs = async (id) => {
    if (proofs[id]) { setProofs((p) => ({ ...p, [id]: undefined })); return; }
    try {
      const d = await api.get(`/admin/loans/${id}/attachments`);
      setProofs((p) => ({ ...p, [id]: d.attachments || [] }));
    } catch (err) { setState({ err: err.message }); }
  };

  const pending = loans.filter((l) => l.status === 'id_submitted');

  return (
    <>
      <div className="page-title">
        <h1>Loan applications</h1>
        <span className="text-muted">{pending.length} awaiting ID verification</span>
      </div>

      {state.err && <div className="form-error" style={{ marginBottom: 18 }}>{state.err}</div>}
      {state.ok && <div className="form-success" style={{ marginBottom: 18 }}>{state.ok}</div>}

      <div className="card">
        <h3>All applications</h3>
        {loans.length === 0 && <div className="empty">No loan applications yet.</div>}
        {loans.map((l) => (
          <div key={l.id} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 16, marginBottom: 12 }}>
            <div className="flex-between">
              <div>
                <strong>#{l.id} — {l.first_name} {l.last_name}</strong>{' '}
                <span className="text-muted">({l.email})</span>
                <div className="text-muted" style={{ fontSize: '0.86rem' }}>
                  {TIER_LABEL[l.tier] || l.tier} · pre-approved {money(l.amount)} ·{' '}
                  <span className={`badge ${STATUS_BADGE[l.status] || 'badge-navy'}`}>{l.status}</span> · {fmtDate(l.created_at)}
                </div>
                {l.bank_name && (
                  <div className="text-muted" style={{ fontSize: '0.86rem' }}>
                    Bank: {l.bank_name} · {l.account_holder} · routing {l.routing_number} · account {l.account_number} · {l.account_type}
                  </div>
                )}
                {l.min_deposit && (
                  <div className="text-muted" style={{ fontSize: '0.86rem' }}>
                    Required wallet balance: {money(l.min_deposit)}
                  </div>
                )}
                {l.reject_reason && <div className="hint">Rejected: {l.reject_reason}</div>}
                {Number(l.attachment_count) > 0 && (
                  <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => toggleProofs(l.id)}>
                    {proofs[l.id] ? 'Hide ID image' : `View ID image (${l.attachment_count})`}
                  </button>
                )}
                {proofs[l.id] && proofs[l.id].length > 0 && (
                  <div className="proof-grid">
                    {proofs[l.id].map((a) => (
                      <button key={a.id} type="button" className="proof-thumb" onClick={() => setLightbox(a.data)} title="View full image">
                        <img src={a.data} alt={`ID for loan #${l.id}`} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {l.status === 'id_submitted' && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button className="btn btn-gold btn-sm" disabled={state.busy === `verify-${l.id}`} onClick={() => act(l.id, 'verify')}>
                    Verify ID
                  </button>
                  <button className="btn btn-danger btn-sm" disabled={state.busy === `reject-${l.id}`} onClick={() => act(l.id, 'reject')}>
                    Reject
                  </button>
                </div>
              )}
            </div>
            {l.status === 'id_submitted' && (
              <input
                placeholder="Reason (required when rejecting)"
                style={{ marginTop: 10 }}
                value={reasons[l.id] || ''}
                onChange={(e) => setReasons({ ...reasons, [l.id]: e.target.value })}
              />
            )}
          </div>
        ))}
      </div>

      {lightbox && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <img src={lightbox} alt="ID card" />
            <div className="lightbox-actions">
              <a className="btn btn-outline-light btn-sm" href={lightbox} download="id-card">Download</a>
              <button type="button" className="btn btn-gold btn-sm" onClick={() => setLightbox(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}