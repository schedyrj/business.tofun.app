'use client';

import { useQuery } from '@tanstack/react-query';

import { verticalApi } from '@/lib/api/dining';
import { useVenueId } from '@/lib/hooks/venue';

/** Restoran modulunun sorğu açarları. */
export const dqk = {
  vertical: (id: number) => ['vertical', id] as const,
  floorSetup: (id: number) => ['dining-floor-setup', id] as const,
  settings: (id: number) => ['dining-settings', id] as const,
  book: (id: number, key: string) => ['dining-book', id, key] as const,
  floor: (id: number) => ['dining-floor', id] as const,
  dashboard: (id: number, date: string) => ['dining-dashboard', id, date] as const,
  availability: (id: number, key: string) => ['dining-availability', id, key] as const,
  menu: (id: number) => ['dining-menu', id] as const,
  report: (id: number, period: string, date: string) => ['dining-report', id, period, date] as const,
  reviews: (id: number, key: string) => ['dining-reviews', id, key] as const,
  waitlist: (id: number, date: string) => ['dining-waitlist', id, date] as const,
  dayRules: (id: number) => ['dining-day-rules', id] as const,
};

/** Hamısı birlikdə yenilənir: bir masa hərəkəti dəftəri, zalı və paneli dəyişir. */
export const DINING_LIVE_KEYS = ['dining-book', 'dining-floor', 'dining-dashboard', 'dining-availability', 'dining-waitlist'] as const;

/**
 * Məkan restorandırmı? Server deyir (`platform.venue_vertical`; sətir yoxdursa
 * gözəllik). Cavab gələnə qədər və xətada — gözəllik: indiki salonlar heç vaxt
 * restoran ekranı görməməlidir.
 */
export function useVertical() {
  const venueId = useVenueId();
  const query = useQuery({
    queryKey: dqk.vertical(venueId),
    queryFn: () => verticalApi.get(venueId),
    enabled: venueId > 0,
    staleTime: 10 * 60_000,
    retry: 1,
  });
  const vertical = query.data?.vertical ?? null;
  return {
    loading: venueId > 0 && query.isPending,
    isRestaurant: vertical?.code === 'restaurant' && vertical.enabled === true,
  };
}
