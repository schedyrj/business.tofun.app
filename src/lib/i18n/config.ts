import type { Locale } from '../types';

export const LOCALES: Locale[] = ['az', 'en', 'ru', 'tr'];
export const DEFAULT_LOCALE: Locale = 'az';
export const LOCALE_COOKIE = 'tf_locale';

/** `Intl` üçün tam teq — tarix və rəqəm formatları. */
export const INTL_LOCALE: Record<Locale, string> = {
  az: 'az-Latn-AZ',
  en: 'en-GB',
  ru: 'ru-RU',
  tr: 'tr-TR',
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as string[]).includes(value);
}
