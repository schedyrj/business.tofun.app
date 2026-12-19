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
import type { BookingRules } from '@/lib/types';

export default function BookingRulesPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({ queryKey: qk.bookingRules(venueId), queryFn: () => venueApi.bookingRules(venueId) });
  const [form, setForm] = useState<BookingRules | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data) setForm(query.data);
  }, [query.data]);

  const save = useMutation({
    mutationFn: () => venueApi.saveBookingRules(venueId, form!),
    onSuccess: (data) => {
      toast.success(t('changesSaved'));
      client.setQueryData(qk.bookingRules(venueId), data ?? form);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const set = (patch: Partial<BookingRules>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <Page back="/settings" title={t('bookingRules')} subtitle={t('bookingRulesSubtitle')} width="narrow">
      <SettingsCard
        loading={query.isLoading || (!form && !query.isError)}
        error={query.isError}
        errorTitle={t('bookingRulesNotLoaded')}
        onRetry={() => query.refetch()}
        footer={<SaveButton dirty={!!form && JSON.stringify(form) !== JSON.stringify(query.data)} loading={save.isPending} onClick={() => save.mutate()} />}
      >
        {form && (
          <div className="divide-y divide-divider">
            <SettingRow
              title={t('approvalRequired')}
              hint={t('approvalRequiredHint')}
              control={<Switch checked={form.approval_required} onChange={(v) => set({ approval_required: v })} />}
            />
            <SettingRow
              title={t('bufferBetweenAppointments')}
              hint={t('bufferHint')}
              control={<NumberStepper value={form.buffer_minutes} onChange={(v) => set({ buffer_minutes: v })} min={0} max={240} step={5} suffix="min" />}
            />
            <SettingRow
              title={t('cancellationWindow')}
              hint={t('cancellationWindowHint')}
              control={<NumberStepper value={form.cancellation_hours} onChange={(v) => set({ cancellation_hours: v })} min={0} max={168} suffix="h" />}
            />
            <SettingRow
              title={t('maxFutureBooking')}
              hint={t('maxFutureBookingHint')}
              control={<NumberStepper value={form.max_future_days} onChange={(v) => set({ max_future_days: v })} min={1} max={365} suffix={t('daysCount', { count: '' }).trim()} />}
            />
          </div>
        )}
      </SettingsCard>
    </Page>
  );
}
