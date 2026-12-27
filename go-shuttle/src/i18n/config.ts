/** Enabled and prepared languages. Add a locale here and a message folder to launch it. */
export const locales = ['de', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'de';
export const preparedLocales = ['ar', 'fr', 'tr', 'es'] as const;
export const rtlLocales: readonly string[] = ['ar'];
export const localeNames: Record<string, string> = { de: 'Deutsch', en: 'English', ar: 'العربية', fr: 'Français', tr: 'Türkçe', es: 'Español' };
export const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value);
/** Picks the text for a locale, falling back to English for prepared-but-untranslated languages. */
export const pick = <T>(map: { de: T; en: T }, locale: string): T => (locale === 'de' ? map.de : map.en);
