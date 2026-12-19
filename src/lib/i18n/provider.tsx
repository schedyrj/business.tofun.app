'use client';

import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';

import type az from '@/messages/az.json';
import type webAz from '@/messages/web/az.json';
import type { Locale } from '../types';
import { INTL_LOCALE, LOCALE_COOKIE } from './config';
import { formatIcu } from './icu';

export type Messages = typeof az & typeof webAz;
export type MessageKey = keyof Messages;
export type Params = Record<string, string | number>;

type Ctx = {
  locale: Locale;
  intl: string;
  t: (key: MessageKey, params?: Params) => string;
  setLocale: (locale: Locale) => void;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const t = useCallback(
    (key: MessageKey, params?: Params) => {
      const template = (messages[key] as string | undefined) ?? String(key);
      return formatIcu(template, params, INTL_LOCALE[locale]);
    },
    [messages, locale],
  );

  const setLocale = useCallback((next: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    // Bütün mətnlər, tarixlər və API-dən gələn dil-asılı məlumatlar yenidən yüklənir.
    window.location.reload();
  }, []);

  const value = useMemo(
    () => ({ locale, intl: INTL_LOCALE[locale], t, setLocale }),
    [locale, t, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export function useT() {
  return useI18n().t;
}
