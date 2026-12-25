import { LocaleProvider } from '@/components/beui/lib/i18n';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  CATALOGS,
  detectLocale,
  getBeuiMessages,
  readStoredLocale,
  translate,
  writeStoredLocale,
  type Catalog,
  type Locale,
} from './catalog';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
  catalog: Catalog;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale ?? readStoredLocale() ?? detectLocale());

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    writeStoredLocale(next);
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, values) => translate(locale, key, values),
      catalog: CATALOGS[locale],
    }),
    [locale, setLocale],
  );

  const beuiMessages = useMemo(() => getBeuiMessages(locale), [locale]);

  return (
    <I18nContext.Provider value={value}>
      <LocaleProvider locale={locale} messages={beuiMessages}>
        {children}
      </LocaleProvider>
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
