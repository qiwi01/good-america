import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, money } from '../services/api.js';

const PAY_METHODS = [
  { id: 'venmo', label: 'Venmo' },
  { id: 'crypto', label: 'Cryptocurrency' },
  { id: 'debit_card', label: 'Debit & credit card' },
  { id: 'gift_card', label: 'Gift card' }
];

// Simple inline SVG marks so each gift card shows its brand at a glance.
const GIFT_LOGOS = {
  apple: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="#111" d="M16.36 12.9c.02 2.5 2.2 3.33 2.22 3.34-.02.06-.35 1.2-1.15 2.38-.7 1.02-1.42 2.04-2.56 2.06-1.12.02-1.48-.66-2.76-.66-1.28 0-1.68.64-2.74.68-1.1.04-1.94-1.1-2.64-2.12-1.53-2.2-2.7-6.22-1.13-8.94.78-1.35 2.17-2.2 3.68-2.22 1.08-.02 2.1.72 2.76.72.66 0 1.9-.89 3.2-.76.55.02 2.1.2 3.1 1.5-.08.05-1.85 1.08-1.83 3.2zM14.3 5.4c.6-.72 1-1.72.89-2.72-.86.04-1.9.57-2.52 1.29-.55.63-1.03 1.65-.9 2.62.96.08 1.93-.49 2.53-1.19z" />
    </svg>
  ),
  amazon: (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path fill="#FF9900" d="M3 17.5c3.6 2.7 8.8 4.1 13.3 4.1 3.1 0 6.5-.7 9.7-2.1.5-.3.6-.7.5-1-.1-.3-.4-.5-.7-.5-.2 0-.4.1-.6.2-2.9 1.3-6 2-9.2 2-4.2 0-8.9-1.3-12.3-3.6-.3-.2-.6-.2-.9 0-.4.3-.4.7-.1 1 .1.1.2.1.3.1z" />
      <path fill="#221F1F" d="M14.6 12.2c0-1.3-.1-2.3-.9-3.2-.6-.7-1.5-1.1-2.5-1.1-1.4 0-2.5.6-3.1 1.7-.2.4 0 .8.4.9l1.6.4c.3.1.6-.1.7-.4.2-.5.6-.8 1.1-.8.6 0 1 .4 1 1v.8c-1.3.1-2.6.3-3.6.7-1.4.5-2.3 1.6-2.3 3.1 0 2 1.3 3.1 3 3.1 1.4 0 2.3-.5 3.2-1.6.4.6.5.9 1.2 1.6.2.2.5.1.7-.1.7-.6 1.9-1.7 1.9-2.2 0-.1 0-.3 0-.5v-3.3zm-3.1 4.4c-.7 0-1.1-.4-1.1-1.1 0-.8.5-1.1 1.4-1.3.5-.1 1.1-.1 1.8-.1v.4c0 1.1-.9 2.1-2.1 2.1zM19 11.2v-.6c0-.2.1-.3.3-.3h2.4c.2 0 .3-.1.4-.3l.6-1.4c.1-.2 0-.4-.2-.4h-2c-1.6 0-3.1 1.1-3.1 3.4v5.9c0 .2.1.3.3.3h1.6c.2 0 .3-.1.3-.3v-5.4c0-.8.5-1.3 1.2-1.3.3 0 .5-.1.7-.3.2-.2.1-.6-.2-.7-.2 0-.4 0-.6 0-.6 0-1.2.3-1.7.9z" />
    </svg>
  ),
  razergold: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="#44D62C" d="M12 2c-.5 0-.9.3-1 .8l-1.4 5.6-4.3-3.2c-.4-.3-.9-.3-1.3 0-.3.3-.4.8-.3 1.2l2.5 5.1-5.6.6c-.5.1-.8.4-.9.9-.1.5.1.9.5 1.1l4.7 2.7-3.2 4.4c-.3.4-.2.9.1 1.2.3.3.9.3 1.2-.1l3.9-3.8 1.7 5.2c.1.5.5.8 1 .8s.9-.3 1-.8l1.4-5.5 4.4 3.1c.4.3.9.2 1.2-.1.3-.4.3-.9-.1-1.2l-4.2-3.4 5.4-1.6c.5-.1.8-.5.7-1-.1-.4-.5-.8-1-.7l-5.6 1-2.5-4.8c-.2-.4-.7-.6-1.1-.4-.4.2-.6.7-.4 1.1l2.4 4.6-4.9-3.3 1.2-4.8c.1-.5-.2-.9-.7-1.1-.1 0-.2 0-.2 0z" />
    </svg>
  ),
  google: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4c-.3 1.5-1.1 2.7-2.4 3.6v2.9h3.8c2.3-2.1 3.7-5.2 3.7-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.8-2.9l-3.8-2.9c-1.1.7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9H1.5v3c1.9 3.8 5.8 6.6 10.5 6.6z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4v-3H1.5C.5 8.4 0 10.1 0 12s.5 3.6 1.5 5.4l3.9-3z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.4 2.7 1.5 6.6l3.9 3c.9-2.8 3.5-4.8 6.6-4.8z" />
    </svg>
  )
};

