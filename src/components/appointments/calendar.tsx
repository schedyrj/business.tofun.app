'use client';

import { Clock, User } from 'lucide-react';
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
import type { Appointment, Staff } from '@/lib/types';
import { cn, personName } from '@/lib/utils';

import { STATUS_ACCENT, StatusPill, durationOf, needsOutcome, serviceTitle, useDuration } from './shared';

const HOUR_HEIGHT = 64;

/** Randevunun dəqiqə aralığı (gün daxilində). */
function span(a: Appointment) {
  const start = toDate(a.start_at)!;
  const end = toDate(a.end_at) ?? new Date(start.getTime() + Math.max(15, durationOf(a)) * 60000);
  const s = start.getHours() * 60 + start.getMinutes();
  const e = Math.max(s + 15, end.getHours() * 60 + end.getMinutes() + (isSameDay(start, end) ? 0 : 24 * 60));
  return { s, e };
}

/** Üst-üstə düşən randevular yan-yana sütunlara bölünür. */
function layout(items: Appointment[]) {
  const sorted = [...items].sort((a, b) => span(a).s - span(b).s || span(b).e - span(a).e);
  const result: { a: Appointment; col: number; cols: number }[] = [];
  let cluster: { a: Appointment; col: number; end: number }[] = [];
  let clusterEnd = -1;

  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1));
    cluster.forEach((c) => result.push({ a: c.a, col: c.col, cols }));
    cluster = [];
  };

  for (const a of sorted) {
    const { s, e } = span(a);
    if (s >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.end > s).map((c) => c.col));
    let col = 0;
    while (used.has(col)) col++;
    cluster.push({ a, col, end: e });
    clusterEnd = Math.max(clusterEnd, e);
  }
  if (cluster.length) flush();
  return result;
}

