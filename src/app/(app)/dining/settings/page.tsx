'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { DayRulesTab } from '@/components/dining/day-rules';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { useDiningError, useRefreshDining } from '@/components/dining/shared';
import { NumberStepper, SaveButton, SettingRow, SettingsCard } from '@/components/settings/settings-form';
import { Page } from '@/components/shell/page';
import { Button, IconButton } from '@/components/ui/button';
import { Card, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { Input, Select, Switch } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import {
  diningApi,
  floorSetupApi,
  type DiningPolicy,
  type DiningSettings,
  type RestaurantProfile,
  type Shift,
  type ShiftOverride,
} from '@/lib/api/dining';
import { WEEKDAY_DISPLAY_ORDER, apiDate, minutesToTime, timeToMinutes, weekdayDayMonth, weekdayName } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

type Tab = 'profile' | 'rules' | 'shifts' | 'days' | 'prices';

/** Restoran parametrləri: profil, qaydalar, həftəlik növbələr, xüsusi günlər, qiymət və depozit. */
export default function DiningSettingsPage() {
  return (
    <RestaurantOnly>
      <Settings />
    </RestaurantOnly>
  );
}

function Settings() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [tab, setTab] = useState<Tab>('profile');
  const settings = useQuery({
    queryKey: dqk.settings(venueId),
    queryFn: () => diningApi.settings(venueId),
    enabled: venueId > 0,
  });

  return (
    <Page back="/settings" title={t('dnSettings')} subtitle={t('dnSettingsSubtitle')} width="narrow">
      <Segmented
        className="mb-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'profile', label: t('dnProfile') },
          { value: 'rules', label: t('dnRules') },
          { value: 'shifts', label: t('dnShifts') },
          { value: 'days', label: t('dnSpecialDays') },
          { value: 'prices', label: t('dnPricesTab') },
        ]}
      />
      {tab === 'profile' && <ProfileTab query={settings} />}
      {tab === 'rules' && <RulesTab query={settings} />}
      {tab === 'shifts' && <ShiftsTab />}
      {tab === 'days' && <SpecialDaysTab />}
      {tab === 'prices' && <DayRulesTab />}
    </Page>
  );
}

type SettingsQuery = ReturnType<typeof useQuery<DiningSettings>>;

function useSaved<T>(fn: (body: T) => Promise<unknown>, patch: (s: DiningSettings, data: unknown) => DiningSettings) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorText = useDiningError();
  const refresh = useRefreshDining();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      client.setQueryData<DiningSettings>(dqk.settings(venueId), (s) => (s ? patch(s, data) : s));
      refresh();
      toast.success(t('changesSaved'));
    },
    onError: (e) => toast.error(errorText(e)),
  });
}

// ── Profil ──────────────────────────────────────────────────

type ProfileForm = { cuisines: string[]; features: string[]; price_level: number | null; avg_check: string; menu_url: string };

function toProfileForm(r: RestaurantProfile): ProfileForm {
  return {
    cuisines: r.cuisines,
    features: r.features,
    price_level: r.price_level,
    avg_check: r.avg_check_minor != null ? String(r.avg_check_minor / 100) : '',
    menu_url: r.menu_url ?? '',
  };
}

