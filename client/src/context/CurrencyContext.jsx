import { createContext, useContext, useEffect, useState } from 'react';
import {
  CURRENCIES, initCurrency, getCurrency, normalizeCode,
  setCurrency as setGlobalCurrency,
  setRates as setGlobalRates,
  fetchLiveRates
} from '../lib/currency.js';
import { api } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const { user } = useAuth();
  const [code, setCode] = useState(initCurrency);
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

  // The currency is a per-account preference as well as a browser choice:
  //  - if the account saved a non-default currency, adopt it on sign-in
  //  - otherwise push the local choice up so notifications and DMs match it
  useEffect(() => {
    if (!user) return;
    const saved = normalizeCode(user.currency);
    if (saved !== 'USD' && saved !== code) {
      setGlobalCurrency(saved);
      setCode(saved);
    } else if (saved !== code) {
      api.put('/account/currency', { currency: code }).catch(() => {});
    }
    // Only react to the signed-in account and its stored preference.
  }, [user?.id, user?.currency]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = {
    currency: code,
    rateVersion,
    currencies: CURRENCIES,
    currencyMeta: getCurrency(code),
    setCurrency: (next) => {
      const normalized = normalizeCode(next);
      // Update the module-level value synchronously so the shared money()
      // formatter reflects the new currency on the very next render.
      setGlobalCurrency(normalized);
      setCode(normalized);
      if (user) api.put('/account/currency', { currency: normalized }).catch(() => {});
    }
  };

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
