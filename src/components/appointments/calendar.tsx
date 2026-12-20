'use client';

import { Clock, Lock, User } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Avatar } from '@/components/ui/display';
import {
  addDays,
  apiDate,
  endOfMonth,
  isSameDay,
  money,
  startOfMonth,
  startOfWeek,
  time,
  timeRange,
  toDate,
  weekdayShort,
} from '@/lib/format';
import { useI18n } from '@/lib/i18n/provider';
import type { Appointment, ManualReservation, Staff } from '@/lib/types';
import { cn, personName } from '@/lib/utils';

import { STATUS_ACCENT, StatusPill, durationOf, needsOutcome, serviceTitle, useDuration } from './shared';

const HOUR_HEIGHT = 64;

/** Manual rezervin fonu — randevudan bir baxışda seçilsin (cizgili). */
const HOLD_HATCH = 'repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--color-blue) 9%, transparent) 6px 12px)';

type Span = { s: number; e: number };

/** Gün daxilində dəqiqə aralığı. */
function spanOf(startAt: string, endAt: string | null | undefined, minutes: number): Span {
  const start = toDate(startAt)!;
  const end = toDate(endAt) ?? new Date(start.getTime() + Math.max(15, minutes) * 60000);
  const s = start.getHours() * 60 + start.getMinutes();
  const e = Math.max(s + 15, end.getHours() * 60 + end.getMinutes() + (isSameDay(start, end) ? 0 : 24 * 60));
  return { s, e };
}

/** Randevunun dəqiqə aralığı (gün daxilində). */
function span(a: Appointment) {
  return spanOf(a.start_at, a.end_at, durationOf(a));
}

/**
 * Təqvimin bir xanası: randevu və ya manual rezerv. İkisi EYNİ düzülüşdən
 * keçir — yoxsa üst-üstə düşən rezerv randevunun üstünə çəkilərdi.
 */
type Entry = { kind: 'appointment'; a: Appointment } | { kind: 'hold'; r: ManualReservation };

function entrySpan(x: Entry) {
  return x.kind === 'appointment' ? span(x.a) : spanOf(x.r.starts_at, x.r.ends_at, x.r.minutes);
}

function entryStart(x: Entry) {
  return toDate(x.kind === 'appointment' ? x.a.start_at : x.r.starts_at)!;
}

function entriesOf(appointments: Appointment[], holds: ManualReservation[]): Entry[] {
  return [
    ...appointments.map((a) => ({ kind: 'appointment' as const, a })),
    ...holds.map((r) => ({ kind: 'hold' as const, r })),
  ];
}

/** Üst-üstə düşən xanalar yan-yana sütunlara bölünür. */
function layout(items: Entry[]) {
  const sorted = [...items].sort((a, b) => entrySpan(a).s - entrySpan(b).s || entrySpan(b).e - entrySpan(a).e);
  const result: { x: Entry; col: number; cols: number }[] = [];
  let cluster: { x: Entry; col: number; end: number }[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    cluster.forEach((c) => result.push({ x: c.x, col: c.col, cols }));
    cluster = [];
  };

  for (const x of sorted) {
    const { s, e } = entrySpan(x);
    if (s >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > s).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    cluster.push({ x, col, end: e });
    clusterEnd = Math.max(clusterEnd, e);
  }
  if (cluster.length) flush();
  return result;
}

/** Rezervin kim üçün olduğu — boşdursa "Göstərilməyib". */
function useHoldText() {
  const { t } = useI18n();
  return (r: ManualReservation) => ({
    who: r.customer_name ?? r.phone ?? t('notSpecified'),
    what: r.service_name ?? t('manualReservation'),
  });
}

function useNowMinutes() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function hourRange(items: Entry[], open: number, close: number) {
  let start = Math.floor(open / 60);
  let end = Math.ceil(close / 60);
  for (const x of items) {
    const { s, e } = entrySpan(x);
    start = Math.min(start, Math.floor(s / 60));
    end = Math.max(end, Math.ceil(e / 60));
  }
  return { start: Math.max(0, start), end: Math.min(24, Math.max(end, start + 1)) };
}

