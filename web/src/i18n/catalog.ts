import en from './en.json';
import ja from './ja.json';
import zhCN from './zh-CN.json';

export type Locale = 'en' | 'ja' | 'zh-CN';

export type Catalog = typeof en;

export const LOCALES: Locale[] = ['en', 'ja', 'zh-CN'];

export const CATALOGS: Record<Locale, Catalog> = {
  en,
  ja,
  'zh-CN': zhCN as Catalog,
};

export const LOCALE_STORAGE_KEY = 'nocturne.locale.v1';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'ja' || value === 'zh-CN';
}

export function detectLocale(languages?: readonly string[]): Locale {
  const list =
    languages ??
    (typeof navigator !== 'undefined'
      ? [...(navigator.languages ?? []), navigator.language].filter(Boolean)
      : []);
  for (const raw of list) {
    const code = String(raw).toLowerCase();
    if (code.startsWith('ja')) return 'ja';
    if (code.startsWith('zh')) return 'zh-CN';
  }
  return 'en';
}

export function readStoredLocale(storage?: Pick<Storage, 'getItem'> | null): Locale | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const value = store?.getItem(LOCALE_STORAGE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredLocale(locale: Locale, storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    store?.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage may be blocked in private mode; the locale still applies for this session.
  }
}

export function flattenKeys(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${key}` : key;
    keys.push(...flattenKeys(child, next));
  }
  return keys.sort();
}

export function resolveKey(catalog: unknown, key: string): string | undefined {
  let current: unknown = catalog;
  for (const part of key.split('.')) {
    if (current === null || typeof current !== 'object' || Array.isArray(current)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

export function interpolate(template: string, values?: Record<string, string | number>): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}

export function translate(locale: Locale, key: string, values?: Record<string, string | number>): string {
  const direct = resolveKey(CATALOGS[locale], key) ?? resolveKey(CATALOGS.en, key);
  if (direct === undefined) return key;
  return interpolate(direct, values);
}

export function getBeuiMessages(locale: Locale): Record<string, Record<string, string>> {
  return CATALOGS[locale].beui;
}