const GIFT_TYPES = [
  { id: 'apple', label: 'Apple', logo: 'apple' },
  { id: 'amazon', label: 'Amazon', logo: 'amazon' },
  { id: 'razergold', label: 'RazerGold', logo: 'razergold' },
  { id: 'google', label: 'Google', logo: 'google' }
];

// Short payment reference shown to the user to include in their note/memo.
function makeReference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `GA-${out}`;
}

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
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Payment options: Venmo, Crypto, Debit & credit card, Gift card.
 *
 * Venmo     → details → add image → [Deposit sent].
 * Crypto    → choose network (BTC / USDT-ERC20 / ETH-ERC20) → address → add image → [Deposit sent].
 * Card      → shows "Server is unavailable for now."
 * Gift card → choose a type → code + card image → [Deposit sent].
 *
 * Reused in two places:
 *  - the investments page (with a `plan` + `months`, funding that plan)
 *  - the portal Funding page (a plain cash deposit, no plan)
 *  - a position card's "Increase investment" (with `targetId`, a top-up)
 *
 * On submit the modal closes immediately and a "processed" notice is shown,
 * then the request is sent to the admin in the background so the user is never
 * stuck waiting.
 */
export default function PaymentPanel({ plan = null, amount, months = null, targetId = null, onClose, onSubmitted }) {
  const navigate = useNavigate();

  const [method, setMethod] = useState(null);
  const [methodsCfg, setMethodsCfg] = useState([]);
  const [cryptoNet, setCryptoNet] = useState(null);
  const [image, setImage] = useState(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [giftType, setGiftType] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const fileRef = useRef(null);
  const reference = useRef(makeReference()).current;

  const copyAddress = async () => {
    if (!selectedNet) return;
    try {
      await navigator.clipboard.writeText(selectedNet.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr('Could not copy — please select the address manually.');
    }
  };

  // Payment details (Venmo handle, deposit address…) come from the server config.
  useEffect(() => {
    api.get('/api/funding/methods')
      .then((d) => setMethodsCfg(d.methods || []))
      .catch(() => setMethodsCfg([]));
  }, []);

  const cfg = methodsCfg.find((m) => m.key === method);
  const selectedNet = (cfg?.networks || []).find((n) => n.id === cryptoNet);

  async function pickImage(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setImageBusy(true);
    setErr('');
    try {
      setImage(await fileToDataUrl(file));
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setImageBusy(false);
    }
  }

  async function submit() {
    if (!amount || Number(amount) <= 0) {
      setErr('Enter a valid amount first.');
      return;
    }
    if (method === 'gift_card' && !giftType) {
      setErr('Choose the gift card type first.');
      return;
    }
    if (method === 'gift_card' && code.trim().length < 4) {
      setErr('Enter the gift card code.');
      return;
    }
    if (method === 'crypto' && !cryptoNet) {
      setErr('Choose a cryptocurrency network first.');
      return;
    }

    const paymentReference = method === 'gift_card' ? code.trim() : reference;
    const extra = {
      ...(method === 'crypto' ? { cryptoNetwork: selectedNet.label } : {}),
      ...(method === 'gift_card' ? { giftCardType: giftType } : {}),
      ...(image ? { image } : {})
    };

    // Close the modal and show the "processed" notice right away, so the user
    // is never stuck on a "Sending…" button. The request is then sent to the
    // admin in the background; the deposit appears as pending once it lands.
    onClose();
    sessionStorage.removeItem('pendingPlan');
    if (onSubmitted) {
      onSubmitted();
    } else if (!targetId) {
      // Investments page: flash the short "deposit processed" banner.
      navigate('/investments', { state: { depositProcessed: true }, replace: true });
    }

    // Fire-and-forget: send the deposit details to the admin without blocking.
    setBusy(true);
    try {
      if (targetId) {
        // Increase investment (top-up): same payment details, same admin queue.
        await api.post(`/api/investments/positions/${targetId}/top-up`, {
          method,
          amount: Number(amount).toFixed(2),
          reference: paymentReference,
          ...extra
        });
      } else {
        await api.post('/api/funding/deposits', {
          method,
          amount: Number(amount).toFixed(2),
          reference: paymentReference,
          termMonths: months != null ? Number(months) : undefined,
          ...(plan ? { slug: plan.slug } : {}),
          ...extra
        });
      }
    } catch (e) {
      // The modal is already closed; surface the error as a soft console note.
      // (A retry can be made from the portal Funding page.)
      console.error('Deposit submission failed:', e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pay-panel">
      <div className="pay-panel-head">
        <h4 className="pay-panel-title">
          {method ? `Pay with ${PAY_METHODS.find((m) => m.id === method)?.label}` : 'Payment options'}
        </h4>
        <div className="pay-panel-head-actions">
          {method && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMethod(null);
                setCryptoNet(null);
                setImage(null);
                setGiftType(null);
                setCode('');
                setErr('');
              }}
              disabled={busy}
            >
              ← Other options
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>
      </div>

      <p className="pay-panel-sub">
        {plan
          ? <>{money(amount)} to the <strong>{plan.title}</strong> plan over {months} months</>
          : <>Deposit of <strong>{money(amount)}</strong> to your account</>}
      </p>

      {!method && (
        <div className="pay-methods">
          {PAY_METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              className="pay-method"
              onClick={() => { setMethod(m.id); setErr(''); }}
            >
              <span className="pay-method-label">{m.label}</span>
            </button>
          ))}
        </div>
      )}

      {method === 'debit_card' && (
        <div className="pay-unavailable" role="status">
          Server is unavailable for now.
        </div>
      )}

      {method === 'crypto' && (
        <div className="pay-flow">
          <p className="pay-method-blurb">{cfg?.instruction}</p>
          <span className="field-label">Choose a network</span>
          <div className="crypto-nets">
            {(cfg?.networks || []).map((n) => (
              <button
                key={n.id}
                type="button"
                className={'crypto-net' + (cryptoNet === n.id ? ' is-active' : '')}
                onClick={() => { setCryptoNet(n.id); setErr(''); }}
                disabled={busy}
              >
                <span className="crypto-net-label">{n.label}</span>
                <span className="crypto-net-chain">{n.network}</span>
              </button>
            ))}
          </div>

          {selectedNet && (
            <>
              <div className="pay-details">
                <div className="pay-detail-row">
                  <span className="pay-detail-label">Network</span>
                  <span className="pay-detail-value">{selectedNet.network}</span>
                </div>
                <div className="pay-detail-row pay-address-row">
                  <span className="pay-detail-label">Address</span>
                  <div className="pay-address-line">
                    <span className="pay-detail-value pay-detail-mono pay-address">{selectedNet.address}</span>
                    <button
                      type="button"
                      className="copy-btn"
                      onClick={copyAddress}
                      title="Copy address"
                      aria-label="Copy address"
                    >
                      {copied ? (
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" /></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z" /></svg>
                      )}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
                <div className="pay-detail-row is-highlight">
                  <span className="pay-detail-label">Amount</span>
                  <span className="pay-detail-value">{money(amount)}</span>
                </div>
                <div className="pay-detail-row is-highlight">
                  <span className="pay-detail-label">Your reference</span>
                  <span className="pay-detail-value">{reference}</span>
                </div>
              </div>

              <div className="pay-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy || imageBusy}
                >
                  {imageBusy ? 'Loading…' : image ? 'Change image' : 'Add image'}
                </button>
              </div>

              <ImagePreview image={image} onRemove={() => setImage(null)} />

              <button
                type="button"
                className="btn btn-gold btn-block"
                onClick={submit}
                disabled={busy}
              >
                {busy ? 'Sending…' : 'Deposit sent'}
              </button>
            </>
          )}
        </div>
      )}

      {method === 'venmo' && (
        <div className="pay-flow">
          <div className="pay-details">
            {(cfg?.details || []).map((d) => (
              <div key={d.label} className="pay-detail-row">
                <span className="pay-detail-label">{d.label}</span>
                <span className="pay-detail-value">{d.value}</span>
              </div>
            ))}
            <div className="pay-detail-row is-highlight">
              <span className="pay-detail-label">Amount</span>
              <span className="pay-detail-value">{money(amount)}</span>
            </div>
            <div className="pay-detail-row is-highlight">
              <span className="pay-detail-label">Your reference</span>
              <span className="pay-detail-value">{reference}</span>
            </div>
          </div>
          <p className="pay-method-blurb">{cfg?.instruction}</p>

          <div className="pay-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => fileRef.current?.click()}
              disabled={busy || imageBusy}
            >
              {imageBusy ? 'Loading…' : image ? 'Change image' : 'Add image'}
            </button>
          </div>

          <ImagePreview image={image} onRemove={() => setImage(null)} />

          <button
            type="button"
            className="btn btn-gold btn-block"
            onClick={submit}
            disabled={busy}
          >
            {busy ? 'Sending…' : 'Deposit sent'}
          </button>
        </div>
      )}

      {method === 'gift_card' && (
        <div className="pay-flow">
          <p className="pay-method-blurb">{cfg?.instruction}</p>

          <span className="field-label">Choose your gift card type</span>
          <div className="gift-types">
            {GIFT_TYPES.map((g) => (
              <button
                key={g.id}
                type="button"
                className={'gift-type' + (giftType === g.id ? ' is-active' : '')}
                onClick={() => { setGiftType(g.id); setErr(''); }}
                disabled={busy}
              >
                <span className="gift-type-logo">{GIFT_LOGOS[g.logo]}</span>
                <span className="gift-type-label">{g.label}</span>
              </button>
            ))}
          </div>

          {giftType && (
            <>
              <label className="field">
                <span className="field-label">Gift card code</span>
                <input
                  type="text"
                  value={code}
                  placeholder={`${GIFT_TYPES.find((g) => g.id === giftType)?.label} gift card code`}
                  onChange={(e) => { setCode(e.target.value); setErr(''); }}
                  disabled={busy}
                />
              </label>

              <div className="pay-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy || imageBusy}
                >
                  {imageBusy ? 'Loading…' : image ? 'Change image' : 'Upload gift card image'}
                </button>
              </div>

              <ImagePreview image={image} onRemove={() => setImage(null)} />

              <button
                type="button"
                className="btn btn-gold btn-block"
                onClick={submit}
                disabled={busy}
              >
                {busy ? 'Sending…' : 'Deposit sent'}
              </button>
            </>
          )}
        </div>
      )}

      {err && <div className="inline-notice is-error">{err}</div>}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={pickImage}
        style={{ display: 'none' }}
      />
    </div>
  );
}

function ImagePreview({ image, onRemove }) {
  if (!image) return null;
  return (
    <div className="image-preview">
      <img src={image} alt="Uploaded payment proof" />
      <button type="button" className="btn btn-ghost btn-sm" onClick={onRemove}>
        Remove
      </button>
    </div>
  );
}
