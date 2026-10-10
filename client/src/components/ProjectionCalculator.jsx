import { useState, useMemo, useEffect } from 'react';
import { api, money } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';

export const METHODS = [
  {
    id: 'crypto',
    label: 'Cryptocurrency',
    blurb: 'Send the exact amount to the platform deposit address, then submit your transaction hash.',
    placeholder: 'e.g. 0x9f2ca41b (transaction hash)'
  },
  {
    id: 'zelle',
    label: 'Zelle',
    blurb: 'Send the exact amount to the business Zelle handle, then submit your Zelle confirmation number.',
    placeholder: 'Zelle confirmation number'
  },
  {
    id: 'venmo',
    label: 'Venmo',
    blurb: 'Send the exact amount to the business Venmo account, then submit your transaction ID.',
    placeholder: 'Venmo transaction ID'
  },
  {
    id: 'debit_card',
    label: 'Debit card',
    blurb: 'Send the exact amount using the card details provided by support, then submit your payment reference.',
    placeholder: 'Card payment reference'
  }
];

function referencePlaceholder(methodId) {
  const m = METHODS.find((x) => x.id === methodId);
  return m ? m.placeholder : 'Payment reference or transaction ID';
}

/** Mirrors the server's projection exactly: hourly compounding + term bonus. */
export function projectOutcome(amountStr, ratePct, months) {
  const principal = Number(amountStr);
  if (!principal || principal <= 0) return null;
  const years = Math.floor(Number(months) / 12);
  const rate = (Number(ratePct) * 100 + 50 * years) / 10000;
  const hours = Math.round(Number(months) * 30.4375 * 24);
  const total = principal * Math.pow(1 + rate, hours / 8760);
  return { principal, months, rate: rate * 100, total, interest: total - principal };
}

/**
 * Choose an amount and a term, see the outcome, then pay.
 * Not signed in -> go to /login and come back to the same selection.
 * Signed in     -> payment options, then "I have sent the money".
 */
