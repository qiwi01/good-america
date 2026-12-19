import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, money, localizeUsd } from '../../services/api.js';
import { SkeletonCards } from '../../components/Skeleton.jsx';

const STATUS_BADGE = { preapproved: 'badge-amber', id_submitted: 'badge-amber', verified: 'badge-green', pending_funds: 'badge-amber', funded: 'badge-green', rejected: 'badge-red' };
const STATUS_TEXT = { preapproved: 'Pre-approved', id_submitted: 'Verification pending', verified: 'Identity verified', pending_funds: 'Awaiting deposit', funded: 'Credited', rejected: 'Not verified' };

// Downscale to at most 1280px and encode as JPEG so a phone photo stays well
// under the server's 6 MB limit.
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(file.type)) {
      reject(new Error('Please choose an image file (JPEG, PNG or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a readable image.'));
      img.onload = () => {
        const max = 1280;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function Loans() {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [offers, setOffers] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selected, setSelected] = useState(null);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(null);
  const [idImage, setIdImage] = useState(null);
  const [idBusy, setIdBusy] = useState(false);
  const [bank, setBank] = useState({ accountHolder: '', bankName: '', routingNumber: '', accountNumber: '', accountType: 'checking' });
  const [loading, setLoading] = useState(true);

  const load = () => api.get('/loans').then((d) => {
    setOffers(d.offers || []);
    setApplications(d.applications || []);
    setErr('');
  }).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const resetBank = () => setBank({ accountHolder: '', bankName: '', routingNumber: '', accountNumber: '', accountType: 'checking' });

  const chooseTier = async (tier) => {
    setErr(''); setOk(''); resetBank();
    const existing = applications.find((a) => a.tier === tier);
    if (existing) { setSelected(existing); return; }
    setBusy(tier);
    try {
      const d = await api.post('/loans/preapprove', { tier });
      setSelected(d.application);
      load();
    } catch (e) { setErr(e.message); }
    finally { setBusy(null); }
  };

  const onPickId = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setIdBusy(true); setErr('');
    fileToDataUrl(file).then(setIdImage).catch((er) => setErr(er.message)).finally(() => setIdBusy(false));
  };

  const submitId = async () => {
    if (!idImage) { setErr('Please upload a photo of your ID card.'); return; }
    setErr(''); setOk(''); setBusy('id');
    try {
      const d = await api.post(`/loans/${selected.id}/id`, { image: idImage });
      setSelected(d.application); setIdImage(null);
      setOk('Your ID has been submitted for verification.');
      load();
    } catch (e) { setErr(e.message); }
    finally { setBusy(null); }
  };

  const submitBank = async (e) => {
    e.preventDefault();
    setErr(''); setOk(''); setBusy('bank');
    try {
      const d = await api.post(`/loans/${selected.id}/bank`, bank);
      setSelected(d.application);
      // The server writes these messages in USD; show them in the selected currency.
      setOk(localizeUsd(d.message));
      load();
      if (d.credited) {
        // Funds were already available — the loan is now credited and the
        // "funded" state is shown in place on this page.
      } else {
        navigate('/portal/funding', { state: { loanDepositNotice: localizeUsd(d.message) } });
      }
    } catch (e) { setErr(e.message); setBusy(null); }
  };

  const app = selected;

  if (!app) {
    return (
      <>
        <div className="page-title">
          <div>
            <h1>Get a loan</h1>
            <p className="text-muted mb-0">Choose a loan offer to see your pre-approved amount.</p>
          </div>
        </div>

        {err && <div className="form-error" style={{ marginBottom: 18 }}>{err}</div>}

        {loading && !err && (
          <SkeletonCards count={2} />
        )}

        {!loading && !err && offers.length === 0 && (
          <div className="empty">
            No loan offers are available for your account right now.
            {' '}<Link to="/portal/support">Contact support</Link> if you think this is a mistake.
          </div>
        )}

        <div className="grid grid-2">
          {offers.map((o) => {
            const existingApp = applications.find((a) => a.tier === o.tier);
            return (
              <div key={o.tier} className="card">
                <span className="card-num">Loan offer</span>
                <h3>{money(o.min)} – {money(o.max)}</h3>
                <p className="text-muted">
                  Minimum wallet balance required before processing: <strong>{money(o.minDeposit)}</strong>.
                  Your pre-approved figure within this range is fixed for your account.
                </p>
                {existingApp ? (
                  <>
                    <p className="text-muted mb-0">Pre-approved: <strong>{money(existingApp.amount)}</strong>{' '}
                      <span className={`badge ${STATUS_BADGE[existingApp.status] || 'badge-navy'}`}>{STATUS_TEXT[existingApp.status] || existingApp.status}</span>
                    </p>
                    <button className="btn btn-navy mt-2" onClick={() => { setErr(''); setOk(''); resetBank(); setSelected(existingApp); }}>
                      Continue
                    </button>
                  </>
                ) : (
                  <button className="btn btn-gold mt-2" disabled={busy === o.tier} onClick={() => chooseTier(o.tier)}>
                    {busy === o.tier ? 'Pre-approving…' : 'Get preapproved'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  }
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Get a loan</h1>
          <p className="text-muted mb-0">Loan offer: {money(app.offerMin)} – {money(app.offerMax)}</p>
        </div>
      </div>

      {err && <div className="form-error" style={{ marginBottom: 18 }}>{err}</div>}
      {ok && <div className="form-success" style={{ marginBottom: 18 }}>{ok}</div>}

      <div className="card">
        <div className="flex-between">
          <h3 style={{ margin: 0 }}>Loan offer</h3>
          <button className="btn btn-ghost btn-sm" onClick={() => { setSelected(null); setIdImage(null); setErr(''); setOk(''); }}>
            ← All offers
          </button>
        </div>

        <div className="stat" style={{ marginTop: 18 }}>
          <div className="stat-label">Pre-approved loan offer</div>
          <div className="stat-value">{money(app.amount)}</div>
        </div>

        {(app.status === 'preapproved' || app.status === 'rejected') && (
          <div className="mt-2">
            {app.status === 'rejected' && (
              <div className="inline-notice is-error">
                Your ID was not verified{app.rejectReason ? `: ${app.rejectReason}` : ''}. Please re-submit a clear photo of your ID.
              </div>
            )}
            <p className="text-muted">
              To continue, verify your identity with a photo of your ID card. The image is sent to an administrator for review.
            </p>
            <div className="pay-actions" style={{ justifyContent: 'flex-start' }}>
              <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()} disabled={busy === 'id' || idBusy}>
                {idBusy ? 'Loading…' : idImage ? 'Change ID photo' : 'Upload ID photo'}
              </button>
            </div>
            {idImage && (
              <div className="image-preview">
                <img src={idImage} alt="Uploaded ID" />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIdImage(null)}>Remove</button>
              </div>
            )}
            <button type="button" className="btn btn-gold" onClick={submitId} disabled={busy === 'id' || !idImage}>
              {busy === 'id' ? 'Submitting…' : 'Get loan'}
            </button>
          </div>
        )}

        {app.status === 'id_submitted' && (
          <div className="inline-notice is-pending mt-2">
            <span className="inline-notice-dot" />
            <div>
              <strong>Verification in progress.</strong>
              <span className="processed-sub">An administrator is reviewing your ID. You'll be able to add your bank details once it is verified.</span>
            </div>
          </div>
        )}

        {app.status === 'verified' && (
          <div className="mt-2">
            <div className="inline-notice is-ok">
              <span className="inline-notice-dot" />
              <div><strong>Identity verified.</strong> Add your bank details to continue.</div>
            </div>
            <form className="form" style={{ maxWidth: 'none' }} onSubmit={submitBank}>
              <div>
                <label htmlFor="lholder">Account holder name</label>
                <input id="lholder" value={bank.accountHolder} onChange={(e) => setBank({ ...bank, accountHolder: e.target.value })} required />
              </div>
              <div>
                <label htmlFor="lbank">Bank name</label>
                <input id="lbank" value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} required />
              </div>
              <div className="form-row">
                <div>
                  <label htmlFor="lroute">Routing number</label>
                  <input id="lroute" inputMode="numeric" value={bank.routingNumber} onChange={(e) => setBank({ ...bank, routingNumber: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="lacct">Account number</label>
                  <input id="lacct" inputMode="numeric" value={bank.accountNumber} onChange={(e) => setBank({ ...bank, accountNumber: e.target.value })} required />
                </div>
              </div>
              <div>
                <label htmlFor="ltype">Account type</label>
                <select id="ltype" value={bank.accountType} onChange={(e) => setBank({ ...bank, accountType: e.target.value })}>
                  <option value="checking">Checking</option>
                  <option value="savings">Savings</option>
                </select>
              </div>
              <button className="btn btn-gold" type="submit" disabled={busy === 'bank'}>
                {busy === 'bank' ? 'Submitting…' : 'Get loan'}
              </button>
            </form>
          </div>
        )}

        {app.status === 'funded' && (
          <div className="mt-2">
            <div className="inline-notice is-ok">
              <span className="inline-notice-dot" />
              <div>
                <strong>Your loan has been credited to your wallet.</strong>
                <span className="processed-sub">{money(app.amount)} is now available in your cash balance.</span>
              </div>
            </div>
            <Link to="/portal/transactions" className="btn btn-gold">View transactions</Link>
          </div>
        )}

        {app.status === 'pending_funds' && (
          <div className="mt-2">
            <div className="inline-notice is-pending">
              <span className="inline-notice-dot" />
              <div>
                <strong>A minimum of {money(app.minDeposit)} is required in your wallet balance before your loan is processed.</strong>
              </div>
            </div>
            <Link to="/portal/funding" className="btn btn-gold">Go to deposit</Link>
          </div>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickId} style={{ display: 'none' }} />
    </>
  );
}