function ProfileTab({ query }: { query: SettingsQuery }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [form, setForm] = useState<ProfileForm | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setForm(toProfileForm(query.data.restaurant));
  }, [query.data]);

  const save = useSaved(
    (f: ProfileForm) => {
      const check = f.avg_check.trim().replace(',', '.');
      return diningApi.updateRestaurant(venueId, {
        cuisines: f.cuisines,
        features: f.features,
        price_level: f.price_level,
        avg_check_minor: check === '' ? null : Math.round(Number(check) * 100),
        menu_url: f.menu_url.trim() || null,
      });
    },
    (s, data) => ({ ...s, restaurant: (data as RestaurantProfile) ?? s.restaurant }),
  );

  const set = (patch: Partial<ProfileForm>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const toggle = (list: string[], value: string, limit: number) =>
    list.includes(value) ? list.filter((x) => x !== value) : list.length >= limit ? list : [...list, value];
  const checkInvalid = !!form && form.avg_check.trim() !== '' && !(Number(form.avg_check.replace(',', '.')) >= 0);
  const urlInvalid = !!form && form.menu_url.trim() !== '' && !/^https:\/\/\S+$/.test(form.menu_url.trim());
  const dirty = !!form && !!query.data && JSON.stringify(form) !== JSON.stringify(toProfileForm(query.data.restaurant));

  return (
    <SettingsCard
      loading={query.isPending}
      error={query.isError}
      errorTitle={t('somethingWentWrong')}
      onRetry={() => query.refetch()}
      footer={<SaveButton dirty={dirty && !checkInvalid && !urlInvalid} loading={save.isPending} onClick={() => form && save.mutate(form)} />}
    >
      {form && query.data && (
        <div className="space-y-6">
          <ChipGroup
            title={t('dnCuisines')}
            hint={t('dnCuisinesHint')}
            options={query.data.catalog.cuisines}
            prefix="dnCuisine_"
            value={form.cuisines}
            onToggle={(v) => set({ cuisines: toggle(form.cuisines, v, 6) })}
          />
          <ChipGroup
            title={t('dnFeatures')}
            options={query.data.catalog.features}
            prefix="dnFeature_"
            value={form.features}
            onToggle={(v) => set({ features: toggle(form.features, v, 20) })}
          />
          <div>
            <p className="mb-2 text-[13px] font-medium text-strong">{t('dnPriceLevel')}</p>
            <Segmented
              value={form.price_level ?? 0}
              onChange={(v) => set({ price_level: v === 0 ? null : v })}
              options={[
                { value: 0, label: '—' },
                ...[1, 2, 3, 4].map((n) => ({ value: n, label: '₼'.repeat(n) })),
              ]}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('dnAvgCheck')}
              inputMode="decimal"
              value={form.avg_check}
              onChange={(e) => set({ avg_check: e.target.value })}
              trailing={<span className="text-[13px]">₼</span>}
              error={checkInvalid ? ' ' : undefined}
            />
            <Input
              label={t('dnMenuUrl')}
              type="url"
              placeholder="https://"
              value={form.menu_url}
              onChange={(e) => set({ menu_url: e.target.value })}
              error={urlInvalid ? ' ' : undefined}
            />
          </div>
        </div>
      )}
    </SettingsCard>
  );
}