export default function ProjectionCalculator({ plans }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [slug, setSlug] = useState(plans[0]?.slug || '');
  const plan = plans.find((p) => p.slug === slug) || plans[0];

  const min = Number(plan?.minAmount || 0);
  const max = Number(plan?.maxAmount || 0);
  const minMonths = plan?.minTermMonths || 2;
  const maxMonths = plan?.maxTermMonths || 60;

  const [amount, setAmount] = useState(String(min || 100));
  const [months, setMonths] = useState(minMonths);
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState('crypto');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);
  const [amountError, setAmountError] = useState('');

  function changePlan(nextSlug) {
    const next = plans.find((p) => p.slug === nextSlug);
    setSlug(nextSlug);
    setPayOpen(false);
    setBanner(null);
    setAmountError('');
    if (!next) return;
    const nMin = Number(next.minAmount);
    setAmount((cur) => {
      const n = Number(cur);
      if (!n || n < nMin) return String(nMin);
      if (next.maxAmount && n > Number(next.maxAmount)) return next.maxAmount;
      return cur;
    });
  }

  // If the visitor picked a plan before being sent to /login, restore it so they
  // do not have to choose again after signing in.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('pendingPlan') || 'null');
      if (!saved || !plans.length) return;
      const match = plans.find((p) => p.slug === saved.slug);
      if (!match) return;
      setSlug(saved.slug);
      if (saved.amount) setAmount(String(saved.amount));
      if (saved.months) setMonths(Number(saved.months));
    } catch { /* ignore a malformed saved selection */ }
  }, [plans]);

  const projection = useMemo(
    () => projectOutcome(amount, plan?.rate, months),
    [amount, months, plan]
  );

  function handlePay() {
    const n = Number(amount);
    if (!n || n < min) {
      setAmountError(`Minimum for the ${plan.title} plan is ${money(min)}`);
      return;
    }
    if (max && n > max) {
      setAmountError(`Maximum for the ${plan.title} plan is ${money(max)}`);
      return;
    }
    setAmountError('');

    sessionStorage.setItem(
      'pendingPlan',
      JSON.stringify({ slug: plan.slug, amount: String(n), months: Number(months) })
    );

    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/investments')}`);
      return;
    }
    setPayOpen(true);
    setBanner(null);
  }

  async function handleSent() {
    if (reference.trim().length < 4) {
      setBanner({ type: 'error', message: 'Enter the payment reference or transaction ID you were given.' });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await api.post('/api/funding/deposits', {
        method,
        amount: Number(amount).toFixed(2),
        reference: reference.trim(),
        slug: plan.slug,
        termMonths: Number(months)
      });
      sessionStorage.removeItem('pendingPlan');
      setBanner({
        type: 'pending',
        message: `Deposit waiting for confirmation — your ${plan.title} investment of ${money(amount)} is pending review.`
      });
      setPayOpen(false);
      setReference('');
    } catch (err) {
      setBanner({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  if (!plan) return null;

  return (
    <div className="card calc-card">
      <h3 className="calc-title">Work out your outcome</h3>
      <p className="calc-sub">
        Choose a plan, enter any amount within its range, and pick a term from {minMonths} months to{' '}
        {(maxMonths / 12).toFixed(0)} years.
      </p>

      <div className="calc-plan-tabs">
        {plans.map((p) => (
          <button
            key={p.slug}
            type="button"
            className={'plan-tab' + (p.slug === slug ? ' is-active' : '')}
            onClick={() => changePlan(p.slug)}
          >
            <span className="plan-tab-name">{p.title}</span>
            <span className="plan-tab-band">
              {money(p.minAmount)} – {p.maxAmount ? money(p.maxAmount) : 'no limit'}
            </span>
          </button>
        ))}
      </div>

      <div className="calc-grid">
        <label className="field">
          <span className="field-label">Amount to invest</span>
          <div className="amount-input">
            <span className="amount-prefix">$</span>
            <input
              type="number"
              min={min}
              max={max || undefined}
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setAmountError('');
              }}
            />
          </div>
          <span className="field-hint">
            Between {money(min)} and {max ? money(max) : 'any amount'}
          </span>
          {amountError && <span className="field-error">{amountError}</span>}
        </label>

        <label className="field">
          <span className="field-label">
            Investment term: <strong>{months} months</strong>
            {months >= 12 ? ` (${(months / 12).toFixed(months % 12 ? 1 : 0)} years)` : ''}
          </span>
          <input
            type="range"
            min={minMonths}
            max={maxMonths}
            step="1"
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="term-slider"
          />
          <span className="field-hint">
            {minMonths} months minimum, {(maxMonths / 12).toFixed(0)} years maximum
          </span>
        </label>
      </div>

      {projection && (
        <div className="calc-result">
          <div className="calc-result-item">
            <span className="calc-result-label">You invest</span>
            <span className="calc-result-value">{money(projection.principal)}</span>
          </div>
          <div className="calc-result-item">
            <span className="calc-result-label">Annual rate</span>
            <span className="calc-result-value">{projection.rate.toFixed(2)}%</span>
          </div>
          <div className="calc-result-item is-gold">
            <span className="calc-result-label">Interest earned</span>
            <span className="calc-result-value">{money(projection.interest)}</span>
          </div>
          <div className="calc-result-item is-gold">
            <span className="calc-result-label">Total at the end</span>
            <span className="calc-result-value">{money(projection.total)}</span>
          </div>
        </div>
      )}

      {banner && (
        <div className={`inline-notice is-${banner.type}`} role="status">
          {banner.type === 'pending' && <span className="inline-notice-dot" />}
          {banner.message}
        </div>
      )}

      <button type="button" className="btn btn-gold btn-block" onClick={handlePay} disabled={busy}>
        {busy ? 'Sending…' : 'Pay'}
      </button>

      {payOpen && (
        <div className="pay-panel">
          <h4 className="pay-panel-title">Choose how to send {money(amount)}</h4>
          <div className="pay-methods">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={'pay-method' + (method === m.id ? ' is-active' : '')}
                onClick={() => setMethod(m.id)}
              >
                <span className="pay-method-label">{m.label}</span>
              </button>
            ))}
          </div>
          <p className="pay-method-blurb">{METHODS.find((m) => m.id === method)?.blurb}</p>
          <label className="field">
            <span className="field-label">Payment reference or transaction ID</span>
            <input
              type="text"
              value={reference}
              placeholder={referencePlaceholder(method)}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <div className="pay-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setPayOpen(false)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn btn-gold" onClick={handleSent} disabled={busy}>
              I have sent the money
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