function useNowMinutes() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function hourRange(items: Appointment[], open: number, close: number) {
  let start = Math.floor(open / 60);
  let end = Math.ceil(close / 60);
  for (const a of items) {
    const { s, e } = span(a);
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
  staff,
  open = 9 * 60,
  close = 20 * 60,
}: {
  date: Date;
  appointments: Appointment[];
  staff: Staff[] | null;
  open?: number;
  close?: number;
}) {
  const { t } = useI18n();
  const now = useNowMinutes();
  const scrollRef = useRef<HTMLDivElement>(null);
  const range = hourRange(appointments, open, close);
  const hours = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);

  const columns = useMemo(() => {
    if (!staff || staff.length === 0) return [{ id: 'all', name: null as string | null, photo: null as string | null, items: appointments }];
    const byStaff = new Map<number | 'none', Appointment[]>();
    for (const a of appointments) {
      const id = staffOf(a);
      const key = id != null && staff.some((s) => s.id === id) ? id : 'none';
      byStaff.set(key, [...(byStaff.get(key) ?? []), a]);
    }
    const cols = staff
      .filter((s) => s.is_active || byStaff.has(s.id))
      .map((s) => ({
        id: String(s.id),
        name: personName(s.fname, s.lname),
        photo: s.photo_url ?? null,
        items: byStaff.get(s.id) ?? [],
      }));
    if (byStaff.has('none')) cols.push({ id: 'none', name: t('allStaff'), photo: null, items: byStaff.get('none')! });
    return cols;
  }, [appointments, staff, t]);

  const isToday = isSameDay(date, now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = isToday ? nowMinutes - 90 : (appointments.length ? Math.min(...appointments.map((a) => span(a).s)) : open) - 30;
    el.scrollTop = Math.max(0, ((target - range.start * 60) / 60) * HOUR_HEIGHT);
    // Yalnız gün dəyişəndə sürüşdürülür — istifadəçinin öz sürüşdürməsini pozmuruq.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiDate(date)]);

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
              <div key={c.id} className="relative min-w-0 flex-1 border-l border-divider">
                {hours.map((h) => (
                  <div key={h} className="border-t border-divider/80" style={{ height: HOUR_HEIGHT }}>
                    <div className="h-1/2 border-b border-dashed border-divider/60" />
                  </div>
                ))}
                {layout(c.items).map(({ a, col, cols }) => {
                  const { s, e } = span(a);
                  const top = ((s - range.start * 60) / 60) * HOUR_HEIGHT;
                  const height = Math.max(26, ((e - s) / 60) * HOUR_HEIGHT - 2);
                  return (
                    <Link
                      key={a.id}
                      href={`/appointments/${a.id}`}
                      className={cn(
                        'group absolute overflow-hidden rounded-[10px] border border-divider bg-tile pr-2 pl-3 transition hover:z-10 hover:shadow-pop',
                        a.status === 'cancelled' || a.status === 'no_show' ? 'opacity-60' : '',
                        needsOutcome(a, now) && 'ring-2 ring-orange/40',
                      )}
                      style={{
                        top: top + 1,
                        height,
                        left: `calc(${(col / cols) * 100}% + 4px)`,
                        width: `calc(${100 / cols}% - 8px)`,
                      }}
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
  onPickDay,
  open = 9 * 60,
  close = 20 * 60,
}: {
  date: Date;
  appointments: Appointment[];
  onPickDay: (d: Date) => void;
  open?: number;
  close?: number;
}) {
  const { intl } = useI18n();
  const now = useNowMinutes();
  const start = startOfWeek(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const range = hourRange(appointments, open, close);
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
              const count = appointments.filter((a) => isSameDay(toDate(a.start_at)!, d)).length;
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
              const items = appointments.filter((a) => isSameDay(toDate(a.start_at)!, d));
              return (
                <div key={d.toISOString()} className={cn('relative min-w-0 flex-1 border-l border-divider', isSameDay(d, now) && 'bg-primary-soft/30')}>
                  {hours.map((h) => (
                    <div key={h} className="border-t border-divider/80" style={{ height }} />
                  ))}
                  {layout(items).map(({ a, col, cols }) => {
                    const { s, e } = span(a);
                    const top = ((s - range.start * 60) / 60) * height;
                    const h = Math.max(20, ((e - s) / 60) * height - 2);
                    return (
                      <Link
                        key={a.id}
                        href={`/appointments/${a.id}`}
                        title={`${time(a.start_at)} · ${a.customer_name} · ${serviceTitle(a)}`}
                        className={cn(
                          'absolute overflow-hidden rounded-md bg-tile pl-2 text-left transition hover:z-10 hover:shadow-pop',
                          (a.status === 'cancelled' || a.status === 'no_show') && 'opacity-55',
                        )}
                        style={{ top: top + 1, height: h, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}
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
  onPickDay,
}: {
  date: Date;
  appointments: Appointment[];
  onPickDay: (d: Date) => void;
}) {
  const { intl } = useI18n();
  const now = new Date();
  const first = startOfMonth(date);
  const gridStart = startOfWeek(first);
  const last = endOfMonth(date);
  const weeks = Math.ceil(((last.getTime() - gridStart.getTime()) / 86400000 + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of appointments) {
      const key = apiDate(toDate(a.start_at)!);
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    map.forEach((list) => list.sort((x, y) => x.start_at.localeCompare(y.start_at)));
    return map;
  }, [appointments]);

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
                {items.slice(0, 3).map((a) => (
                  <span key={a.id} className="flex items-center gap-1 truncate rounded bg-tile px-1 py-0.5 text-[10.5px] text-strong">
                    <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_ACCENT[a.status])} />
                    <span className="tabular text-muted">{time(a.start_at)}</span>
                    <span className="truncate">{a.customer_name}</span>
                  </span>
                ))}
                {items.length > 3 && <span className="px-1 text-[10.5px] font-medium text-subtle">+{items.length - 3}</span>}
              </span>
              {items.length > 0 && (
                <span className="mt-auto flex gap-0.5 sm:hidden">
                  {items.slice(0, 4).map((a) => (
                    <span key={a.id} className={cn('size-1.5 rounded-full', STATUS_ACCENT[a.status])} />
                  ))}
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

export function AppointmentList({ appointments, showDate }: { appointments: Appointment[]; showDate?: boolean }) {
  const { intl } = useI18n();
  const duration = useDuration();
  const now = useNowMinutes();
  return (
    <ul className="space-y-2">
      {appointments.map((a) => (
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
      ))}
    </ul>
  );
}
