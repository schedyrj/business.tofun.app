'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { SaveButton, SettingsCard } from '@/components/settings/settings-form';
import { Page } from '@/components/shell/page';
import { SpecialDaysCard } from '@/components/settings/special-days';
import { DaysEditor, daySpanValid, type DayRow } from '@/components/staff/week-editor';
import { venueApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

export default function BusinessHoursPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({ queryKey: qk.businessHours(venueId), queryFn: () => venueApi.businessHours(venueId) });
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [initial, setInitial] = useState('');

  useEffect(() => {
    if (!query.data) return;
    const next = [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
      const d = query.data.find((h) => h.weekday === weekday);
      return { weekday, on: d?.is_open ?? false, start: d?.open_minutes ?? 540, end: d?.close_minutes ?? 1080 };
    });
    /* eslint-disable react-hooks/set-state-in-effect */
    setRows(next);
    setInitial(JSON.stringify(next));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      venueApi.saveBusinessHours(
        venueId,
        rows!.map((r) => ({
          weekday: r.weekday,
          is_open: r.on,
          open_minutes: r.on ? r.start : null,
          // Açılışdan tezdirsə ertəsi gündür (11:00–02:00) — server belə oxuyur.
          close_minutes: r.on ? r.end : null,
        })),
      ),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      client.invalidateQueries({ queryKey: qk.businessHours(venueId) });
      client.invalidateQueries({ queryKey: qk.venues });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const invalid = rows?.some((r) => r.on && !daySpanValid(r, true));

  return (
    <Page back="/settings" title={t('businessHours')} subtitle={t('businessHoursSubtitle')} width="narrow">
      <SettingsCard
        loading={query.isLoading || (!rows && !query.isError)}
        error={query.isError}
        errorTitle={t('businessHoursNotLoaded')}
        onRetry={() => query.refetch()}
        footer={<SaveButton dirty={!!rows && !invalid && JSON.stringify(rows) !== initial} loading={save.isPending} onClick={() => save.mutate()} />}
      >
        {rows && (
          <>
            <DaysEditor rows={rows} onChange={setRows} overnight />
            <p className="mt-3 text-[12.5px] text-subtle">{t('bhOvernightHint')}</p>
          </>
        )}
      </SettingsCard>
      <div className="mt-6">
        <SpecialDaysCard />
      </div>
    </Page>
  );
}
