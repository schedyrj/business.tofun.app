'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarHeart } from 'lucide-react';
import { useCallback } from 'react';
import { toast } from 'sonner';

import { Pill } from '@/components/ui/display';
import { useConfirm } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { diningApi, type AvailabilityReason, type DayRuleInfo, type Reservation, type ReservationState } from '@/lib/api/dining';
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
  DINING_DAY_RULE_EMPTY: 'dnErrDayRuleEmpty',
  DINING_DAY_RULE_NO_DAYS: 'dnErrDayRuleNoDays',
  DINING_DAY_RULE_RANGE: 'dnErrDayRuleRange',
  DINING_DEPOSIT_AMOUNT: 'dnErrDepositAmount',
  DINING_DAY_RULES_NOT_DEPLOYED: 'dnErrDayRulesDeploy',
  DINING_NO_DEPOSIT: 'dnErrNoDeposit',
};

/** Boş vaxt yoxdursa niyə — serverin `reason`-u cümlə ilə. */
export const REASON_KEYS: Record<AvailabilityReason, MessageKey> = {
  no_hours: 'dnWhyNoHours',
  closed: 'dnWhyClosed',
  out_of_range: 'dnWhyClosed',
  past: 'dnWhyPast',
  no_tables: 'dnWhyNoTables',
  no_fit: 'dnWhyNoFit',
  full: 'dnWhyFull',
};

/** 10 → "10", 12.5 → "12.50". */
export function amountText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** "+10" / "−5" — menyu faizi. */
export function signedAmount(value: number) {
  const text = amountText(Math.abs(value));
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
}

/**
 * Seçilmiş günün xüsusi qaydası: ad, qonaqlara qeyd, depozit (restoranda
 * alınır), menyu qiyməti.
 */
export function DayRuleNote({ rule, className }: { rule: DayRuleInfo; className?: string }) {
  const t = useT();
  const deposit = rule.deposit;
  return (
    <div className={`flex gap-2.5 rounded-[10px] bg-orange/10 px-3.5 py-3 text-[13px] text-strong ${className ?? ''}`}>
      <CalendarHeart className="mt-0.5 size-4 shrink-0 text-orange" />
      <div className="min-w-0 space-y-0.5">
        <p className="font-semibold">
          {t('dnDayRuleBanner', { names: rule.names.join(', ') })}
          {rule.notes.length > 0 ? ` · ${rule.notes.join(' · ')}` : ''}
        </p>
        {deposit && (
          <p>
            {t(deposit.mode === 'per_person' ? 'dnDepositPerPerson' : 'dnDepositPerTable', { amount: amountText(deposit.amount) })}
            {deposit.all_tables ? '' : ` (${t('dnDepositSomeTables')})`}
          </p>
        )}
        {rule.menu && (
          <p>
            {rule.menu.percent != null
              ? t('dnMenuPercent', { percent: signedAmount(rule.menu.percent) })
              : t('dnMenuSpecialPrices')}
          </p>
        )}
        {deposit && <p className="text-[12px] text-subtle">{t('dnDepositAtVenue')}</p>}
      </div>
    </div>
  );
}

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

/** Depozit restoranda alındı / geri al. */
export function useDepositPaid() {
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  return useMutation({
    mutationFn: ({ id, paid }: { id: number; paid: boolean }) => diningApi.depositPaid(venueId, id, paid),
    onSuccess: () => refresh(),
    onError: (error) => toast.error(errorText(error)),
  });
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
