import { createContext, useContext, useState } from 'react';
import { CURRENCIES, initCurrency, setCurrency as setGlobalCurrency, getCurrency } from '../lib/currency.js';

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const [currency, setCurrency] = useState(initCurrency);

  const value = {
    currency,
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