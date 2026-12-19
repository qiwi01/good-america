import { useCurrency } from '../context/CurrencyContext.jsx';

export default function CurrencySelect() {
  const { currency, setCurrency, currencies } = useCurrency();

  return (
    <select
      className="currency-select"
      value={currency}
      onChange={(e) => setCurrency(e.target.value)}
      aria-label="Select your country and currency"
      title="Country & currency — every amount on the site is shown in this currency"
    >
      {currencies.map((c) => (
        <option key={c.code} value={c.code}>
          {c.flag} {c.code} — {c.country}
        </option>
      ))}
    </select>
  );
}