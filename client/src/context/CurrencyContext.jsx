import { createContext, useContext, useEffect, useState } from 'react';
import {
  CURRENCIES, initCurrency, getCurrency,
  setCurrency as setGlobalCurrency,
  setRates as setGlobalRates,
  fetchLiveRates
} from '../lib/currency.js';

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(initCurrency);
  const [rateVersion, setRateVersion] = useState(0);

  // Refresh FX rates once on load; fall back to the static rates silently.
  useEffect(() => {
    let cancelled = false;
    fetchLiveRates().then((rates) => {
      if (cancelled || !rates) return;
      setGlobalRates(rates);
      setRateVersion((v) => v + 1);
    });
    return () => { cancelled = true; };
  }, []);

  const value = {
    currency,
    rateVersion,
    currencies: CURRENCIES,
    currencyMeta: getCurrency(currency),
    setCurrency: (code) => {
      // Update the module-level value synchronously so the shared money()
      // formatter reflects the new currency on the very next render.
      setGlobalCurrency(code);
      setCurrency(code);
    }
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}