function staffOf(a: Appointment) {
  return a.staff_id ?? a.services.find((s) => s.staff_id)?.staff_id ?? null;
}

// ── Gün: vaxt şkalası, hər işçi üçün bir sütun ─────────────

export function DayTimeline({
  date,
  appointments,
  reservations = [],
  staff,
  open = 9 * 60,
  close = 20 * 60,
  onReservationClick,
  onSlotClick,
}: {
  date: Date;
  appointments: Appointment[];
  /** Manual rezervlər — randevularla eyni şkalada, cizgili fonla. */
  reservations?: ManualReservation[];
  staff: Staff[] | null;
  open?: number;
  close?: number;
  onReservationClick?: (r: ManualReservation) => void;
  /** Boş yerə toxunuş — həmin işçi və saat üçün yeni rezerv. */
  onSlotClick?: (staffId: number | null, minutes: number) => void;
}) {
  const { t } = useI18n();
  const holdText = useHoldText();
  const now = useNowMinutes();
  const scrollRef = useRef<HTMLDivElement>(null);
  const all = useMemo(() => entriesOf(appointments, reservations), [appointments, reservations]);
  const range = hourRange(all, open, close);
  const hours = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);

  const columns = useMemo(() => {
    if (!staff || staff.length === 0) {
      return [{ id: 'all', staffId: null as number | null, name: null as string | null, photo: null as string | null, items: all }];
    }
    const byStaff = new Map<number | 'none', Entry[]>();
    for (const x of all) {
      const id = x.kind === 'appointment' ? staffOf(x.a) : x.r.staff_id;
      const key = id != null && staff.some((s) => s.id === id) ? id : 'none';
      byStaff.set(key, [...(byStaff.get(key) ?? []), x]);
    }
    const cols = staff
      .filter((s) => s.is_active || byStaff.has(s.id))
      .map((s) => ({
        id: String(s.id),
        staffId: s.id as number | null,
        name: personName(s.fname, s.lname),
        photo: s.photo_url ?? null,
        items: byStaff.get(s.id) ?? [],
      }));
    if (byStaff.has('none')) {
      cols.push({ id: 'none', staffId: null, name: t('allStaff'), photo: null, items: byStaff.get('none')! });
    }
    return cols;
  }, [all, staff, t]);

  const isToday = isSameDay(date, now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = isToday ? nowMinutes - 90 : (all.length ? Math.min(...all.map((x) => entrySpan(x).s)) : open) - 30;
    el.scrollTop = Math.max(0, ((target - range.start * 60) / 60) * HOUR_HEIGHT);
    // Yalnız gün dəyişəndə sürüşdürülür — istifadəçinin öz sürüşdürməsini pozmuruq.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiDate(date)]);

  /** Sütunda toxunulan yerin saatı — 15 dəqiqəyə yuvarlaqlaşdırılır. */
  const minutesAt = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = range.start * 60 + ((event.clientY - rect.top) / HOUR_HEIGHT) * 60;
    return Math.max(0, Math.min(24 * 60 - 15, Math.floor(raw / 15) * 15));
  };

  const minWidth = columns.length > 1 ? columns.length * 180 + 56 : undefined;

  return (
    <div className="overflow-hidden rounded-2xl border border-divider bg-card shadow-button">
      <div ref={scrollRef} className="scrollbar-thin max-h-[calc(100dvh-280px)] min-h-[420px] overflow-auto">
        <div style={{ minWidth }}>
          {columns.length > 1 && (
            <div className="sticky top-0 z-20 flex border-b border-divider bg-card/95 backdrop-blur">
              <div className="w-14 shrink-0" />
              {columns.map((c) => (
                <div key={c.id} className="flex min-w-0 flex-1 items-center gap-2 border-l border-divider px-3 py-2.5">
                  {c.id === 'none' ? (
                    <span className="flex size-7 items-center justify-center rounded-full bg-tile text-subtle">
                      <User className="size-3.5" />
                    </span>
                  ) : (
                    <Avatar src={c.photo} name={c.name} size={28} />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-strong">{c.name}</span>
                  <span className="rounded-full bg-tile px-1.5 text-[11px] leading-5 text-muted tabular">{c.items.length}</span>
                </div>
              ))}
            </div>
          )}
          <div className="relative flex" style={{ height: hours.length * HOUR_HEIGHT }}>
            <div className="w-14 shrink-0">
              {hours.map((h) => (
                <div key={h} className="relative" style={{ height: HOUR_HEIGHT }}>
                  <span className={cn('absolute right-2 text-[11px] text-subtle tabular', h === range.start ? 'top-1' : '-top-2')}>{`${String(h).padStart(2, '0')}:00`}</span>
                </div>
              ))}
            </div>
            {columns.map((c) => (
              <div
                key={c.id}
                className={cn('relative min-w-0 flex-1 border-l border-divider', onSlotClick && 'cursor-cell')}
                onClick={onSlotClick ? (e) => onSlotClick(c.staffId, minutesAt(e)) : undefined}
              >
                {hours.map((h) => (
                  <div key={h} className="border-t border-divider/80" style={{ height: HOUR_HEIGHT }}>
                    <div className="h-1/2 border-b border-dashed border-divider/60" />
                  </div>
                ))}
                {layout(c.items).map(({ x, col, cols }) => {
                  const { s, e } = entrySpan(x);
                  const top = ((s - range.start * 60) / 60) * HOUR_HEIGHT;
                  const height = Math.max(26, ((e - s) / 60) * HOUR_HEIGHT - 2);
                  const place = {
                    top: top + 1,
                    height,
                    left: `calc(${(col / cols) * 100}% + 4px)`,
                    width: `calc(${100 / cols}% - 8px)`,
                  };

                  if (x.kind === 'hold') {
                    const r = x.r;
                    const { who, what } = holdText(r);
                    return (
                      <button
                        key={`hold-${r.id}`}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onReservationClick?.(r);
                        }}
                        title={`${t('manualReservation')} · ${timeRange(r.starts_at, r.ends_at)}`}
                        className="group absolute overflow-hidden rounded-[10px] border border-dashed border-blue/40 bg-tile pr-2 pl-3 text-left transition hover:z-10 hover:shadow-pop"
                        style={{ ...place, backgroundImage: HOLD_HATCH }}
                      >
                        <span className="absolute inset-y-0 left-0 w-1 bg-blue" />
                        <div className="py-1.5">
                          <p className={cn('flex items-center gap-1 truncate text-[12px] font-semibold', r.is_specified ? 'text-strong' : 'text-muted')}>
                            <Lock className="size-3 shrink-0 text-blue" />
                            <span className="truncate">{who}</span>
                          </p>
                          {height > 40 && <p className="truncate text-[11.5px] text-muted">{what}</p>}
                          {height > 58 && <p className="mt-0.5 truncate text-[11px] text-subtle tabular">{timeRange(r.starts_at, r.ends_at)}</p>}
                        </div>
                      </button>
                    );
                  }

                  const a = x.a;
                  return (
                    <Link
                      key={a.id}
                      href={`/appointments/${a.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className={cn(
                        'group absolute overflow-hidden rounded-[10px] border border-divider bg-tile pr-2 pl-3 transition hover:z-10 hover:shadow-pop',
                        a.status === 'cancelled' || a.status === 'no_show' ? 'opacity-60' : '',
                        needsOutcome(a, now) && 'ring-2 ring-orange/40',
                      )}
                      style={place}
                    >
                      <span className={cn('absolute inset-y-0 left-0 w-1', STATUS_ACCENT[a.status])} />
                      <div className="py-1.5">
                        <p className="truncate text-[12px] font-semibold text-strong">{a.customer_name}</p>
                        {height > 40 && <p className="truncate text-[11.5px] text-muted">{serviceTitle(a)}</p>}
                        {height > 58 && <p className="mt-0.5 truncate text-[11px] text-subtle tabular">{timeRange(a.start_at, a.end_at)}</p>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
            {isToday && nowMinutes >= range.start * 60 && nowMinutes <= range.end * 60 && (
              <div
                className="pointer-events-none absolute right-0 left-14 z-10 flex items-center"
                style={{ top: ((nowMinutes - range.start * 60) / 60) * HOUR_HEIGHT }}
              >
                <span className="-ml-1 size-2 rounded-full bg-unread" />
                <span className="h-px flex-1 bg-unread" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Həftə ───────────────────────────────────────────────────

export function WeekGrid({
  date,
  appointments,
  reservations = [],
  onPickDay,
  onReservationClick,
  open = 9 * 60,
  close = 20 * 60,
}: {
  date: Date;
  appointments: Appointment[];
  reservations?: ManualReservation[];
  onPickDay: (d: Date) => void;
  onReservationClick?: (r: ManualReservation) => void;
  open?: number;
  close?: number;
}) {
  const { t, intl } = useI18n();
  const holdText = useHoldText();
  const now = useNowMinutes();
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const all = entriesOf(appointments, reservations);
  const range = hourRange(all, open, close);
  const hours = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);
  const height = 48;

  return (
    <div className="overflow-hidden rounded-2xl border border-divider bg-card shadow-button">
      <div className="scrollbar-thin max-h-[calc(100dvh-280px)] min-h-[420px] overflow-auto">
        <div className="min-w-[760px]">
          <div className="sticky top-0 z-20 flex border-b border-divider bg-card/95 backdrop-blur">
            <div className="w-14 shrink-0" />
            {days.map((d) => {
              const today = isSameDay(d, now);
              const count = all.filter((x) => isSameDay(entryStart(x), d)).length;
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => onPickDay(d)}
                  className="flex min-w-0 flex-1 flex-col items-center gap-0.5 border-l border-divider py-2 transition hover:bg-tile"
                >
                  <span className="text-[11.5px] text-subtle capitalize">{weekdayShort(d, intl)}</span>
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full text-[14px] font-semibold tabular',
                      today ? 'bg-primary text-white' : 'text-strong',
                    )}
                  >
                    {d.getDate()}
                  </span>
                  <span className="text-[10.5px] text-subtle tabular">{count || ''}</span>
                </button>
              );
            })}
          </div>
          <div className="relative flex" style={{ height: hours.length * height }}>
            <div className="w-14 shrink-0">
              {hours.map((h) => (
                <div key={h} className="relative" style={{ height }}>
                  <span className={cn('absolute right-2 text-[11px] text-subtle tabular', h === range.start ? 'top-1' : '-top-2')}>{`${String(h).padStart(2, '0')}:00`}</span>
                </div>
              ))}
            </div>
            {days.map((d) => {
              const items = all.filter((x) => isSameDay(entryStart(x), d));
              return (
                <div key={d.toISOString()} className={cn('relative min-w-0 flex-1 border-l border-divider', isSameDay(d, now) && 'bg-primary-soft/30')}>
                  {hours.map((h) => (
                    <div key={h} className="border-t border-divider/80" style={{ height }} />
                  ))}
                  {layout(items).map(({ x, col, cols }) => {
                    const { s, e } = entrySpan(x);
                    const top = ((s - range.start * 60) / 60) * height;
                    const h = Math.max(20, ((e - s) / 60) * height - 2);
                    const place = { top: top + 1, height: h, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` };

                    if (x.kind === 'hold') {
                      const r = x.r;
                      const { who, what } = holdText(r);
                      return (
                        <button
                          key={`hold-${r.id}`}
                          type="button"
                          onClick={() => onReservationClick?.(r)}
                          title={`${time(r.starts_at)} · ${t('manualReservation')} · ${who} · ${what}`}
                          className="absolute overflow-hidden rounded-md border border-dashed border-blue/40 bg-tile pl-2 text-left transition hover:z-10 hover:shadow-pop"
                          style={{ ...place, backgroundImage: HOLD_HATCH }}
                        >
                          <span className="absolute inset-y-0 left-0 w-[3px] bg-blue" />
                          <p className={cn('truncate pt-0.5 text-[11px] font-semibold', r.is_specified ? 'text-strong' : 'text-muted')}>{who}</p>
                          {h > 34 && <p className="truncate text-[10.5px] text-muted tabular">{time(r.starts_at)}</p>}
                        </button>
                      );
                    }

                    const a = x.a;
                    return (
                      <Link
                        key={a.id}
                        href={`/appointments/${a.id}`}
                        title={`${time(a.start_at)} · ${a.customer_name} · ${serviceTitle(a)}`}
                        className={cn(
                          'absolute overflow-hidden rounded-md bg-tile pl-2 text-left transition hover:z-10 hover:shadow-pop',
                          (a.status === 'cancelled' || a.status === 'no_show') && 'opacity-55',
                        )}
                        style={place}
                      >
                        <span className={cn('absolute inset-y-0 left-0 w-[3px]', STATUS_ACCENT[a.status])} />
                        <p className="truncate pt-0.5 text-[11px] font-semibold text-strong">{a.customer_name}</p>
                        {h > 34 && <p className="truncate text-[10.5px] text-muted tabular">{time(a.start_at)}</p>}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Ay ──────────────────────────────────────────────────────

export function MonthGrid({
  date,
  appointments,
  reservations = [],
  onPickDay,
}: {
  date: Date;
  appointments: Appointment[];
  /** Manual rezervlər xanada mavi kilidlə görünür; toxunuş günü açır. */
  reservations?: ManualReservation[];
  onPickDay: (d: Date) => void;
}) {
  const { intl } = useI18n();
  const holdText = useHoldText();
  const now = new Date();
  const first = startOfMonth(date);
  const gridStart = startOfWeek(first);
  const last = endOfMonth(date);
  const weeks = Math.ceil(((last.getTime() - gridStart.getTime()) / 86400000 + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));

  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const x of entriesOf(appointments, reservations)) {
      const key = apiDate(entryStart(x));
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    map.forEach((list) => list.sort((x, y) => entryStart(x).getTime() - entryStart(y).getTime()));
    return map;
  }, [appointments, reservations]);

  return (
    <div className="overflow-hidden rounded-2xl border border-divider bg-card shadow-button">
      <div className="grid grid-cols-7 border-b border-divider">
        {days.slice(0, 7).map((d) => (
          <div key={d.toISOString()} className="py-2.5 text-center text-[11.5px] font-medium text-subtle capitalize">
            {weekdayShort(d, intl)}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const items = byDay.get(apiDate(d)) ?? [];
          const inMonth = d.getMonth() === date.getMonth();
          const today = isSameDay(d, now);
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onPickDay(d)}
              className={cn(
                'flex min-h-[72px] flex-col gap-1 border-divider p-1.5 text-left transition hover:bg-tile sm:min-h-[112px] sm:p-2',
                i % 7 !== 0 && 'border-l',
                i >= 7 && 'border-t',
                !inMonth && 'bg-tile/50',
              )}
            >
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full text-[12.5px] font-semibold tabular',
                  today ? 'bg-primary text-white' : inMonth ? 'text-strong' : 'text-faint',
                )}
              >
                {d.getDate()}
              </span>
              <span className="hidden w-full flex-col gap-0.5 sm:flex">
                {items.slice(0, 3).map((x) =>
                  x.kind === 'hold' ? (
                    <span
                      key={`hold-${x.r.id}`}
                      className="flex items-center gap-1 truncate rounded px-1 py-0.5 text-[10.5px] text-strong"
                      style={{ backgroundImage: HOLD_HATCH }}
                    >
                      <Lock className="size-2.5 shrink-0 text-blue" />
                      <span className="tabular text-muted">{time(x.r.starts_at)}</span>
                      <span className="truncate">{holdText(x.r).who}</span>
                    </span>
                  ) : (
                    <span key={x.a.id} className="flex items-center gap-1 truncate rounded bg-tile px-1 py-0.5 text-[10.5px] text-strong">
                      <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_ACCENT[x.a.status])} />
                      <span className="tabular text-muted">{time(x.a.start_at)}</span>
                      <span className="truncate">{x.a.customer_name}</span>
                    </span>
                  ),
                )}
                {items.length > 3 && <span className="px-1 text-[10.5px] font-medium text-subtle">+{items.length - 3}</span>}
              </span>
              {items.length > 0 && (
                <span className="mt-auto flex gap-0.5 sm:hidden">
                  {items.slice(0, 4).map((x) =>
                    x.kind === 'hold' ? (
                      <span key={`hold-${x.r.id}`} className="size-1.5 rounded-full bg-blue" />
                    ) : (
                      <span key={x.a.id} className={cn('size-1.5 rounded-full', STATUS_ACCENT[x.a.status])} />
                    ),
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Siyahı (telefonda gün görünüşü) ─────────────────────────

export function AppointmentList({
  appointments,
  reservations = [],
  onReservationClick,
  showDate,
}: {
  appointments: Appointment[];
  /** Manual rezervlər — randevularla bir siyahıda, vaxt sırası ilə. */
  reservations?: ManualReservation[];
  onReservationClick?: (r: ManualReservation) => void;
  showDate?: boolean;
}) {
  const { t, intl } = useI18n();
  const holdText = useHoldText();
  const duration = useDuration();
  const now = useNowMinutes();
  const items = useMemo(
    () => entriesOf(appointments, reservations).sort((x, y) => entryStart(x).getTime() - entryStart(y).getTime()),
    [appointments, reservations],
  );
  return (
    <ul className="space-y-2">
      {items.map((x) => {
        if (x.kind === 'hold') {
          const r = x.r;
          const { who, what } = holdText(r);
          return (
            <li key={`hold-${r.id}`}>
              <button
                type="button"
                onClick={() => onReservationClick?.(r)}
                className="flex w-full items-stretch gap-3 rounded-2xl border border-dashed border-blue/40 bg-card p-3 text-left shadow-button transition hover:bg-tile"
              >
                <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-[10px] py-2" style={{ backgroundImage: HOLD_HATCH }}>
                  <span className="text-[14px] font-semibold text-strong tabular">{time(r.starts_at)}</span>
                  <span className="text-[11px] text-subtle tabular">{time(r.ends_at)}</span>
                </div>
                <div className="min-w-0 flex-1 py-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className={cn('truncate text-[14px] font-semibold', r.is_specified ? 'text-strong' : 'text-muted')}>{who}</p>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-tile px-2 py-0.5 text-[11.5px] font-medium text-blue">
                      <Lock className="size-3" />
                      {t('reservedLabel')}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-muted">{what}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-subtle">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {showDate ? `${toDate(r.starts_at)!.toLocaleDateString(intl, { day: 'numeric', month: 'short' })} · ` : ''}
                      {duration(r.minutes)}
                    </span>
                    {r.staff_name && (
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3.5" />
                        {r.staff_name}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        }

        const a = x.a;
        return (
          <li key={a.id}>
            <Link
              href={`/appointments/${a.id}`}
              className="flex items-stretch gap-3 rounded-2xl border border-divider bg-card p-3 shadow-button transition hover:bg-tile"
            >
              <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-[10px] bg-tile py-2">
                <span className="text-[14px] font-semibold text-strong tabular">{time(a.start_at)}</span>
                <span className="text-[11px] text-subtle tabular">{time(a.end_at)}</span>
              </div>
              <div className="min-w-0 flex-1 py-0.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-[14px] font-semibold text-strong">{a.customer_name}</p>
                  <StatusPill status={a.status} />
                </div>
                <p className="mt-0.5 truncate text-[13px] text-muted">{serviceTitle(a)}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-subtle">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {showDate ? `${toDate(a.start_at)!.toLocaleDateString(intl, { day: 'numeric', month: 'short' })} · ` : ''}
                    {duration(durationOf(a))}
                  </span>
                  {a.staff_name && (
                    <span className="inline-flex items-center gap-1">
                      <User className="size-3.5" />
                      {a.staff_name}
                    </span>
                  )}
                  <span className="font-medium text-strong tabular">{money(a.total_price, intl)}</span>
                  {needsOutcome(a, now) && <span className="font-medium text-orange">●</span>}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
