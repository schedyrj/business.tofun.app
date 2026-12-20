'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarX2, ChevronLeft, ChevronRight, Plus, RotateCw } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useMemo, useState } from 'react';

import { AppointmentList, DayTimeline, MonthGrid, WeekGrid } from '@/components/appointments/calendar';
import { ReservationModal, type ReservationDraft } from '@/components/appointments/reservation-modal';
import { STATUS_LABEL, durationOf, needsOutcome, useDuration } from '@/components/appointments/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Chips, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { Select } from '@/components/ui/field';
import { bookingApi, reservationsApi, staffApi } from '@/lib/api/endpoints';
import {
  addDays,
  addMonths,
  apiDate,
  endOfMonth,
  isSameDay,
  monthYear,
  startOfMonth,
  startOfWeek,
  timeToMinutes,
  toDate,
  weekdayDayMonth,
  dayMonth,
} from '@/lib/format';
import { qk, useAccess, useActiveVenue, useFeatures } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { AppointmentStatus, ManualReservation } from '@/lib/types';
import { personName } from '@/lib/utils';

type View = 'day' | 'week' | 'month';
type Filter = 'all' | AppointmentStatus | 'awaiting';

const FILTERS: Filter[] = ['all', 'pending', 'confirmed', 'awaiting', 'completed', 'cancelled', 'no_show'];

