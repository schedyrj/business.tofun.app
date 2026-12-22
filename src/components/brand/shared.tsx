'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { Pill } from '@/components/ui/display';
import type { BrandBranch } from '@/lib/api/brands';
import { ApiError } from '@/lib/api/client';
import { bk } from '@/lib/hooks/brands';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import { type MessageKey, useT } from '@/lib/i18n/provider';

const CODES: Record<string, MessageKey> = {
  STAFF_HAS_OPEN_APPOINTMENTS: 'brErrOpenBookings',
  SERVICE_PRICE_REQUIRED: 'brErrPriceRequired',
  STAFF_BRANCH_REQUIRED: 'brErrPickBranch',
  SERVICE_BRANCH_REQUIRED: 'brErrPickBranch',
  BRAND_CATEGORY_REQUIRED: 'brErrCategoryRequired',
  BRAND_CATEGORY_UNKNOWN: 'brErrCategoryRequired',
  BRAND_CUISINES_TOO_MANY: 'brErrCuisinesTooMany',
  VERTICAL_DISABLED: 'brErrKindClosed',
  GLOBAL_CATEGORY_REQUIRED: 'brErrToFunCategory',
  BRANCH_NOT_FOUND: 'brErrBranchGone',
};

/** Məkan ekranlarının xətaları — tanınan kodlar öz cümləsi ilə. */
export function useBrandError() {
  const t = useT();
  const fallback = useErrorMessage();
  return useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.code && CODES[error.code]) return t(CODES[error.code]);
      return fallback(error);
    },
    [t, fallback],
  );
}

/** Məkan dəyişəndə hər yer yenilənsin: məkanlar, filial siyahısı, işçilər, xidmətlər. */
export function useBrandRefresh() {
  const client = useQueryClient();
  return useCallback(
    (brandId?: number) => {
      client.invalidateQueries({ queryKey: bk.brands });
      client.invalidateQueries({ queryKey: qk.venues });
      if (brandId) {
        client.invalidateQueries({ queryKey: bk.people(brandId) });
        client.invalidateQueries({ queryKey: bk.services(brandId) });
        client.invalidateQueries({ queryKey: bk.categories(brandId) });
      }
      client.invalidateQueries({ predicate: (q) => ['staff', 'services', 'staff-member'].includes(String(q.queryKey[0])) });
    },
    [client],
  );
}

export function BranchStatus({ branch }: { branch: BrandBranch }) {
  const t = useT();
  if (!branch.is_active) return <Pill tone="neutral">{t('brBranchOff')}</Pill>;
  if (branch.verification && branch.verification !== 'approved') return <Pill tone="warning">{t('brBranchInReview')}</Pill>;
  if (!branch.is_published) return <Pill tone="neutral">{t('brBranchHidden')}</Pill>;
  return <Pill tone="success">{t('brBranchOpen')}</Pill>;
}
