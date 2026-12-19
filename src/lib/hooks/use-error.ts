'use client';

import { useCallback } from 'react';

import { ApiError } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';

/** API xətasını istifadəçiyə göstəriləcək cümləyə çevirir. Xam xəta UI-a çıxmır. */
export function useErrorMessage() {
  const t = useT();
  return useCallback(
    (error: unknown, fallback?: string) => {
      if (error instanceof ApiError) {
        if (error.code === 'NETWORK_ERROR') return t('noInternet');
        if (error.code === 'REQUEST_TIMEOUT') return t('requestTimeout');
        if (error.status >= 500) return fallback ?? t('somethingWentWrong');
        return error.message || fallback || t('somethingWentWrong');
      }
      return fallback ?? t('somethingWentWrong');
    },
    [t],
  );
}
