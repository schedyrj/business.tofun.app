'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Pill } from '@/components/ui/display';
import { bookingApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import type { MessageKey } from '@/lib/i18n/provider';
import { useT } from '@/lib/i18n/provider';
import { toDate } from '@/lib/format';
import type { Appointment, AppointmentStatus } from '@/lib/types';

export const STATUS_LABEL: Record<AppointmentStatus, MessageKey> = {
  pending: 'statusPending',
  confirmed: 'statusConfirmed',
  completed: 'statusCompleted',
  cancelled: 'statusCancelled',
  no_show: 'statusNoShow',
};

const STATUS_TONE = {
  pending: 'warning',
  confirmed: 'teal',
  completed: 'purple',
  cancelled: 'danger',
  no_show: 'neutral',
} as const;

/** Təqvimdə sol zolağın rəngi. */
export const STATUS_ACCENT: Record<AppointmentStatus, string> = {
  pending: 'bg-orange',
  confirmed: 'bg-teal',
  completed: 'bg-purple',
  cancelled: 'bg-red',
  no_show: 'bg-faint',
};

export function StatusPill({ status }: { status: AppointmentStatus }) {
  const t = useT();
  return (
    <Pill tone={STATUS_TONE[status]} dot>
      {t(STATUS_LABEL[status])}
    </Pill>
  );
}

export function serviceTitle(a: Appointment) {
  return a.services.map((s) => s.name).join(' & ') || '—';
}

export function durationOf(a: Appointment) {
  const start = toDate(a.start_at);
  const end = toDate(a.end_at);
  if (start && end) return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  return a.services.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
}

/** Bitmiş, amma nəticəsi qeyd olunmamış (təsdiqlənmiş) randevu. */
export function needsOutcome(a: Appointment, now = new Date()) {
  const end = toDate(a.end_at) ?? toDate(a.start_at);
  return a.status === 'confirmed' && !!end && end < now;
}

export function useDuration() {
  const t = useT();
  return (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h > 0 ? t('durationHoursMinutes', { hours: h, minutes: m }) : t('durationMinutesOnly', { minutes: m });
  };
}

type StatusChange = {
  id: number;
  status: AppointmentStatus;
  cancelled_by?: 'customer' | 'business';
  payment_method?: 'cash' | 'card';
  reason?: string;
};

/** Status keçidi — uğurlu olanda randevu ilə bağlı bütün siyahılar yenilənir. */
export function useStatusChange() {
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const t = useT();
  return useMutation({
    mutationFn: ({ id, ...body }: StatusChange) => bookingApi.setStatus(id, body),
    onSuccess: (updated, vars) => {
      if (updated && typeof updated === 'object' && 'id' in updated) {
        client.setQueryData(qk.appointment(vars.id), updated);
      }
      client.invalidateQueries({ queryKey: qk.appointment(vars.id) });
      client.invalidateQueries({ queryKey: ['appointments'] });
      client.invalidateQueries({ queryKey: ['overview'] });
      client.invalidateQueries({ queryKey: ['stats'] });
      client.invalidateQueries({ queryKey: ['my-stats'] });
    },
    onError: (error, vars) => {
      const fallback =
        vars.status === 'confirmed'
          ? t('bookingNotConfirmed')
          : vars.status === 'cancelled'
            ? t('bookingNotRejected')
            : t('outcomeSaveFailed');
      toast.error(errorMessage(error, fallback));
    },
  });
}
