'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { useVertical } from '@/lib/hooks/dining';
import { useAccess } from '@/lib/hooks/venue';
import type { AppNotification } from '@/lib/types';

/** Bildiriş nəyə aiddirsə, onu açır — mobil `notificationOpener`. */
export function useOpenNotification() {
  const router = useRouter();
  const { can } = useAccess();
  const { isRestaurant } = useVertical();

  return useCallback(
    (n: AppNotification) => {
      if (n.subject_type === 'commission' && can('payments.manage')) return router.push('/settings/commission');
      if (n.kind === 'referral') return router.push(n.subject_type === 'wallet' ? '/referral/wallet' : '/referral/referrals');
      // Restoranın rezervi masa rezervləri siyahısındadır.
      if (n.subject_type === 'appointment' && n.subject_id) return router.push(isRestaurant ? '/dining/book' : `/appointments/${n.subject_id}`);
      if (n.subject_type === 'payment' && n.subject_id && can('payments.manage')) return router.push(`/payments/${n.subject_id}`);
      if (n.subject_type === 'staff' && n.subject_id && can('staff.manage')) return router.push(`/staff/${n.subject_id}`);
      if (n.subject_type === 'review') return router.push('/reviews');
      return router.push('/notifications');
    },
    [router, can, isRestaurant],
  );
}
