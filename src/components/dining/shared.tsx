'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { toast } from 'sonner';

import { Pill } from '@/components/ui/display';
import { useConfirm } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { diningApi, type Reservation, type ReservationState } from '@/lib/api/dining';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { DINING_LIVE_KEYS } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useT, type MessageKey } from '@/lib/i18n/provider';

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'teal' | 'purple';

export const STATE_META: Record<ReservationState, { label: MessageKey; tone: Tone }> = {
  request: { label: 'dnStateRequest', tone: 'warning' },
  confirmed: { label: 'dnStateConfirmed', tone: 'info' },
  seated: { label: 'dnStateSeated', tone: 'success' },
  completed: { label: 'dnStateCompleted', tone: 'neutral' },
  no_show: { label: 'dnStateNoShow', tone: 'danger' },
  declined: { label: 'dnStateDeclined', tone: 'neutral' },
  request_expired: { label: 'dnStateRequestExpired', tone: 'neutral' },
  cancelled_by_venue: { label: 'dnStateCancelledByVenue', tone: 'neutral' },
  cancelled_by_customer: { label: 'dnStateCancelledByCustomer', tone: 'neutral' },
};

export const ACTIVE_STATES: ReservationState[] = ['request', 'confirmed', 'seated'];

export function StatePill({ state }: { state: ReservationState }) {
  const t = useT();
  const meta = STATE_META[state] ?? STATE_META.confirmed;
  return (
    <Pill tone={meta.tone} dot>
      {t(meta.label)}
    </Pill>
  );
}

export const OCCASION_LABEL: Record<string, MessageKey> = {
  birthday: 'dnOccasionBirthday',
  anniversary: 'dnOccasionAnniversary',
  romantic: 'dnOccasionRomantic',
  business: 'dnOccasionBusiness',
  other: 'dnOccasionOther',
};

export const SOURCE_LABEL: Record<Reservation['source'], MessageKey> = {
  app: 'dnSourceApp',
  link: 'dnSourceLink',
  phone: 'dnSourcePhone',
  walk_in: 'dnSourceWalkIn',
};

const ERROR_KEYS: Record<string, MessageKey> = {
  DINING_NO_TABLE: 'dnErrNoTable',
  DINING_UNIT_BUSY: 'dnErrUnitBusy',
  DINING_TOO_EARLY: 'dnErrTooEarly',
  DINING_STATE: 'dnErrState',
  DINING_PARTY_TOO_LARGE: 'dnErrPartyTooLarge',
  DINING_GUEST_BLOCKED: 'dnErrGuestBlocked',
  RESOURCE_HAS_BOOKINGS: 'dnErrHasBookings',
  RESOURCE_LABEL_TAKEN: 'dnErrLabelTaken',
  RESOURCE_SHIFTS_OVERLAP: 'dnErrShiftsOverlap',
  RESOURCE_CAPACITY_ORDER: 'dnErrCapacityOrder',
  RESOURCE_GROUP_AREAS: 'dnErrGroupAreas',
  VERTICAL_MISMATCH: 'dnDisabled',
  VERTICAL_DISABLED: 'dnDisabled',
  WAITLIST_STATE: 'dnErrWlState',
};

/** Restoran xətalarının mətni; tanınmayan kod — ümumi cümlə. */
export function useDiningError() {
  const t = useT();
  const generic = useErrorMessage();
  return useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && ERROR_KEYS[error.code]) return t(ERROR_KEYS[error.code]);
      return generic(error);
    },
    [t, generic],
  );
}

export function useRefreshDining() {
  const client = useQueryClient();
  return useCallback(() => {
    for (const key of DINING_LIVE_KEYS) client.invalidateQueries({ queryKey: [key] });
  }, [client]);
}

type Move = 'accept' | 'decline' | 'seat' | 'complete' | 'noShow' | 'cancel';

/**
 * Bir rezerv üzərində hostun hərəkəti. Geri qaytarılmayanlar (rədd, ləğv,
 * gəlmədi) əvvəl soruşulur.
 */
export function useReservationMove() {
  const t = useT();
  const venueId = useVenueId();
  const confirm = useConfirm();
  const refresh = useRefreshDining();
  const errorText = useDiningError();

  const mutation = useMutation({
    mutationFn: ({ move, id }: { move: Move; id: number }) => diningApi[move](venueId, id),
    onSuccess: () => refresh(),
    onError: (error) => toast.error(errorText(error)),
  });

  const run = useCallback(
    async (move: Move, id: number) => {
      const ask: Partial<Record<Move, [MessageKey, MessageKey, MessageKey]>> = {
        decline: ['dnDeclineTitle', 'dnDeclineBody', 'dnDecline'],
        cancel: ['dnCancelTitle', 'dnCancelBody', 'dnCancelReservation'],
        noShow: ['dnNoShowTitle', 'dnNoShowBody', 'dnMarkNoShow'],
      };
      const q = ask[move];
      if (q && !(await confirm({ title: t(q[0]), message: t(q[1]), confirmLabel: t(q[2]) }))) return;
      mutation.mutate({ move, id });
    },
    [confirm, mutation, t],
  );

  return { run, pending: mutation.isPending ? mutation.variables : undefined };
}

/** "2026-12-28T19:00:00" → "19:00" (divar saatı, çevirmə yoxdur). */
export function hhmm(value: string | null | undefined) {
  if (!value) return '';
  const m = /T(\d{2}):(\d{2})/.exec(value);
  return m ? `${m[1]}:${m[2]}` : '';
}

export function minutesLeft(iso: string | null | undefined) {
  if (!iso) return null;
  return Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
}
