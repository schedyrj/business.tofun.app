'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ErrorState, Skeleton } from '@/components/ui/display';
import { Switch } from '@/components/ui/field';
import { ApiError } from '@/lib/api/client';
import { staffApi } from '@/lib/api/endpoints';
import { WEEKDAY_DISPLAY_ORDER, minutesToTime, timeToMinutes, weekdayName } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export type DayRow = { weekday: number; on: boolean; start: number; end: number };

/**
 * Həftə redaktoru — iş saatları da, işçinin həftəsi də bundan istifadə edir.
 * Həftə günü backend nömrələməsidir: 0 = Bazar … 6 = Şənbə.
 */
export function DaysEditor({
  rows,
  onChange,
  limits,
  overnight,
}: {
  rows: DayRow[];
  onChange: (rows: DayRow[]) => void;
  /** Hər gün üçün icazə verilən aralıq (məs. məkanın iş saatı) — ipucu üçün. */
  limits?: Record<number, { open: boolean; start: number; end: number } | undefined>;
  /**
   * Gecəni keçən gün olar (məkanın iş saatı): bağlanma açılışdan tezdirsə
   * ertəsi gündür (11:00–02:00). İşçinin həftəsi gecə yarısını keçmir.
   */
  overnight?: boolean;
}) {
  const { t, intl } = useI18n();
  const set = (weekday: number, patch: Partial<DayRow>) =>
    onChange(rows.map((r) => (r.weekday === weekday ? { ...r, ...patch } : r)));

  return (
    <ul className="divide-y divide-divider">
      {WEEKDAY_DISPLAY_ORDER.map((weekday) => {
        const row = rows.find((r) => r.weekday === weekday)!;
        const limit = limits?.[weekday];
        const invalid = row.on && !daySpanValid(row, overnight);
        const nextDay = overnight && row.on && !invalid && row.end <= row.start;
        return (
          <li key={weekday} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
            <div className="flex w-40 items-center gap-3">
              <Switch checked={row.on} onChange={(on) => set(weekday, { on })} label={weekdayName(weekday, intl)} />
              <span className={cn('text-[14px] font-medium', row.on ? 'text-strong' : 'text-subtle')}>
                {weekdayName(weekday, intl)}
              </span>
            </div>
            {row.on ? (
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <TimeBox value={row.start} onChange={(start) => set(weekday, { start })} invalid={invalid} />
                <span className="text-subtle">–</span>
                <TimeBox value={row.end} onChange={(end) => set(weekday, { end })} invalid={invalid} />
                {nextDay && (
                  <span className="rounded-full bg-info-soft px-2 py-0.5 text-[11.5px] font-medium text-on-info-soft">
                    {t('bhNextDay')}
                  </span>
                )}
                <button
                  type="button"
                  className="ml-1 hidden size-8 items-center justify-center rounded-lg text-subtle hover:bg-tile hover:text-strong sm:flex"
                  title={t('webCopyToAll')}
                  aria-label={t('webCopyToAll')}
                  onClick={() => onChange(rows.map((r) => (r.on ? { ...r, start: row.start, end: row.end } : r)))}
                >
                  <Copy className="size-4" />
                </button>
                {limit && (
                  <span className="text-[12px] text-subtle sm:ml-auto">
                    {limit.open
                      ? t('webVenueHoursHint', { hours: `${minutesToTime(limit.start)}–${minutesToTime(limit.end)}` })
                      : t('closed')}
                  </span>
                )}
              </div>
            ) : (
              <span className="flex-1 text-[13px] text-subtle">{t('webDayOff')}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Gün aralığı düzgündürmü: adi gündə bağlanma açılışdan sonradır; gecəni
 * keçə bilən gündə (iş saatı) yalnız eyni saat olmaz.
 */
export function daySpanValid(row: Pick<DayRow, 'start' | 'end'>, overnight?: boolean) {
  return overnight ? row.end % 1440 !== row.start % 1440 : row.end > row.start;
}

export function TimeBox({ value, onChange, invalid }: { value: number; onChange: (v: number) => void; invalid?: boolean }) {
  return (
    <input
      type="time"
      step={900}
      value={minutesToTime(Math.min(value, 1439))}
      onChange={(e) => {
        const m = timeToMinutes(e.target.value);
        if (m != null) onChange(m);
      }}
      className={cn(
        'h-10 w-[104px] rounded-[10px] border border-border bg-card px-3 text-[14px] text-strong tabular shadow-button outline-none focus:border-primary focus:ring-4 focus:ring-primary/10',
        invalid && 'border-red',
      )}
    />
  );
}

export function WeekEditor({ staffId }: { staffId: number }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({ queryKey: qk.staffSchedule(staffId), queryFn: () => staffApi.schedule(staffId) });
  const [rows, setRows] = useState<DayRow[] | null>(null);

  useEffect(() => {
    if (!query.data) return;
    const venue = query.data.venue_hours;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
        const d = query.data.week.find((w) => w.weekday === weekday);
        const v = venue.find((h) => h.weekday === weekday);
        return {
          weekday,
          on: d?.is_working ?? false,
          start: d?.start_minutes ?? v?.open_minutes ?? 540,
          end: d?.end_minutes ?? v?.close_minutes ?? 1080,
        };
      }),
    );
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      staffApi.saveSchedule(
        staffId,
        rows!.map((r) => ({
          weekday: r.weekday,
          is_working: r.on,
          start_minutes: r.on ? r.start : null,
          end_minutes: r.on ? Math.min(r.end, 1439) : null,
        })),
      ),
    onSuccess: () => {
      toast.success(t('scheduleSaved'));
      client.invalidateQueries({ queryKey: qk.staffSchedule(staffId) });
      client.invalidateQueries({ queryKey: qk.staffMember(staffId) });
      client.invalidateQueries({ queryKey: qk.staff(venueId) });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'SHIFT_OUTSIDE_VENUE_HOURS') return void toast.error(error.message);
      toast.error(errorMessage(error));
    },
  });

  if (query.isLoading || (!rows && !query.isError)) return <Skeleton className="h-80" />;
  if (query.isError) return <ErrorState title={t('settingsNotLoadedHint')} onRetry={() => query.refetch()} />;

  const limits = Object.fromEntries(
    query.data!.venue_hours.map((h) => [h.weekday, { open: h.is_open, start: h.open_minutes ?? 0, end: h.close_minutes ?? 0 }]),
  );
  const invalid = rows!.some((r) => r.on && r.end <= r.start);

  return (
    <div>
      {query.data!.follows_venue_hours && (
        <p className="mb-3 rounded-[10px] bg-info-soft px-3.5 py-2.5 text-[12.5px] text-on-info-soft">{t('scheduleFollowsVenue')}</p>
      )}
      <DaysEditor rows={rows!} onChange={setRows} limits={limits} />
      <div className="mt-5 flex justify-end">
        <Button loading={save.isPending} disabled={invalid || !rows!.some((r) => r.on)} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </div>
  );
}
