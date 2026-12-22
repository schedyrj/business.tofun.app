'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { platformApi, venueApi } from '@/lib/api/endpoints';
import { ALL_PERMISSIONS, type Venue, type VenuePermission } from '@/lib/types';
import { useVenueStore } from '@/stores/venue';

export const qk = {
  venues: ['venues'] as const,
  venue: (id: number) => ['venue', id] as const,
  profile: ['profile'] as const,
  overview: (id: number, date: string) => ['overview', id, date] as const,
  stats: (id: number, key: string) => ['stats', id, key] as const,
  myStats: (id: number, key: string) => ['my-stats', id, key] as const,
  appointments: (id: number, key: string) => ['appointments', id, key] as const,
  appointment: (id: number) => ['appointment', id] as const,
  reservations: (id: number, key: string) => ['reservations', id, key] as const,
  reservationOptions: (id: number) => ['reservation-options', id] as const,
  checkout: (id: number) => ['checkout', id] as const,
  services: (id: number) => ['services', id] as const,
  categories: (id: number) => ['categories', id] as const,
  globalCategories: ['global-categories'] as const,
  venueCategories: (id: number) => ['venue-categories', id] as const,
  staff: (id: number) => ['staff', id] as const,
  staffMember: (id: number) => ['staff-member', id] as const,
  staffSchedule: (id: number) => ['staff-schedule', id] as const,
  staffLeave: (id: number, scope: string) => ['staff-leave', id, scope] as const,
  staffPerformance: (id: number, key: string) => ['staff-performance', id, key] as const,
  reviews: (id: number, rating: number | null) => ['reviews', id, rating] as const,
  reviewSummary: (id: number) => ['review-summary', id] as const,
  notifications: (id: number, kind: string) => ['notifications', id, kind] as const,
  payments: (id: number, key: string) => ['payments', id, key] as const,
  paymentMonthly: (id: number, month: string) => ['payment-monthly', id, month] as const,
  payment: (venueId: number, id: number) => ['payment', venueId, id] as const,
  commission: (id: number) => ['commission', id] as const,
  businessHours: (id: number) => ['business-hours', id] as const,
  specialDays: (id: number) => ['special-days', id] as const,
  bookingRules: (id: number) => ['booking-rules', id] as const,
  tax: (id: number) => ['tax', id] as const,
  cancellation: (id: number) => ['cancellation', id] as const,
  photos: (id: number) => ['photos', id] as const,
  verification: (id: number) => ['verification', id] as const,
  features: (id: number) => ['platform-features', id] as const,
  roles: (id: number) => ['roles', id] as const,
  referralHub: (id: number) => ['referral-hub', id] as const,
  referralCounts: (id: number) => ['referral-counts', id] as const,
  referrals: (id: number, filter: string) => ['referrals', id, filter] as const,
  wallet: (id: number) => ['wallet', id] as const,
  walletHistory: (id: number) => ['wallet-history', id] as const,
};

export function useVenues() {
  return useQuery({ queryKey: qk.venues, queryFn: venueApi.list, staleTime: 60_000 });
}

/**
 * Aktiv məkan. Saxlanmış id artıq siyahıda yoxdursa (məkandan çıxarılıb,
 * başqa hesab) birincisi seçilir — köhnə hesabın məkanına sorğu getməsin.
 */
export function useActiveVenue() {
  const venues = useVenues();
  const activeVenueId = useVenueStore((s) => s.activeVenueId);
  const setActiveVenueId = useVenueStore((s) => s.setActiveVenueId);

  const list = venues.data;
  const venue = useMemo<Venue | null>(() => {
    if (!list?.length) return null;
    return list.find((v) => v.id === activeVenueId) ?? list[0];
  }, [list, activeVenueId]);

  useEffect(() => {
    if (venue && venue.id !== activeVenueId) setActiveVenueId(venue.id);
  }, [venue, activeVenueId, setActiveVenueId]);

  return { ...venues, venue, venues: list ?? [] };
}

/** Aktiv məkanın id-si. Qabıq (AppShell) məkan olmadan səhifəni göstərmir. */
export function useVenueId(): number {
  const { venue } = useActiveVenue();
  return venue?.id ?? 0;
}

export function useAccess() {
  const { venue } = useActiveVenue();
  const isOwner = (venue?.access_level ?? 'owner') === 'owner';
  const permissions = useMemo(
    () => new Set<VenuePermission>(isOwner ? ALL_PERMISSIONS : (venue?.permissions ?? [])),
    [isOwner, venue?.permissions],
  );
  return {
    isOwner,
    can: (permission: VenuePermission) => permissions.has(permission),
    seesVenueStats: permissions.has('payments.manage') || permissions.has('staff.manage'),
  };
}

/** Mobil `PlatformFeatures` defoltları — server cavab verməyəndə. */
const FEATURE_DEFAULTS: Record<string, boolean> = {
  cash_payments: true,
  staff_slot_blocking: true,
  manual_confirmation: true,
  cancellation_fee: true,
  no_show_fee: true,
  review_reporting: true,
  staff_login: false,
  invite_earn: true,
  invite_banner: true,
};

export function useFeatures() {
  const venueId = useVenueId();
  const query = useQuery({
    queryKey: qk.features(venueId),
    queryFn: () => platformApi.features(venueId || undefined),
    staleTime: 10 * 60_000,
    enabled: venueId > 0,
  });
  return {
    enabled: (key: string) => query.data?.features?.[key] ?? FEATURE_DEFAULTS[key] ?? false,
    limit: (key: string, fallback: number) => query.data?.limits?.[key] ?? fallback,
  };
}

/** Dəvət et və qazan: sahib və ya `referral.manage`, üstəlik ToFun-un açarı. */
export function useInviteEarn() {
  const { isOwner, can } = useAccess();
  const { enabled } = useFeatures();
  const on = (isOwner || can('referral.manage')) && enabled('invite_earn');
  return { enabled: on, banner: on && enabled('invite_banner'), canEditPayout: isOwner };
}
