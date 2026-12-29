import { afterEach, describe, expect, it, vi } from 'vitest';
import { arCount, initialLang } from './i18n';

function visitor({ search = '', saved = {} as Record<string, string>, languages = ['en-GB'], timeZone = 'Europe/London' }) {
  const store = new Map(Object.entries(saved));
  vi.stubGlobal('location', { search });
  vi.stubGlobal('localStorage', {
    get length() { return store.size; },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  });
  vi.stubGlobal('navigator', { languages, language: languages[0] });
  const real = Intl.DateTimeFormat;
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(((...args: ConstructorParameters<typeof real>) => {
    const f = new real(...args);
    const resolved = f.resolvedOptions();
    return Object.assign(f, { resolvedOptions: () => ({ ...resolved, timeZone }) });
  }) as unknown as typeof Intl.DateTimeFormat);
  return store;
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('initialLang', () => {
  it('gives a new English visitor English', () => {
    visitor({});
    expect(initialLang()).toBe('en');
  });

  it('gives Arabic to a device set to Arabic', () => {
    visitor({ languages: ['ar-JO', 'en-US'] });
    expect(initialLang()).toBe('ar');
  });

  it('gives Arabic in an Arab time zone even when the phone is in English', () => {
    visitor({ languages: ['en-US'], timeZone: 'Asia/Amman' });
    expect(initialLang()).toBe('ar');
  });

  it('keeps Arabic for returning visitors who never changed the language', () => {
    visitor({ saved: { 'fpl-edge-team': '123' } });
    expect(initialLang()).toBe('ar');
  });

  it('respects a saved choice', () => {
    visitor({ saved: { 'fpl-edge-lang': 'en' }, languages: ['ar'] });
    expect(initialLang()).toBe('en');
  });

  it('lets ?lang= in a link override everything and remembers it', () => {
    const store = visitor({ search: '?lang=en', saved: { 'fpl-edge-lang': 'ar' } });
    expect(initialLang()).toBe('en');
    expect(store.get('fpl-edge-lang')).toBe('en');
  });
});

describe('arCount', () => {
  it('uses the plural for 3 to 10 and the singular from 11 up', () => {
    expect(arCount('بـ8 جولات من 17')).toBe('بـ8 جولات من 17');
    expect(arCount('17 جولات')).toBe('17 جولة');
    expect(arCount('جبت 5 نقطة')).toBe('جبت 5 نقاط');
    expect(arCount('عندك 5 تبديل مجاني')).toBe('عندك 5 تبديلات مجانية');
    expect(arCount('عندك 1 تبديل مجاني')).toBe('عندك 1 تبديل مجاني');
  });
  it('leaves decimals alone', () => {
    expect(arCount('حوالي 3.4 نقطة')).toBe('حوالي 3.4 نقطة');
  });
});
