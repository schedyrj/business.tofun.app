'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button, IconButton } from '@/components/ui/button';
import { Card, ErrorState, Pill, Segmented, Skeleton } from '@/components/ui/display';
import { Checkbox, Input, Label, Switch } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import {
  dayRuleApi,
  floorSetupApi,
  menuApi,
  type DayRule,
  type DayRuleInput,
  type DepositMode,
} from '@/lib/api/dining';
import { WEEKDAY_DISPLAY_ORDER, apiDate, dayMonth, weekdayName } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { amountText, signedAmount, useDiningError, useRefreshDining } from './shared';

/**
 * XÜSUSİ GÜNLƏRİN QİYMƏTİ VƏ DEPOZİTİ: seçilmiş günlərdə (hər həftə və/və ya
 * konkret tarixlər) bütün menyuya faiz, ayrı-ayrı yeməyə öz qiyməti, depozit
 * (nəfərə / masaya, bütün və ya seçilmiş masalar). Depozit onlayn ödənilmir —
 * tətbiq göstərir, restoran özü alır.
 */
export function DayRulesTab() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorText = useDiningError();
  const refresh = useRefreshDining();
  const [editing, setEditing] = useState<DayRule | 'new' | null>(null);

  const rules = useQuery({ queryKey: dqk.dayRules(venueId), queryFn: () => dayRuleApi.list(venueId), enabled: venueId > 0 });

  const saved = (data: { rules: DayRule[] }) => {
    client.setQueryData(dqk.dayRules(venueId), data);
    refresh();
  };
  const toggle = useMutation({
    mutationFn: (r: DayRule) => dayRuleApi.update(venueId, r.id, { ...withoutId(r), is_active: !r.is_active }),
    onSuccess: saved,
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => dayRuleApi.remove(venueId, id),
    onSuccess: saved,
    onError: (e) => toast.error(errorText(e)),
  });

  if (rules.isError) return <ErrorState title={errorText(rules.error)} onRetry={() => rules.refetch()} />;
  if (rules.isPending) return <Skeleton className="h-60 rounded-2xl" />;

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-strong">{t('dnDayRulesTitle')}</h2>
        <Button variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          {t('dnDayRuleAdd')}
        </Button>
      </div>
      <p className="mb-4 text-[13px] text-subtle">{t('dnDayRulesHint')}</p>
      {rules.data.rules.length === 0 ? (
        <p className="py-6 text-center text-[13.5px] text-subtle">{t('dnDayRulesEmpty')}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {rules.data.rules.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 py-3.5">
              <div className={cn('min-w-0 space-y-1', !r.is_active && 'opacity-60')}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-strong">{r.name}</span>
                  <Pill tone={r.is_active ? 'success' : 'neutral'}>{t(r.is_active ? 'dnDayRuleActive' : 'dnDayRuleOff')}</Pill>
                </div>
                <p className="text-[12.5px] text-muted">{whenText(r, t, intl)}</p>
                <p className="text-[12.5px] text-muted">{effectText(r, t)}</p>
                {r.note && <p className="text-[12.5px] text-subtle">{r.note}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Switch checked={r.is_active} onChange={() => toggle.mutate(r)} label={t('dnDayRuleActive')} />
                <IconButton label={t('dnDayRuleEdit')} onClick={() => setEditing(r)}>
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton
                  label={t('delete')}
                  onClick={async () => {
                    if (await confirm({ title: t('delete'), message: r.name, confirmLabel: t('delete') })) remove.mutate(r.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <DayRuleModal rule={editing} onClose={() => setEditing(null)} onSaved={saved} />
    </Card>
  );
}

type T = ReturnType<typeof useI18n>['t'];

function withoutId(r: DayRule): DayRuleInput {
  const { id: _id, ...rest } = r;
  void _id;
  return rest;
}

function whenText(r: DayRule, t: T, intl: string) {
  const parts: string[] = [];
  if (r.weekdays.length > 0) {
    const days = WEEKDAY_DISPLAY_ORDER.filter((d) => r.weekdays.includes(d)).map((d) => weekdayName(d, intl, 'short'));
    parts.push(t('dnDayRuleEveryWeek', { days: days.join(', ') }));
  }
  if (r.dates.length > 0) {
    parts.push(r.dates.map((d) => dayMonth(d, intl)).join(', '));
  }
  if (r.valid_from || r.valid_to) {
    parts.push(`${r.valid_from ? dayMonth(r.valid_from, intl) : '…'} – ${r.valid_to ? dayMonth(r.valid_to, intl) : '…'}`);
  }
  return parts.join(' · ');
}

function effectText(r: DayRule, t: T) {
  const parts: string[] = [];
  if (r.menu_percent != null) parts.push(t('dnMenuPercent', { percent: signedAmount(r.menu_percent) }));
  if (r.items.length > 0) parts.push(t('dnMenuSpecialPrices'));
  if (r.deposit_mode && r.deposit_amount != null) {
    parts.push(
      t(r.deposit_mode === 'per_person' ? 'dnDepositPerPerson' : 'dnDepositPerTable', { amount: amountText(r.deposit_amount) }) +
        (r.deposit_unit_ids.length > 0 ? ` (${t('dnDepositSomeTables')})` : ''),
    );
  }
  return parts.join(' · ');
}

type Form = {
  name: string;
  note: string;
  is_active: boolean;
  weekdays: number[];
  dates: string[];
  valid_from: string;
  valid_to: string;
  percent: string;
  prices: Record<number, string>;
  deposit: 'none' | DepositMode;
  amount: string;
  someTables: boolean;
  units: number[];
};

function toForm(r: DayRule | null): Form {
  return {
    name: r?.name ?? '',
    note: r?.note ?? '',
    is_active: r?.is_active ?? true,
    weekdays: r?.weekdays ?? [],
    dates: r?.dates ?? [],
    valid_from: r?.valid_from ?? '',
    valid_to: r?.valid_to ?? '',
    percent: r?.menu_percent != null ? String(r.menu_percent) : '',
    prices: Object.fromEntries((r?.items ?? []).map((i) => [i.item_id, String(i.price)])),
    deposit: r?.deposit_mode ?? 'none',
    amount: r?.deposit_amount != null ? String(r.deposit_amount) : '',
    someTables: (r?.deposit_unit_ids.length ?? 0) > 0,
    units: r?.deposit_unit_ids ?? [],
  };
}

/** "12,5" → 12.5; boş və ya səhv — null. */
function num(value: string): number | null {
  const v = value.trim().replace(',', '.');
  if (v === '' || v === '-' || v === '+') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function DayRuleModal({
  rule,
  onClose,
  onSaved,
}: {
  rule: DayRule | 'new' | null;
  onClose: () => void;
  onSaved: (data: { rules: DayRule[] }) => void;
}) {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const errorText = useDiningError();
  const open = rule !== null;
  const existing = rule !== null && rule !== 'new' ? rule : null;
  const [form, setForm] = useState<Form>(() => toForm(null));
  const [newDate, setNewDate] = useState('');
  const today = apiDate(new Date());

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(toForm(existing));
    setNewDate('');
  }, [open, existing]);

  const menu = useQuery({ queryKey: dqk.menu(venueId), queryFn: () => menuApi.get(venueId), enabled: open && venueId > 0 });
  const setup = useQuery({ queryKey: dqk.floorSetup(venueId), queryFn: () => floorSetupApi.get(venueId), enabled: open && venueId > 0 });
  const tables = useMemo(() => (setup.data?.areas ?? []).flatMap((a) => a.units.map((u) => ({ ...u, area: a.name }))), [setup.data]);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const body = (): DayRuleInput => ({
    name: form.name.trim(),
    note: form.note.trim() || null,
    is_active: form.is_active,
    weekdays: form.weekdays,
    dates: form.dates,
    valid_from: form.valid_from || null,
    valid_to: form.valid_to || null,
    menu_percent: num(form.percent),
    items: Object.entries(form.prices)
      .map(([id, price]) => ({ item_id: Number(id), price: num(price) }))
      .filter((i): i is { item_id: number; price: number } => i.price != null && i.price >= 0),
    deposit_mode: form.deposit === 'none' ? null : form.deposit,
    deposit_amount: form.deposit === 'none' ? null : num(form.amount),
    deposit_unit_ids: form.deposit !== 'none' && form.someTables ? form.units : [],
  });

  const save = useMutation({
    mutationFn: () => (existing ? dayRuleApi.update(venueId, existing.id, body()) : dayRuleApi.create(venueId, body())),
    onSuccess: (data) => {
      onSaved(data);
      toast.success(t('changesSaved'));
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const b = body();
  const invalid =
    !b.name ||
    (b.weekdays.length === 0 && b.dates.length === 0) ||
    (b.deposit_mode != null && (b.deposit_amount == null || b.deposit_amount <= 0)) ||
    (b.deposit_mode != null && form.someTables && form.units.length === 0) ||
    (b.menu_percent == null && b.items.length === 0 && b.deposit_mode == null);

  const toggleDay = (d: number) =>
    set({ weekdays: form.weekdays.includes(d) ? form.weekdays.filter((x) => x !== d) : [...form.weekdays, d] });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={t(existing ? 'dnDayRuleEdit' : 'dnDayRuleAdd')}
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
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label={t('dnDayRuleName')} value={form.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
          <Input label={t('dnDayRuleNote')} value={form.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} />
        </div>
        <div className="flex items-center justify-between rounded-[10px] bg-tile px-3.5 py-2.5">
          <span className="text-[14px] text-strong">{t('dnDayRuleActive')}</span>
          <Switch checked={form.is_active} onChange={(v) => set({ is_active: v })} label={t('dnDayRuleActive')} />
        </div>

        <section className="space-y-3">
          <h3 className="text-[14px] font-semibold text-strong">{t('dnDayRuleWhen')}</h3>
          <div>
            <Label>{t('dnDayRuleWeekly')}</Label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_DISPLAY_ORDER.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleDay(d)}
                  className={cn(
                    'h-9 min-w-12 rounded-[10px] border px-3 text-[13px] font-medium transition',
                    form.weekdays.includes(d) ? 'border-primary bg-primary text-white' : 'border-border bg-card text-strong hover:bg-tile',
                  )}
                >
                  {weekdayName(d, intl, 'short')}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>{t('dnDayRuleDates')}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" min={today} value={newDate} onChange={(e) => setNewDate(e.target.value)} containerClassName="w-48" />
              <Button
                variant="outline"
                size="sm"
                icon={<Plus className="size-4" />}
                disabled={!newDate || form.dates.includes(newDate)}
                onClick={() => {
                  set({ dates: [...form.dates, newDate].sort() });
                  setNewDate('');
                }}
              >
                {t('dnDayRuleAddDate')}
              </Button>
            </div>
            {form.dates.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.dates.map((d) => (
                  <span key={d} className="inline-flex items-center gap-1 rounded-full bg-tile py-1 pr-1 pl-3 text-[12.5px] text-strong">
                    {dayMonth(d, intl)}
                    <button
                      type="button"
                      aria-label={t('delete')}
                      className="rounded-full p-0.5 text-subtle hover:bg-tile-strong"
                      onClick={() => set({ dates: form.dates.filter((x) => x !== d) })}
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="date" label={t('dnDayRuleFrom')} value={form.valid_from} onChange={(e) => set({ valid_from: e.target.value })} />
            <Input type="date" label={t('dnDayRuleTo')} value={form.valid_to} min={form.valid_from || undefined} onChange={(e) => set({ valid_to: e.target.value })} />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-[14px] font-semibold text-strong">{t('dnDayRuleMenu')}</h3>
          <Input
            label={t('dnDayRulePercent')}
            inputMode="decimal"
            value={form.percent}
            placeholder="+10"
            onChange={(e) => set({ percent: e.target.value })}
            containerClassName="sm:max-w-64"
          />
          <div>
            <Label>{t('dnDayRuleItemPrices')}</Label>
            <p className="mb-2 text-[12px] text-subtle">{t('dnDayRuleItemPricesHint')}</p>
            {menu.isPending ? (
              <Skeleton className="h-20" />
            ) : (menu.data?.sections ?? []).every((s) => s.items.length === 0) ? (
              <p className="text-[13px] text-subtle">{t('dnDayRuleNoMenu')}</p>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto rounded-[10px] border border-border p-3">
                {(menu.data?.sections ?? []).map((s) =>
                  s.items.length === 0 ? null : (
                    <div key={s.id}>
                      <p className="mb-1.5 text-[12px] font-semibold tracking-wide text-subtle uppercase">{s.name}</p>
                      <ul className="space-y-1.5">
                        {s.items.map((i) => (
                          <li key={i.id} className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate text-[13.5px] text-strong">
                              {i.name}
                              {i.price != null && <span className="ml-1.5 text-subtle">{amountText(i.price)} ₼</span>}
                            </span>
                            <input
                              inputMode="decimal"
                              aria-label={i.name}
                              value={form.prices[i.id] ?? ''}
                              placeholder={i.price != null ? amountText(i.price) : '—'}
                              onChange={(e) => set({ prices: { ...form.prices, [i.id]: e.target.value } })}
                              className="h-9 w-24 rounded-[10px] border border-border bg-card px-2.5 text-right text-[13.5px] text-strong tabular outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-[14px] font-semibold text-strong">{t('dnDayRuleDeposit')}</h3>
          <Segmented
            value={form.deposit}
            onChange={(v) => set({ deposit: v })}
            options={[
              { value: 'none', label: t('dnDayRuleNoDeposit') },
              { value: 'per_person', label: t('dnDayRulePerPerson') },
              { value: 'per_table', label: t('dnDayRulePerTable') },
            ]}
          />
          {form.deposit !== 'none' && (
            <>
              <Input
                label={t('dnDayRuleAmount')}
                inputMode="decimal"
                value={form.amount}
                onChange={(e) => set({ amount: e.target.value })}
                containerClassName="sm:max-w-48"
              />
              <div>
                <Label>{t('dnDayRuleTables')}</Label>
                <Segmented
                  size="sm"
                  value={form.someTables ? 'some' : 'all'}
                  onChange={(v) => set({ someTables: v === 'some' })}
                  options={[
                    { value: 'all', label: t('dnDayRuleAllTables') },
                    { value: 'some', label: t('dnDayRuleSomeTables') },
                  ]}
                />
                {form.someTables && (
                  <div className="mt-2 grid max-h-56 grid-cols-2 gap-1 overflow-y-auto rounded-[10px] border border-border p-2 sm:grid-cols-3">
                    {tables.map((u) => (
                      <Checkbox
                        key={u.id}
                        checked={form.units.includes(u.id)}
                        onChange={(c) => set({ units: c ? [...form.units, u.id] : form.units.filter((x) => x !== u.id) })}
                        label={u.label}
                        description={`${u.area} · ${u.min_capacity}–${u.max_capacity}`}
                      />
                    ))}
                  </div>
                )}
              </div>
              <p className="text-[12.5px] text-subtle">{t('dnDepositAtVenue')}</p>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}
