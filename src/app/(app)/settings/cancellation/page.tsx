'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { NumberStepper, SaveButton, SettingRow, SettingsCard } from '@/components/settings/settings-form';
import { Page } from '@/components/shell/page';
import { Switch } from '@/components/ui/field';
import { ApiError } from '@/lib/api/client';
import { venueApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { CancellationPolicy } from '@/lib/types';

type Editable = Pick<
  CancellationPolicy,
  'cancellation_hours' | 'charge_cancellation_fee' | 'cancellation_fee_percent' | 'charge_no_show_fee' | 'no_show_fee_percent'
>;

function pick(p: CancellationPolicy): Editable {
  return {
    cancellation_hours: p.cancellation_hours,
    charge_cancellation_fee: p.charge_cancellation_fee,
    cancellation_fee_percent: Number(p.cancellation_fee_percent),
    charge_no_show_fee: p.charge_no_show_fee,
    no_show_fee_percent: Number(p.no_show_fee_percent),
  };
}

export default function CancellationPolicyPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({ queryKey: qk.cancellation(venueId), queryFn: () => venueApi.cancellation(venueId) });
  const [form, setForm] = useState<Editable | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setForm(pick(query.data));
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => venueApi.saveCancellation(venueId, form!),
    onSuccess: (data) => {
      toast.success(t('changesSaved'));
      if (data) client.setQueryData(qk.cancellation(venueId), data);
      else client.invalidateQueries({ queryKey: qk.cancellation(venueId) });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'FEATURE_DISABLED') return void toast.error(t('policyNoShowFeeOff'));
      toast.error(errorMessage(e));
    },
  });

  const set = (patch: Partial<Editable>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const limits = query.data?.limits;

  return (
    <Page back="/settings" title={t('policyTabCancellation')} width="narrow">
      <SettingsCard
        loading={query.isLoading || (!form && !query.isError)}
        error={query.isError}
        errorTitle={t('somethingWentWrong')}
        onRetry={() => query.refetch()}
        footer={
          <SaveButton
            dirty={!!form && !!query.data && JSON.stringify(form) !== JSON.stringify(pick(query.data))}
            loading={save.isPending}
            onClick={() => save.mutate()}
          />
        }
      >
        {form && limits && (
          <div className="divide-y divide-divider">
            <SettingRow
              title={t('cancellationWindow')}
              hint={t('cancellationWindowHint')}
              control={
                <NumberStepper
                  value={form.cancellation_hours}
                  onChange={(v) => set({ cancellation_hours: v })}
                  min={limits.min_cancellation_hours}
                  max={limits.max_cancellation_hours}
                  suffix="h"
                />
              }
            />
            <SettingRow
              title={t('webChargeCancelFee')}
              control={<Switch checked={form.charge_cancellation_fee} onChange={(v) => set({ charge_cancellation_fee: v })} />}
            />
            {form.charge_cancellation_fee && (
              <SettingRow
                className="pl-4"
                title={t('cancellationFee')}
                hint={t('webFeeOfPrice', { max: limits.max_cancellation_fee_percent })}
                control={
                  <NumberStepper
                    value={form.cancellation_fee_percent}
                    onChange={(v) => set({ cancellation_fee_percent: v })}
                    min={0}
                    max={limits.max_cancellation_fee_percent}
                    step={5}
                    suffix="%"
                  />
                }
              />
            )}
            <SettingRow
              title={t('webChargeNoShowFee')}
              control={<Switch checked={form.charge_no_show_fee} onChange={(v) => set({ charge_no_show_fee: v })} />}
            />
            {form.charge_no_show_fee && (
              <SettingRow
                className="pl-4"
                title={t('noShowFee')}
                hint={t('webFeeOfPrice', { max: limits.max_no_show_fee_percent })}
                control={
                  <NumberStepper
                    value={form.no_show_fee_percent}
                    onChange={(v) => set({ no_show_fee_percent: v })}
                    min={0}
                    max={limits.max_no_show_fee_percent}
                    step={5}
                    suffix="%"
                  />
                }
              />
            )}
            {!!query.data!.service_overrides.length && (
              <div className="pt-4">
                <p className="mb-2 text-[13px] font-semibold text-strong">{t('webServiceOverrides')}</p>
                <ul className="space-y-1.5">
                  {query.data!.service_overrides.map((o) => (
                    <li key={o.service_id} className="flex items-center justify-between rounded-[10px] bg-tile px-3.5 py-2.5 text-[13px]">
                      <span className="font-medium text-strong">{o.name}</span>
                      <span className="text-muted tabular">
                        {o.cancellation_fee_percent ?? t('webInheritsVenue')} / {o.no_show_fee_percent ?? t('webInheritsVenue')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </SettingsCard>
    </Page>
  );
}