function ChipGroup({
  title,
  hint,
  options,
  prefix,
  value,
  onToggle,
}: {
  title: string;
  hint?: string;
  options: string[];
  prefix: string;
  value: string[];
  onToggle: (v: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div>
      <p className={cn('text-[13px] font-medium text-strong', hint ? 'mb-0.5' : 'mb-2')}>{title}</p>
      {hint && <p className="mb-2 text-[12px] text-subtle">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((code) => {
          const key = `${prefix}${code}`;
          const text = t(key as MessageKey);
          const label = text === key ? code : text;
          const on = value.includes(code);
          return (
            <button
              key={code}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(code)}
              className={cn(
                'h-8 rounded-full border px-3.5 text-[13px] font-medium transition',
                on ? 'border-inverse bg-inverse text-on-inverse' : 'border-border bg-card text-muted hover:border-subtle hover:text-strong',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Qaydalar ────────────────────────────────────────────────

/** Başlama saatlarının addımı — `resource.shift.slot_step` / `dining.policy.slot_step`. */
const STEPS = [10, 15, 20, 30, 60];

function RulesTab({ query }: { query: SettingsQuery }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [form, setForm] = useState<DiningPolicy | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setForm(query.data.policy);
  }, [query.data]);

  const save = useSaved(
    (p: DiningPolicy) => diningApi.updatePolicy(venueId, p),
    (s, data) => ({ ...s, policy: (data as DiningPolicy) ?? s.policy }),
  );

  const set = (patch: Partial<DiningPolicy>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const dirty = !!form && JSON.stringify(form) !== JSON.stringify(query.data?.policy);
  const min = (n: number) => t('minutesShort', { count: n }).replace(String(n), '').trim();

  const bands = form ? [...form.turn_times].sort((a, b) => (a.max ?? 1e9) - (b.max ?? 1e9)) : [];
  const bandsInvalid =
    !!form && (new Set(bands.map((b) => b.max)).size !== bands.length || bands.filter((b) => b.max == null).length !== 1);

  return (
    <SettingsCard
      loading={query.isPending}
      error={query.isError}
      errorTitle={t('somethingWentWrong')}
      onRetry={() => query.refetch()}
      footer={<SaveButton dirty={dirty && !bandsInvalid} loading={save.isPending} onClick={() => form && save.mutate(form)} />}
    >
      {form && (
        <div className="space-y-6">
          <div>
            <p className="text-[14px] font-medium text-strong">{t('dnTurnTimes')}</p>
            <p className="mt-0.5 mb-3 text-[12.5px] text-subtle">{t('dnTurnTimesHint')}</p>
            <ul className="space-y-2">
              {bands.map((band, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  <span className="w-36 text-[13.5px] text-muted">
                    {band.max == null ? (bands.length === 1 ? t('dnTurnEveryone') : t('dnTurnMore')) : t('dnTurnUpTo', { count: band.max })}
                  </span>
                  {band.max != null && (
                    <NumberStepper
                      value={band.max}
                      min={1}
                      max={200}
                      onChange={(v) => set({ turn_times: bands.map((b, j) => (j === i ? { ...b, max: v } : b)) })}
                    />
                  )}
                  <NumberStepper
                    value={band.minutes}
                    min={15}
                    max={480}
                    step={15}
                    suffix={min(band.minutes)}
                    onChange={(v) => set({ turn_times: bands.map((b, j) => (j === i ? { ...b, minutes: v } : b)) })}
                  />
                  {band.max != null && (
                    <IconButton label={t('delete')} onClick={() => set({ turn_times: bands.filter((_, j) => j !== i) })}>
                      <X className="size-4" />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
            {bands.length < 6 && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                icon={<Plus className="size-4" />}
                onClick={() => {
                  const fixed = bands.filter((b) => b.max != null).map((b) => b.max!);
                  const next = (fixed.length ? Math.max(...fixed) : 0) + 2;
                  const open = bands.find((b) => b.max == null);
                  set({ turn_times: [...bands, { max: next, minutes: open?.minutes ?? 60 }] });
                }}
              >
                {t('dnAddBand')}
              </Button>
            )}
          </div>

          <div className="divide-y divide-divider">
            <SettingRow
              title={t('dnSlotStep')}
              hint={t('dnSlotStepHint')}
              control={
                <Segmented
                  size="sm"
                  value={form.slot_step ?? 15}
                  onChange={(v) => set({ slot_step: v })}
                  options={STEPS.map((n) => ({ value: n, label: String(n) }))}
                />
              }
            />
            <SettingRow
              title={t('dnBuffer')}
              control={<NumberStepper value={form.buffer_minutes} onChange={(v) => set({ buffer_minutes: v })} min={0} max={60} step={5} />}
            />
            <SettingRow
              title={t('dnGrace')}
              control={<NumberStepper value={form.grace_minutes} onChange={(v) => set({ grace_minutes: v })} min={0} max={60} step={5} />}
            />
            <SettingRow
              title={t('dnFreeCancelHours')}
              control={<NumberStepper value={form.free_cancel_hours} onChange={(v) => set({ free_cancel_hours: v })} min={0} max={72} />}
            />
            <SettingRow
              title={t('dnRequestThreshold')}
              control={<NumberStepper value={form.request_threshold} onChange={(v) => set({ request_threshold: v })} min={2} max={100} />}
            />
            <SettingRow
              title={t('dnRequestReply')}
              control={
                <NumberStepper value={form.request_reply_minutes} onChange={(v) => set({ request_reply_minutes: v })} min={5} max={1440} step={5} />
              }
            />
            <SettingRow
              title={t('dnMaxParty')}
              control={<NumberStepper value={form.max_party} onChange={(v) => set({ max_party: v })} min={1} max={200} />}
            />
            <SettingRow
              title={t('dnHorizon')}
              control={<NumberStepper value={form.horizon_days} onChange={(v) => set({ horizon_days: v })} min={1} max={365} />}
            />
            <SettingRow
              title={t('dnPacing')}
              hint={t('dnPacingHint')}
              control={
                <div className="flex items-center gap-3">
                  <Switch
                    checked={form.pacing_per_slot != null}
                    onChange={(on) => set({ pacing_per_slot: on ? 20 : null })}
                    label={t('dnPacing')}
                  />
                  {form.pacing_per_slot != null && (
                    <NumberStepper value={form.pacing_per_slot} onChange={(v) => set({ pacing_per_slot: v })} min={1} max={500} />
                  )}
                </div>
              }
            />
          </div>
        </div>
      )}
    </SettingsCard>
  );
}

// ── Növbələr ────────────────────────────────────────────────

type ShiftRow = Shift & { key: string };
let seq = 0;
const key = () => `s-${++seq}`;

function useFloorSetup() {
  const venueId = useVenueId();
  return useQuery({ queryKey: dqk.floorSetup(venueId), queryFn: () => floorSetupApi.get(venueId), enabled: venueId > 0 });
}

function ShiftsTab() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorText = useDiningError();
  const refresh = useRefreshDining();
  const query = useFloorSetup();
  const initial = useMemo<ShiftRow[]>(() => (query.data?.shifts ?? []).map((s) => ({ ...s, key: key() })), [query.data]);
  const [rows, setRows] = useState<ShiftRow[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setRows(initial);
  }, [query.data, initial]);

  const strip = (list: ShiftRow[]) =>
    list
      .map((r) => ({
        weekday: r.weekday,
        name: r.name,
        start_minutes: r.start_minutes,
        end_minutes: r.end_minutes,
        last_start_minutes: r.last_start_minutes,
        slot_step: r.slot_step ?? 15,
      }))
      .sort((a, b) => a.weekday - b.weekday || a.start_minutes - b.start_minutes);

  const save = useMutation({
    mutationFn: () => floorSetupApi.saveShifts(venueId, rows ?? []),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: dqk.floorSetup(venueId) });
      refresh();
      toast.success(t('changesSaved'));
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const set = (k: string, patch: Partial<Shift>) => setRows((all) => all?.map((r) => (r.key === k ? { ...r, ...patch } : r)) ?? all);
  const dirty = !!rows && JSON.stringify(strip(rows)) !== JSON.stringify(strip(initial));
  const invalid = !!rows && rows.some((r) => !r.name.trim() || (r.end_minutes !== 0 && r.end_minutes <= r.start_minutes));

  const copyToAll = (weekday: number) =>
    setRows((all) => {
      if (!all) return all;
      const source = all.filter((r) => r.weekday === weekday);
      return [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
        d === weekday ? source : source.map((s) => ({ ...s, id: undefined, weekday: d, key: key() })),
      );
    });

  return (
    <SettingsCard
      loading={query.isPending || !rows}
      error={query.isError}
      errorTitle={t('somethingWentWrong')}
      onRetry={() => query.refetch()}
      footer={<SaveButton dirty={dirty && !invalid} loading={save.isPending} onClick={() => save.mutate()} />}
    >
      {rows && (
        <div>
          <p className="mb-4 text-[12.5px] text-subtle">{t('dnShiftsHint')}</p>
          <ul className="divide-y divide-divider">
            {WEEKDAY_DISPLAY_ORDER.map((weekday) => {
              const day = rows.filter((r) => r.weekday === weekday).sort((a, b) => a.start_minutes - b.start_minutes);
              return (
                <li key={weekday} className="py-4 first:pt-0 last:pb-0">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className={cn('text-[14px] font-semibold', day.length ? 'text-strong' : 'text-subtle')}>
                      {weekdayName(weekday, intl)}
                      {!day.length && <span className="ml-2 text-[12.5px] font-normal">· {t('dnClosedDay')}</span>}
                    </p>
                    <div className="flex gap-1">
                      {day.length > 0 && (
                        <Button variant="ghost" size="sm" icon={<Copy className="size-4" />} onClick={() => copyToAll(weekday)}>
                          <span className="hidden sm:inline">{t('dnCopyToAll')}</span>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Plus className="size-4" />}
                        onClick={() => {
                          const last = day[day.length - 1];
                          const start = last ? Math.min(last.end_minutes || 1380, 1380) : 720;
                          setRows((all) => [
                            ...(all ?? []),
                            {
                              key: key(),
                              weekday,
                              name: `${t('dnShifts')} ${day.length + 1}`,
                              start_minutes: start,
                              end_minutes: Math.min(start + 240, 1439),
                              last_start_minutes: null,
                              slot_step: 15,
                            },
                          ]);
                        }}
                      >
                        <span className="hidden sm:inline">{t('dnAddShift')}</span>
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {day.map((s) => {
                      const bad = s.end_minutes !== 0 && s.end_minutes <= s.start_minutes;
                      return (
                        <div key={s.key} className="flex flex-wrap items-end gap-2 rounded-[12px] bg-tile/60 p-2.5">
                          <Input
                            aria-label={t('name')}
                            value={s.name}
                            maxLength={40}
                            onChange={(e) => set(s.key, { name: e.target.value })}
                            containerClassName="w-32"
                          />
                          <TimeBox label={t('dnShiftFrom')} value={s.start_minutes} onChange={(v) => v != null && set(s.key, { start_minutes: v })} invalid={bad} />
                          <TimeBox label={t('dnShiftTo')} value={s.end_minutes} onChange={(v) => v != null && set(s.key, { end_minutes: v })} invalid={bad} />
                          <TimeBox
                            label={t('dnLastSeating')}
                            value={s.last_start_minutes}
                            onChange={(v) => set(s.key, { last_start_minutes: v })}
                            optional
                          />
                          <Select
                            aria-label="slot"
                            value={s.slot_step ?? 15}
                            onChange={(e) => set(s.key, { slot_step: Number(e.target.value) })}
                            className="w-24"
                          >
                            {STEPS.map((n) => (
                              <option key={n} value={n}>
                                {t('minutesShort', { count: n })}
                              </option>
                            ))}
                          </Select>
                          <IconButton
                            label={t('delete')}
                            className="ml-auto"
                            onClick={() => setRows((all) => all?.filter((r) => r.key !== s.key) ?? all)}
                          >
                            <X className="size-4" />
                          </IconButton>
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </SettingsCard>
  );
}

function TimeBox({
  label,
  value,
  onChange,
  invalid,
  optional,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  invalid?: boolean;
  optional?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11.5px] text-subtle">{label}</span>
      <input
        type="time"
        step={300}
        value={value == null ? '' : minutesToTime(Math.min(value, 1439))}
        onChange={(e) => {
          if (optional && e.target.value === '') return onChange(null);
          const m = timeToMinutes(e.target.value);
          if (m != null) onChange(m);
        }}
        className={cn(
          'h-10 w-[104px] rounded-[10px] border border-border bg-card px-3 text-[14px] text-strong tabular shadow-button outline-none focus:border-primary focus:ring-4 focus:ring-primary/10',
          invalid && 'border-red',
        )}
      />
    </label>
  );
}

// ── Xüsusi günlər ───────────────────────────────────────────

function SpecialDaysTab() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorText = useDiningError();
  const refresh = useRefreshDining();
  const query = useFloorSetup();
  const [adding, setAdding] = useState(false);

  const remove = useMutation({
    mutationFn: (id: number) => floorSetupApi.deleteOverride(venueId, id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: dqk.floorSetup(venueId) });
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (query.isError) return <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />;
  if (query.isPending) return <Skeleton className="h-60 rounded-2xl" />;

  const days = [...query.data.overrides].sort((a, b) => a.day.localeCompare(b.day));

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-strong">{t('dnSpecialDays')}</h2>
        <Button variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          {t('dnAddSpecialDay')}
        </Button>
      </div>
      {days.length === 0 ? (
        <p className="py-6 text-center text-[13.5px] text-subtle">{t('dnNoSpecialDays')}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {days.map((o: ShiftOverride) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-[14px] font-semibold text-strong">{weekdayDayMonth(o.day, intl)}</p>
                <p className="text-[12.5px] text-subtle">
                  {o.is_closed
                    ? t('dnClosedDay')
                    : `${o.name ?? ''} · ${minutesToTime(o.start_minutes ?? 0)}–${minutesToTime(o.end_minutes ?? 0)}`}
                  {o.note ? ` · ${o.note}` : ''}
                </p>
              </div>
              <IconButton
                label={t('delete')}
                onClick={async () => {
                  if (await confirm({ title: t('delete'), message: weekdayDayMonth(o.day, intl), confirmLabel: t('delete') })) {
                    remove.mutate(o.id);
                  }
                }}
              >
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <SpecialDayModal open={adding} onClose={() => setAdding(false)} />
    </Card>
  );
}

function SpecialDayModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorText = useDiningError();
  const refresh = useRefreshDining();
  const today = apiDate(new Date());
  const [day, setDay] = useState(today);
  const [closed, setClosed] = useState(true);
  const [name, setName] = useState('');
  const [start, setStart] = useState<number | null>(720);
  const [end, setEnd] = useState<number | null>(1380);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay(today);
    setClosed(true);
    setName('');
    setStart(720);
    setEnd(1380);
    setNote('');
  }, [open, today]);

  const create = useMutation({
    mutationFn: () =>
      floorSetupApi.createOverride(venueId, {
        day,
        is_closed: closed,
        ...(closed ? {} : { name: name.trim(), start_minutes: start ?? 0, end_minutes: end ?? 0 }),
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: dqk.floorSetup(venueId) });
      refresh();
      toast.success(t('changesSaved'));
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const invalid = !day || day < today || (!closed && (!name.trim() || start == null || end == null || (end !== 0 && end <= start)));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('dnAddSpecialDay')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button disabled={invalid} loading={create.isPending} onClick={() => create.mutate()}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label={t('date')} type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} />
        <SettingRow title={t('dnClosedDay')} control={<Switch checked={closed} onChange={setClosed} label={t('dnClosedDay')} />} />
        {!closed && (
          <div className="flex flex-wrap items-end gap-2">
            <Input label={t('name')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} containerClassName="w-40" />
            <TimeBox label={t('dnShiftFrom')} value={start} onChange={setStart} />
            <TimeBox label={t('dnShiftTo')} value={end} onChange={setEnd} />
          </div>
        )}
        <Input label={t('dnNote')} value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}