function AppointmentsScreen() {
  const { t, intl } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { venue } = useActiveVenue();
  const { can } = useAccess();
  const { enabled } = useFeatures();
  const venueId = venue!.id;
  const duration = useDuration();
  const canReserve = enabled('staff_slot_blocking');

  // Açıq rezerv forması. `key` hər açılışda dəyişir — forma ilkin dəyərlərini
  // propslardan təzədən götürsün.
  const [reservationForm, setReservationForm] = useState<{
    key: number;
    reservation: ManualReservation | null;
    draft: ReservationDraft | null;
  } | null>(null);

  const view = (params.get('view') as View) || 'day';
  const filter = (params.get('status') as Filter) || 'all';
  const staffFilter = params.get('staff') ? Number(params.get('staff')) : null;
  const date = useMemo(() => toDate(params.get('date')) ?? new Date(), [params]);

  const update = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || (k === 'view' && v === 'day') || (k === 'status' && v === 'all')) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const range = useMemo(() => {
    if (view === 'week') {
      const s = startOfWeek(date);
      return { from: apiDate(s), to: apiDate(addDays(s, 6)) };
    }
    if (view === 'month') {
      const s = startOfWeek(startOfMonth(date));
      const e = addDays(startOfWeek(endOfMonth(date)), 6);
      return { from: apiDate(s), to: apiDate(e) };
    }
    return { from: apiDate(date), to: apiDate(date) };
  }, [view, date]);

  const query = useQuery({
    queryKey: qk.appointments(venueId, `${range.from}:${range.to}`),
    queryFn: () =>
      range.from === range.to
        ? bookingApi.list(venueId, { date: range.from })
        : bookingApi.list(venueId, { date_from: range.from, date_to: range.to }),
    refetchInterval: 60_000,
  });

  // MANUAL REZERVLƏR yalnız "Hamısı" çipində: statusu yoxdur, "Gözləyir" və ya
  // "Ləğv edilib" süzgəcində görünməsi çipin dediyinə zidd olardı.
  const reservationsQuery = useQuery({
    queryKey: qk.reservations(venueId, `${range.from}:${range.to}`),
    queryFn: () => reservationsApi.list(venueId, range.from, range.to),
    enabled: filter === 'all',
    refetchInterval: 60_000,
  });

  const staffQuery = useQuery({
    queryKey: qk.staff(venueId),
    queryFn: () => staffApi.list(venueId),
    enabled: can('staff.manage'),
  });

  const all = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => a.start_at.localeCompare(b.start_at)),
    [query.data],
  );

  const byStaff = useMemo(
    () =>
      staffFilter
        ? all.filter((a) => a.staff_id === staffFilter || a.services.some((s) => s.staff_id === staffFilter))
        : all,
    [all, staffFilter],
  );

  const holds = useMemo(
    () =>
      filter === 'all'
        ? (reservationsQuery.data ?? []).filter((r) => !staffFilter || r.staff_id === staffFilter)
        : [],
    [filter, reservationsQuery.data, staffFilter],
  );

  const openNew = (draft: ReservationDraft) => setReservationForm({ key: Date.now(), reservation: null, draft });
  const openReservation = (reservation: ManualReservation) =>
    setReservationForm({ key: Date.now(), reservation, draft: null });

  const filtered = useMemo(() => {
    if (filter === 'all') return byStaff;
    if (filter === 'awaiting') return byStaff.filter((a) => needsOutcome(a));
    return byStaff.filter((a) => a.status === filter);
  }, [byStaff, filter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: byStaff.length, awaiting: 0 };
    for (const a of byStaff) {
      c[a.status] = (c[a.status] ?? 0) + 1;
      if (needsOutcome(a)) c.awaiting++;
    }
    return c;
  }, [byStaff]);

  // Məkanın həmin gün iş saatları — vaxt şkalasının sərhədi.
  const hours = useMemo(() => {
    const wh = venue?.working_hours?.find((h) => h.weekday === date.getDay());
    const open = wh && !wh.is_closed && wh.open_time ? timeToMinutes(wh.open_time) : null;
    const close = wh && !wh.is_closed && wh.close_time ? timeToMinutes(wh.close_time) : null;
    return { open: open ?? 9 * 60, close: close ?? 20 * 60 };
  }, [venue?.working_hours, date]);

  const step = (dir: -1 | 1) => {
    const next = view === 'month' ? addMonths(date, dir) : addDays(date, view === 'week' ? 7 * dir : dir);
    update({ date: apiDate(next) });
  };

  const label =
    view === 'month'
      ? monthYear(date, intl)
      : view === 'week'
        ? `${dayMonth(startOfWeek(date), intl)} – ${dayMonth(addDays(startOfWeek(date), 6), intl)}`
        : isSameDay(date, new Date())
          ? `${t('today')}, ${dayMonth(date, intl)}`
          : isSameDay(date, addDays(new Date(), 1))
            ? `${t('tomorrow')}, ${dayMonth(date, intl)}`
            : weekdayDayMonth(date, intl);

  const totalMinutes = filtered.reduce((sum, a) => sum + durationOf(a), 0);
  const staffList = staffQuery.data ?? null;
  const staffForColumns = staffFilter ? staffList?.filter((s) => s.id === staffFilter) ?? null : staffList;

  return (
    <Page
      width="wide"
      title={t('appointments')}
      subtitle={query.data ? t('daySummary', { count: filtered.length, duration: duration(totalMinutes) }) : undefined}
      actions={
        <>
          <Segmented<View>
            value={view}
            onChange={(v) => update({ view: v })}
            options={[
              { value: 'day', label: t('viewDay') },
              { value: 'week', label: t('viewWeek') },
              { value: 'month', label: t('viewMonth') },
            ]}
          />
          {canReserve && (
            <Button
              icon={<Plus className="size-4" />}
              onClick={() => openNew({ date: view === 'day' ? date : new Date(), staffId: staffFilter })}
            >
              {t('manualReservationAdd')}
            </Button>
          )}
        </>
      }
    >
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-[12px] border border-border bg-card p-0.5 shadow-button">
            <button
              type="button"
              onClick={() => step(-1)}
              className="flex size-9 items-center justify-center rounded-[10px] text-muted hover:bg-tile hover:text-strong"
              aria-label={t('webPrevious')}
            >
              <ChevronLeft className="size-[18px]" />
            </button>
            <label className="relative cursor-pointer px-2 text-[14px] font-semibold whitespace-nowrap text-strong first-letter:uppercase">
              {label}
              <input
                type="date"
                value={apiDate(date)}
                onChange={(e) => e.target.value && update({ date: e.target.value })}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label={t('date')}
              />
            </label>
            <button
              type="button"
              onClick={() => step(1)}
              className="flex size-9 items-center justify-center rounded-[10px] text-muted hover:bg-tile hover:text-strong"
              aria-label={t('webNext')}
            >
              <ChevronRight className="size-[18px]" />
            </button>
          </div>
          {!isSameDay(date, new Date()) && (
            <Button variant="outline" size="sm" onClick={() => update({ date: null })}>
              {t('today')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              query.refetch();
              if (filter === 'all') reservationsQuery.refetch();
            }}
            aria-label={t('retry')}
            className={query.isFetching ? 'animate-spin' : ''}
          >
            <RotateCw className="size-4" />
          </Button>
        </div>

        {staffList && staffList.length > 0 && (
          <div className="w-full lg:w-60">
            <Select
              value={staffFilter ?? ''}
              onChange={(e) => update({ staff: e.target.value || null })}
              className="h-10"
              aria-label={t('staffMember')}
            >
              <option value="">{t('allStaff')}</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {personName(s.fname, s.lname)}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <Chips<Filter>
        className="mb-4"
        value={filter}
        onChange={(v) => update({ status: v })}
        options={FILTERS.map((f) => ({
          value: f,
          label: (
            <span className="inline-flex items-center gap-1.5">
              {f === 'all' ? t('filterAll') : f === 'awaiting' ? t('filterAwaitingOutcome') : t(STATUS_LABEL[f])}
              <span className="text-[11.5px] opacity-70 tabular">{counts[f] ?? 0}</span>
            </span>
          ),
        }))}
      />

      {/* Rezervlər oxunmayıbsa təqvim BOŞ SAAT göstərməməlidir — xəbərdarlıq. */}
      {reservationsQuery.isError && filter === 'all' && (
        <div className="mb-4 flex items-center gap-2 rounded-[12px] bg-red-soft px-3.5 py-2.5 text-[13px] text-strong">
          <AlertCircle className="size-4 shrink-0 text-red" />
          <span className="min-w-0 flex-1">{t('manualReservationsNotLoaded')}</span>
          <Button variant="outline" size="sm" onClick={() => reservationsQuery.refetch()}>
            {t('retry')}
          </Button>
        </div>
      )}

      {query.isLoading || (filter === 'all' && reservationsQuery.isLoading) ? (
        <Skeleton className="h-[520px] rounded-2xl" />
      ) : query.isError ? (
        <ErrorState title={t('appointmentsNotLoaded')} onRetry={() => query.refetch()} />
      ) : view === 'month' ? (
        <MonthGrid
          date={date}
          appointments={filtered}
          reservations={holds}
          onPickDay={(d) => update({ view: 'day', date: apiDate(d) })}
        />
      ) : view === 'week' ? (
        <>
          <div className="hidden md:block">
            <WeekGrid
              date={date}
              appointments={filtered}
              reservations={holds}
              onPickDay={(d) => update({ view: 'day', date: apiDate(d) })}
              onReservationClick={openReservation}
              open={hours.open}
              close={hours.close}
            />
          </div>
          <div className="md:hidden">
            {filtered.length || holds.length ? (
              <AppointmentList appointments={filtered} reservations={holds} onReservationClick={openReservation} showDate />
            ) : (
              <Empty filtered={filter !== 'all' || !!staffFilter} />
            )}
          </div>
        </>
      ) : filtered.length === 0 && byStaff.length === 0 && holds.length === 0 && !canReserve ? (
        <Empty filtered={!!staffFilter} />
      ) : (
        <>
          <div className="hidden md:block">
            {/* Boş gün də şkala ilə göstərilir: rezerv elə boş saata toxunub yazılır. */}
            <DayTimeline
              date={date}
              appointments={filtered}
              reservations={holds}
              staff={staffForColumns}
              open={hours.open}
              close={hours.close}
              onReservationClick={openReservation}
              onSlotClick={
                canReserve
                  ? (staffId, minutes) => openNew({ date, start: minutes, staffId: staffId ?? staffFilter })
                  : undefined
              }
            />
          </div>
          <div className="md:hidden">
            {filtered.length || holds.length ? (
              <AppointmentList appointments={filtered} reservations={holds} onReservationClick={openReservation} />
            ) : (
              <Empty filtered={filter !== 'all' || !!staffFilter} />
            )}
          </div>
        </>
      )}

      {reservationForm && (
        <ReservationModal
          key={reservationForm.key}
          venueId={venueId}
          reservation={reservationForm.reservation}
          draft={reservationForm.draft}
          onClose={() => setReservationForm(null)}
        />
      )}
    </Page>
  );
}

function Empty({ filtered }: { filtered?: boolean }) {
  const { t } = useI18n();
  return filtered ? (
    <EmptyState icon={CalendarX2} title={t('noMatchesFound')} subtitle={t('noMatchesHint')} />
  ) : (
    <EmptyState icon={CalendarX2} title={t('noAppointmentsTitle')} subtitle={t('noAppointmentsSubtitle')} />
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense>
      <AppointmentsScreen />
    </Suspense>
  );
}
