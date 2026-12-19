import { useState, useMemo, useEffect, useRef } from 'react';
import { money } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';
import PaymentPanel from './PaymentPanel.jsx';
import { useCurrency } from '../context/CurrencyContext.jsx';
import { inputAmount, parseAmount, formatUsd } from '../lib/currency.js';

export const METHODS = [
  { id: 'venmo', label: 'Venmo', placeholder: 'Venmo transaction ID' },
  { id: 'crypto', label: 'Cryptocurrency', placeholder: 'e.g. 0x9f2ca41b (transaction hash)' },
  { id: 'gift_card', label: 'Gift card', placeholder: 'Gift card code' },
  { id: 'debit_card', label: 'Debit & credit card', placeholder: 'Card payment reference' },
  // Legacy rows only — no longer offered anywhere.
  { id: 'zelle', label: 'Zelle', placeholder: 'Zelle confirmation number' }
];

/** Mirrors the server's projection exactly: monthly rate, hourly compounding. */
export function projectOutcome(amountStr, ratePct, months) {
  const principal = Number(amountStr);
  if (!principal || principal <= 0) return null;
  const rate = Number(ratePct) / 100; // monthly rate as a decimal
  const hours = Math.round(Number(months) * 730.5);
  const total = principal * Math.pow(1 + rate, hours / 730.5);
  return { principal, months, rate: Number(ratePct), total, interest: total - principal };
}

/**
 * Choose an amount and a term, see the outcome, then pay.
 * Not signed in -> go to /login and come back to the same selection.
 * Signed in     -> payment options, then "Deposit sent".
 */
export default function ProjectionCalculator({ plans, selectedPlan, onSelectPlan }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { currency, currencyMeta } = useCurrency();

  const [internalSlug, setInternalSlug] = useState(plans[0]?.slug || '');
  // When the parent controls selection (the Investments page cards), honour it;
  // otherwise fall back to the calculator's own state.
  const slug = selectedPlan || internalSlug;
  const plan = plans.find((p) => p.slug === slug) || plans[0];

  const min = Number(plan?.minAmount || 0);
  const max = Number(plan?.maxAmount || 0);
  const minMonths = plan?.minTermMonths || 2;
  const maxMonths = plan?.maxTermMonths || 60;

  // `amount` is the USD ledger value; `amountText` is exactly what the visitor
  // typed, in their selected currency. Keeping both means decimals can be
  // entered and the figure never drifts while typing.
  const [amount, setAmount] = useState(String(min || 100));
  const [amountText, setAmountText] = useState(() => inputAmount(String(min || 100), currency));
  const [months, setMonths] = useState(minMonths);
  const [payOpen, setPayOpen] = useState(false);
  const [banner, setBanner] = useState(null);
  const [amountError, setAmountError] = useState('');

  const currencyRef = useRef(currency);

  function changeAmountText(text) {
    const cleaned = String(text).replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
    setAmountText(cleaned);
    setAmount(parseAmount(cleaned, currency));
    setAmountError('');
  }

  function applyUsd(nextUsd) {
    setAmount(nextUsd);
    setAmountText(inputAmount(nextUsd, currency));
  }

  // Re-denominate the typed figure when the visitor switches currency (the app
  // usually remounts on a currency change, so this is a safety net).
  useEffect(() => {
    if (currencyRef.current === currency) return;
    currencyRef.current = currency;
    setAmountText(amount ? inputAmount(amount, currency) : '');
  }, [currency, amount]);

  function changePlan(nextSlug) {
    const next = plans.find((p) => p.slug === nextSlug);
    setInternalSlug(nextSlug);
    if (onSelectPlan) onSelectPlan(nextSlug);
    setPayOpen(false);
    setBanner(null);
    setAmountError('');
    if (!next) return;
    const nMin = Number(next.minAmount);
    const currentUsd = Number(amount);
    if (!currentUsd || currentUsd < nMin) {
      applyUsd(String(nMin));
    } else if (next.maxAmount && currentUsd > Number(next.maxAmount)) {
      applyUsd(String(Number(next.maxAmount)));
    }
  }

  // If the visitor picked a plan before being sent to /login, restore it so they
  // do not have to choose again after signing in.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('pendingPlan') || 'null');
      if (!saved || !plans.length) return;
      const match = plans.find((p) => p.slug === saved.slug);
      if (!match) return;
      setInternalSlug(saved.slug);
      if (onSelectPlan) onSelectPlan(saved.slug);
      if (saved.amount) applyUsd(String(saved.amount));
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
            <span className="amount-prefix">{currencyMeta.symbol}</span>
            <input
              inputMode="decimal"
              placeholder="0"
              value={amountText}
              onChange={(e) => changeAmountText(e.target.value)}
            />
          </div>
          <span className="field-hint">
            Between {money(min)} and {max ? money(max) : 'any amount'}
          </span>
          {currency !== 'USD' && Number(amount) > 0 && (
            <span className="field-hint">
              Ledger amount: {formatUsd(amount)} USD — the currency your investment is recorded in.
            </span>
          )}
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
            <span className="calc-result-label">Monthly rate</span>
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

      <button type="button" className="btn btn-gold btn-block" onClick={handlePay}>
        Pay
      </button>

      {payOpen && (
        <div className="pay-modal" role="dialog" aria-modal="true">
          <div className="pay-modal-backdrop" onClick={() => setPayOpen(false)} />
          <div className="pay-modal-body">
            <PaymentPanel
              plan={plan}
              amount={amount}
              months={months}
              onClose={() => setPayOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
