'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { NumberStepper, SaveButton, SettingRow, SettingsCard } from '@/components/settings/settings-form';
import { Page } from '@/components/shell/page';
import { Switch } from '@/components/ui/field';
import { venueApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { TaxSettings } from '@/lib/types';

export default function TaxPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({ queryKey: qk.tax(venueId), queryFn: () => venueApi.tax(venueId) });
  const [form, setForm] = useState<TaxSettings | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setForm(query.data);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => venueApi.saveTax(venueId, form!),
    onSuccess: (data) => {
      toast.success(t('changesSaved'));
      client.setQueryData(qk.tax(venueId), data ?? form);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const set = (patch: Partial<TaxSettings>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <Page back="/settings" title={t('taxSettings')} subtitle={t('taxSettingsSubtitle')} width="narrow">
      <SettingsCard
        loading={query.isLoading || (!form && !query.isError)}
        error={query.isError}
        errorTitle={t('taxSettingsNotLoaded')}
        onRetry={() => query.refetch()}
        footer={<SaveButton dirty={!!form && JSON.stringify(form) !== JSON.stringify(query.data)} loading={save.isPending} onClick={() => save.mutate()} />}
      >
        {form && (
          <div className="divide-y divide-divider">
            <SettingRow
              title={t('vatPercent')}
              hint={t('vatPercentHint')}
              control={<NumberStepper value={form.vat_percent} onChange={(v) => set({ vat_percent: v })} min={0} max={100} step={0.5} suffix="%" />}
            />
            <SettingRow
              title={t('serviceTaxPercent')}
              hint={t('serviceTaxHint')}
              control={
                <NumberStepper value={form.service_tax_percent} onChange={(v) => set({ service_tax_percent: v })} min={0} max={100} step={0.5} suffix="%" />
              }
            />
            <SettingRow
              title={t('pricesIncludeTax')}
              hint={t('pricesIncludeTaxSubtitle')}
              control={<Switch checked={form.prices_include_tax} onChange={(v) => set({ prices_include_tax: v })} />}
            />
          </div>
        )}
      </SettingsCard>
    </Page>
  );
}
