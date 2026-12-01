/**
 * Translations. Each area has a file in ./messages with its English texts (`en`) and the
 * Finnish ones (`fi`). `fi` is typed with Messages<typeof en>, so a missing or extra
 * Finnish key fails the TypeScript check instead of showing up in the app.
 *
 * In components:  const { t, tn, formatDate } = useT();
 *                 t('nav.home'), t('progress.earned', { n: 12 }), tn('common.courses', 3)
 * Outside React:  translate('common.error')
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as common from './messages/common';
import * as nav from './messages/nav';
import * as home from './messages/home';
import * as auth from './messages/auth';
import * as progress from './messages/progress';
import * as curriculum from './messages/curriculum';
import * as reviews from './messages/reviews';
import * as electives from './messages/electives';
import * as calendar from './messages/calendar';
import * as budget from './messages/budget';
import * as character from './messages/character';
import * as assistant from './messages/assistant';
import * as profile from './messages/profile';
import * as errors from './messages/errors';

export type Lang = 'en' | 'fi';
export const LANGUAGES: { id: Lang; label: string }[] = [
  { id: 'fi', label: 'Suomi' },
  { id: 'en', label: 'English' },
];

const en = {
  ...common.en, ...nav.en, ...home.en, ...auth.en, ...progress.en, ...curriculum.en, ...reviews.en,
  ...electives.en, ...calendar.en, ...budget.en, ...character.en, ...assistant.en, ...profile.en, ...errors.en,
};
const fi: Record<MessageKey, string> = {
  ...common.fi, ...nav.fi, ...home.fi, ...auth.fi, ...progress.fi, ...curriculum.fi, ...reviews.fi,
  ...electives.fi, ...calendar.fi, ...budget.fi, ...character.fi, ...assistant.fi, ...profile.fi, ...errors.fi,
};

export type MessageKey = keyof typeof en;
/** Keys that come as a pair 'x.one' / 'x.other', used with tn('x', count) */
export type PluralKey = { [K in MessageKey]: K extends `${infer Base}.one` ? Base : never }[MessageKey];
type Vars = Record<string, string | number>;

const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, fi };
export const LOCALES: Record<Lang, string> = { en: 'en-GB', fi: 'fi-FI' };

const browserLanguage = (): Lang =>
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('fi') ? 'fi' : 'en';

interface LanguageState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

/** First visit: the browser's language. After that, the user's choice (saved in localStorage). */
export const useLanguageStore = create<LanguageState>()(
  persist((set) => ({ lang: browserLanguage(), setLang: (lang) => set({ lang }) }), { name: 'eduquest-language' }),
);

const syncDocumentLanguage = (lang: Lang) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
};
syncDocumentLanguage(useLanguageStore.getState().lang);
useLanguageStore.subscribe((state) => syncDocumentLanguage(state.lang));

export const format = (lang: Lang, key: MessageKey, vars?: Vars): string => {
  const text = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? formatNumber(lang, value) : value;
  });
};

const formatNumber = (lang: Lang, value: number, maxDecimals = 1) =>
  value.toLocaleString(LOCALES[lang], { maximumFractionDigits: maxDecimals });

/** For code outside components (stores, services). Components use useT(). */
export const translate = (key: MessageKey, vars?: Vars) => format(useLanguageStore.getState().lang, key, vars);

export const useT = () => {
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  return useMemo(() => {
    const locale = LOCALES[lang];
    const t = (key: MessageKey, vars?: Vars) => format(lang, key, vars);
    return {
      lang,
      setLang,
      locale,
      t,
      /** Singular or plural: tn('common.courses', 3) uses 'common.courses.other' with {n} = 3 */
      tn: (base: PluralKey, n: number, vars?: Vars) =>
        format(lang, `${base}.${n === 1 ? 'one' : 'other'}` as MessageKey, { n, ...vars }),
      formatNumber: (value: number, maxDecimals = 1) => formatNumber(lang, value, maxDecimals),
      formatDate: (value: string | number | Date, options?: Intl.DateTimeFormatOptions) =>
        new Date(value).toLocaleDateString(locale, options ?? { day: 'numeric', month: 'numeric', year: 'numeric' }),
    };
  }, [lang, setLang]);
};

export type Translator = ReturnType<typeof useT>;
