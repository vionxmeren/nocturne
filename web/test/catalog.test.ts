import { describe, expect, it } from 'vitest';
import {
  CATALOGS,
  LOCALES,
  LOCALE_STORAGE_KEY,
  detectLocale,
  flattenKeys,
  getBeuiMessages,
  interpolate,
  isLocale,
  readStoredLocale,
  resolveKey,
  translate,
  writeStoredLocale,
} from '../src/i18n/catalog';

function placeholders(key: string): string[] {
  return [...key.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort();
}

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('UI catalog parity', () => {
  it('keeps English, Japanese and Simplified Chinese keys identical', () => {
    const en = flattenKeys(CATALOGS.en);
    const ja = flattenKeys(CATALOGS.ja);
    const zh = flattenKeys(CATALOGS['zh-CN']);
    expect(ja).toEqual(en);
    expect(zh).toEqual(en);
    expect(en.length).toBeGreaterThan(300);
  });

  it('uses the same interpolation placeholders in every locale', () => {
    for (const key of flattenKeys(CATALOGS.en)) {
      const en = resolveKey(CATALOGS.en, key) ?? '';
      const expected = placeholders(en);
      for (const locale of ['ja', 'zh-CN'] as const) {
        const value = resolveKey(CATALOGS[locale], key) ?? '';
        expect(placeholders(value), `${locale}:${key}`).toEqual(expected);
      }
    }
  });

  it('keeps inspector title strings distinct from the layer title field', () => {
    expect(CATALOGS.en.inspector.title).toBe('Inspector');
    expect(CATALOGS.en.inspector.titleProp).toBe('Title');
    expect(CATALOGS.en.timeline.title).toBe('Timeline');
    expect(CATALOGS.en.settings.title).toBe('Settings');
    expect(CATALOGS.en.shortcuts.title).toBe('Keyboard shortcuts');
    expect(CATALOGS.ja.inspector.title).toBe('インスペクター');
    expect(CATALOGS['zh-CN'].inspector.title).toBe('检查器');
  });

  it('has non-empty strings everywhere', () => {
    for (const locale of LOCALES) {
      for (const key of flattenKeys(CATALOGS[locale])) {
        const value = resolveKey(CATALOGS[locale], key);
        expect(typeof value === 'string' && value.trim().length > 0, `${locale}:${key}`).toBe(true);
      }
    }
  });

  it('never stores corrupted question-mark placeholders in translated catalogs', () => {
    for (const locale of ['ja', 'zh-CN'] as const) {
      for (const key of flattenKeys(CATALOGS[locale])) {
        const value = resolveKey(CATALOGS[locale], key) ?? '';
        const corrupted = /^\?+$/.test(value) || /\?{2,}/.test(value);
        expect(corrupted, `${locale}:${key} is ${JSON.stringify(value)}`).toBe(false);
      }
    }
  });

  it('covers every beUI message namespace used by vendored components', () => {
    const namespaces = [
      'tabs',
      'statefulButton',
      'animatedSidebar',
      'animatedToastStack',
      'checkbox',
      'commandPalette',
      'contextMenu',
      'morphingModal',
      'pagination',
      'breadcrumb',
      'colorPicker',
    ];
    const expectedKeys = flattenKeys(CATALOGS.en.beui);
    for (const locale of LOCALES) {
      const messages = getBeuiMessages(locale);
      for (const namespace of namespaces) {
        expect(messages[namespace], `${locale}:${namespace}`).toBeTruthy();
      }
      for (const key of expectedKeys) {
        expect(resolveKey(CATALOGS[locale].beui, key), `${locale}:beui.${key}`).toBeTruthy();
      }
    }
  });
});

describe('catalog helpers', () => {
  it('detects Japanese and Chinese browser languages, defaulting to English', () => {
    expect(detectLocale(['ja-JP', 'en-US'])).toBe('ja');
    expect(detectLocale(['zh-Hans-CN'])).toBe('zh-CN');
    expect(detectLocale(['fr-FR', 'en'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });

  it('interpolates named placeholders and leaves unknown ones alone', () => {
    expect(interpolate('Added {count} layers for {name}', { count: 2 })).toBe('Added 2 layers for {name}');
    expect(translate('en', 'toast.addedTemplate', { name: 'Hero' })).toBe('Added Hero');
    expect(translate('ja', 'toast.addedTemplate', { name: 'Hero' })).toBe('Hero を追加しました');
    expect(translate('zh-CN', 'toast.addedTemplate', { name: 'Hero' })).toBe('已添加Hero');
    expect(translate('en', 'missing.key')).toBe('missing.key');
  });

  it('reads and writes the locale through storage safely', () => {
    const storage = memoryStorage();
    expect(readStoredLocale(storage)).toBeNull();
    writeStoredLocale('ja', storage);
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('ja');
    expect(readStoredLocale(storage)).toBe('ja');
    storage.setItem(LOCALE_STORAGE_KEY, 'xx');
    expect(readStoredLocale(storage)).toBeNull();
    expect(isLocale('zh-CN')).toBe(true);
    expect(isLocale('de')).toBe(false);
  });

  it('survives throwing storage', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readStoredLocale(broken)).toBeNull();
    expect(() => writeStoredLocale('en', broken)).not.toThrow();
  });
});
