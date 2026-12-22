'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { TimeBox, daySpanValid } from '@/components/staff/week-editor';
import { Button, IconButton } from '@/components/ui/button';
import { Card, ErrorState, Pill, Segmented, Skeleton } from '@/components/ui/display';
import { Checkbox, Input, Label } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { venueApi } from '@/lib/api/endpoints';
import { apiDate, dayMonth, minutesToTime } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { SpecialDay, SpecialDayInput } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * XÜSUSİ GÜNLƏR — bayram, təmir: həmin tarix(lər)də bağlı və ya fərqli
 * saatla. Həftəlik iş saatını həmin gün əvəz edir: gözəllikdə işçilərin
 * saatdan kənar vaxtları, restoranda masalar satılmır. Mövcud rezervlərə
 * toxunulmur — sayı göstərilir.
 */
export function SpecialDaysCard() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const { can } = useAccess();
  const editable = can('settings.manage');
  const [editing, setEditing] = useState<SpecialDay | 'new' | null>(null);

  const days = useQuery({ queryKey: qk.specialDays(venueId), queryFn: () => venueApi.specialDays(venueId), enabled: venueId > 0 });

  const remove = useMutation({
    mutationFn: (id: number) => venueApi.deleteSpecialDay(venueId, id),
    onSuccess: () => client.invalidateQueries({ queryKey: qk.specialDays(venueId) }),
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (days.isError) return <ErrorState title={errorMessage(days.error)} onRetry={() => days.refetch()} />;
  if (days.isPending) return <Skeleton className="h-40 rounded-2xl" />;

  const upcoming = days.data.filter((d) => !d.past);
  const past = days.data.filter((d) => d.past);

  const row = (d: SpecialDay) => (
    <li key={d.id} className={cn('flex items-start justify-between gap-3 py-3.5', d.past && 'opacity-60')}>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-semibold text-strong">{rangeText(d, intl)}</span>
          {d.repeats_yearly && <Pill tone="info">{t('bhSpecialEveryYear')}</Pill>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {d.is_open ? (
            <Pill tone="warning">
              {minutesToTime(d.open_minutes)}–{minutesToTime(d.close_minutes)}
              {d.overnight ? ` (${t('bhNextDay')})` : ''}
            </Pill>
          ) : (
            <Pill tone="danger">{t('bhSpecialClosed')}</Pill>
          )}
          {d.note && <span className="text-[13px] text-muted">{d.note}</span>}
        </div>
      </div>
      {editable && (
        <div className="flex shrink-0 items-center gap-1">
          <IconButton label={t('bhSpecialEdit')} onClick={() => setEditing(d)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton
            label={t('delete')}
            onClick={async () => {
              if (await confirm({ title: t('delete'), message: `${rangeText(d, intl)}${d.note ? ` · ${d.note}` : ''}`, confirmLabel: t('delete') })) {
                remove.mutate(d.id);
              }
            }}
          >
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      )}
    </li>
  );

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-strong">{t('bhSpecialTitle')}</h2>
        {editable && (
          <Button variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            {t('bhSpecialAdd')}
          </Button>
        )}
      </div>
      <p className="mb-4 text-[13px] text-subtle">{t('bhSpecialHint')}</p>
      {days.data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <CalendarOff className="size-6 text-subtle" />
          <p className="text-[13.5px] text-subtle">{t('bhSpecialEmpty')}</p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-divider">{upcoming.map(row)}</ul>
          {past.length > 0 && (
            <>
              <p className="mt-4 mb-1 text-[12px] font-semibold tracking-wide text-subtle uppercase">{t('bhSpecialPast')}</p>
              <ul className="divide-y divide-divider">{past.map(row)}</ul>
            </>
          )}
        </>
      )}
      <SpecialDayModal day={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}

function rangeText(d: Pick<SpecialDay, 'starts_on' | 'ends_on'>, intl: string) {
  return d.starts_on === d.ends_on ? dayMonth(d.starts_on, intl) : `${dayMonth(d.starts_on, intl)} – ${dayMonth(d.ends_on, intl)}`;
}

/**
 * Tarixi dəyişməyən bayramlar (Azərbaycan) — bir toxunuşla doldurulur.
 * Ramazan və Qurban hər il dəyişir: onları sahib özü yazır.
 */
const HOLIDAYS: { key: MessageKey; from: string; to: string }[] = [
  { key: 'bhHolNewYear', from: '01-01', to: '01-02' },
  { key: 'bhHolWomen', from: '03-08', to: '03-08' },
  { key: 'bhHolNovruz', from: '03-20', to: '03-24' },
  { key: 'bhHolVictoryMay', from: '05-09', to: '05-09' },
  { key: 'bhHolIndependence', from: '05-28', to: '05-28' },
  { key: 'bhHolSalvation', from: '06-15', to: '06-15' },
  { key: 'bhHolArmedForces', from: '06-26', to: '06-26' },
  { key: 'bhHolVictoryNov', from: '11-08', to: '11-08' },
  { key: 'bhHolFlag', from: '11-09', to: '11-09' },
  { key: 'bhHolSolidarity', from: '12-31', to: '12-31' },
];

type Form = {
  starts_on: string;
  ends_on: string;
  several: boolean;
  is_open: boolean;
  start: number;
  end: number;
  note: string;
  repeats_yearly: boolean;
};

function toForm(d: SpecialDay | null, today: string): Form {
  return {
    starts_on: d?.starts_on ?? today,
    ends_on: d?.ends_on ?? today,
    several: d != null && d.ends_on !== d.starts_on,
    is_open: d?.is_open ?? false,
    start: d?.open_minutes ?? 600,
    end: d?.close_minutes ?? 1080,
    note: d?.note ?? '',
    repeats_yearly: d?.repeats_yearly ?? false,
  };
}

/** Bayramın bu il və ya gələn il düşən tarixləri. */
function nextHoliday(from: string, to: string, today: string) {
  let year = Number(today.slice(0, 4));
  if (`${year}-${to}` < today) year += 1;
  return { starts_on: `${year}-${from}`, ends_on: `${year}-${to}` };
}

function SpecialDayModal({ day, onClose }: { day: SpecialDay | 'new' | null; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const open = day !== null;
  const existing = day !== null && day !== 'new' ? day : null;
  const today = apiDate(new Date());
  const [form, setForm] = useState<Form>(() => toForm(null, today));

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(toForm(existing, today));
  }, [open, existing, today]);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const body = (): SpecialDayInput => ({
    starts_on: form.starts_on,
    ends_on: form.several ? form.ends_on : form.starts_on,
    is_open: form.is_open,
    open_minutes: form.is_open ? form.start : null,
    close_minutes: form.is_open ? form.end : null,
    note: form.note.trim() || null,
    repeats_yearly: form.repeats_yearly,
  });

  const save = useMutation({
    mutationFn: () => (existing ? venueApi.updateSpecialDay(venueId, existing.id, body()) : venueApi.createSpecialDay(venueId, body())),
    onSuccess: (saved) => {
      client.invalidateQueries({ queryKey: qk.specialDays(venueId) });
      toast.success(t('bhSpecialSaved'));
      if ((saved.bookings_affected ?? 0) > 0) {
        toast.warning(t('bhSpecialAffected', { count: saved.bookings_affected ?? 0 }), { duration: 10_000 });
      }
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const b = body();
  const invalid =
    !b.starts_on ||
    (form.several && (!form.ends_on || form.ends_on < form.starts_on)) ||
    (b.is_open && !daySpanValid({ start: form.start, end: form.end }, true));
  const nextDay = form.is_open && form.end % 1440 !== form.start && form.end <= form.start;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={t(existing ? 'bhSpecialEdit' : 'bhSpecialAdd')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button disabled={invalid} loading={save.isPending} onClick={() => save.mutate()}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {!existing && (
          <div>
            <Label>{t('bhSpecialPresets')}</Label>
            <div className="flex flex-wrap gap-1.5">
              {HOLIDAYS.map((h) => (
                <button
                  key={h.key}
                  type="button"
                  onClick={() => {
                    const dates = nextHoliday(h.from, h.to, today);
                    set({ ...dates, several: h.from !== h.to, note: t(h.key), repeats_yearly: true });
                  }}
                  className="h-8 rounded-full border border-border bg-card px-3 text-[12.5px] font-medium text-strong transition hover:bg-tile"
                >
                  {t(h.key)}
                </button>
              ))}
            </div>
          </div>
        )}

        <section className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              type="date"
              label={form.several ? t('bhSpecialFrom') : t('bhSpecialDate')}
              value={form.starts_on}
              onChange={(e) => set({ starts_on: e.target.value, ends_on: form.ends_on < e.target.value ? e.target.value : form.ends_on })}
            />
            {form.several && (
              <Input
                type="date"
                label={t('bhSpecialTo')}
                value={form.ends_on}
                min={form.starts_on || undefined}
                onChange={(e) => set({ ends_on: e.target.value })}
              />
            )}
          </div>
          <Checkbox checked={form.several} onChange={(several) => set({ several })} label={t('bhSpecialSeveralDays')} />
        </section>

        <section className="space-y-3">
          <Segmented
            value={form.is_open ? 'open' : 'closed'}
            onChange={(v) => set({ is_open: v === 'open' })}
            options={[
              { value: 'closed', label: t('bhSpecialClosed') },
              { value: 'open', label: t('bhSpecialOtherHours') },
            ]}
          />
          {form.is_open && (
            <div className="flex flex-wrap items-center gap-2">
              <TimeBox value={form.start} onChange={(start) => set({ start })} invalid={invalid && b.is_open} />
              <span className="text-subtle">–</span>
              <TimeBox value={form.end} onChange={(end) => set({ end })} invalid={invalid && b.is_open} />
              {nextDay && (
                <span className="rounded-full bg-info-soft px-2 py-0.5 text-[11.5px] font-medium text-on-info-soft">{t('bhNextDay')}</span>
              )}
            </div>
          )}
        </section>

        <Input
          label={t('bhSpecialNote')}
          value={form.note}
          maxLength={80}
          placeholder={t('bhSpecialNotePlaceholder')}
          onChange={(e) => set({ note: e.target.value })}
        />
        <Checkbox
          checked={form.repeats_yearly}
          onChange={(repeats_yearly) => set({ repeats_yearly })}
          label={t('bhSpecialYearly')}
          description={t('bhSpecialYearlyHint')}
        />
      </div>
    </Modal>
  );
}
