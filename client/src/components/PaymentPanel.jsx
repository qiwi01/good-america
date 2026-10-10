import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, money } from '../services/api.js';

const PAY_METHODS = [
  { id: 'venmo', label: 'Venmo' },
  { id: 'crypto', label: 'Cryptocurrency' },
  { id: 'debit_card', label: 'Debit & credit card' },
  { id: 'gift_card', label: 'Gift card' }
];

const GIFT_TYPES = [
  { id: 'apple', label: 'Apple' },
  { id: 'amazon', label: 'Amazon' },
  { id: 'razergold', label: 'RazerGold' },
  { id: 'google', label: 'Google' }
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
 * Payment options: Venmo, Cryptocurrency, Debit & credit card, Gift card.
 *
 * Venmo / crypto: details → [I have sent the money] + [Add image] → [Deposit sent].
 * Debit & credit card: shows "Server is unavailable for now."
 * Gift card: choose a type → code + card image → [Deposit sent].
 *
 * On success the user is redirected to the investments page, where their
 * deposit appears above the plans as "waiting for confirmation".
 */
export default function PaymentPanel({ plan, amount, months, onClose }) {
  const navigate = useNavigate();

  const [method, setMethod] = useState(null);
  const [methodsCfg, setMethodsCfg] = useState([]);
  const [sentAck, setSentAck] = useState(false);
  const [image, setImage] = useState(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [giftType, setGiftType] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef(null);
  const reference = useRef(makeReference()).current;

  // Payment details (Venmo handle, deposit address…) come from the server config.
  useEffect(() => {
    api.get('/api/funding/methods')
      .then((d) => setMethodsCfg(d.methods || []))
      .catch(() => setMethodsCfg([]));
  }, []);

  const cfg = methodsCfg.find((m) => m.key === method);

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
    if (method === 'gift_card' && !giftType) {
      setErr('Choose the gift card type first.');
      return;
    }
    if (method === 'gift_card' && code.trim().length < 4) {
      setErr('Enter the gift card code.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/funding/deposits', {
        method,
        amount: Number(amount).toFixed(2),
        reference: method === 'gift_card' ? code.trim() : reference,
        slug: plan.slug,
        termMonths: Number(months),
        ...(method === 'gift_card' ? { giftCardType: giftType } : {}),
        ...(image ? { image } : {})
      });
      sessionStorage.removeItem('pendingPlan');
      navigate('/investments');
    } catch (e) {
      setErr(e.message);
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
                setSentAck(false);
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
        {money(amount)} to the <strong>{plan.title}</strong> plan over {months} months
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

      {(method === 'venmo' || method === 'crypto') && (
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
              className={'btn' + (sentAck ? ' btn-outline is-done' : ' btn-gold')}
              onClick={() => setSentAck(true)}
              disabled={busy}
            >
              {sentAck ? '✓ Payment marked as sent' : 'I have sent the money'}
            </button>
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
            disabled={busy || !sentAck}
            title={sentAck ? '' : 'Press "I have sent the money" first'}
          >
            {busy ? 'Sending…' : 'Deposit sent'}
          </button>
          {!sentAck && (
            <p className="pay-hint">Press “I have sent the money” first, then “Deposit sent”.</p>
          )}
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
                {g.label}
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
