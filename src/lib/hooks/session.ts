'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

import { logout as logoutRequest, notificationsApi, profileApi } from '@/lib/api/endpoints';
import { personName } from '@/lib/utils';
import { useVenueStore } from '@/stores/venue';

import { qk, useVenueId } from './venue';

export function useProfile() {
  const query = useQuery({ queryKey: qk.profile, queryFn: profileApi.get, staleTime: 5 * 60_000 });
  const person = query.data?.person;
  return {
    ...query,
    name: personName(person?.fname ?? person?.first_name, person?.lname ?? person?.last_name),
    photo: person?.photo_url ?? null,
    phone: person?.phone ?? null,
    email: person?.email ?? null,
  };
}

/**
 * Çıxış: server tokeni ləğv edir, cookie-lər silinir, sessiya ilə bağlı
 * bütün keş təmizlənir — növbəti hesab köhnənin məkanını görməsin.
 */
export function useLogout() {
  const client = useQueryClient();
  const router = useRouter();
  const setVenue = useVenueStore((s) => s.setActiveVenueId);

  return useCallback(async (options?: { forgetBrowser?: boolean }) => {
    await logoutRequest(options);
    setVenue(null);
    client.clear();
    router.replace('/login');
    router.refresh();
  }, [client, router, setVenue]);
}

/** Oxunmamış bildirişlər — alt paneldəki və zəngdəki nöqtə. */
export function useUnreadCount() {
  const venueId = useVenueId();
  const query = useQuery({
    queryKey: qk.notifications(venueId, 'badge'),
    queryFn: () => notificationsApi.list(venueId, { per_page: 50 }),
    enabled: venueId > 0,
    // Tez-tez yoxlamanı `NotificationWatcher` (qabıqda) edir — eyni açar.
    refetchInterval: 60_000,
    staleTime: 10_000,
  });
  return query.data?.items.filter((n) => !n.is_read).length ?? 0;
}
