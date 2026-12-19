'use client';

import { useQuery } from '@tanstack/react-query';
import { BadgePercent, Banknote, CalendarClock } from 'lucide-react';

import { Page } from '@/components/shell/page';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { paymentsApi } from '@/lib/api/endpoints';
import { dayMonthYear, money } from '@/lib/format';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

export default function CommissionPage() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const query = useQuery({ queryKey: qk.commission(venueId), queryFn: () => paymentsApi.commission(venueId) });
  const c = query.data;

  return (
    <Page back="/settings" title={t('commissionTitle')} width="narrow">
      {query.isLoading ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : query.isError || !c ? (
        <ErrorState title={t('commissionNotLoaded')} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="bg-inverse p-6 text-on-inverse">
              <div className="flex items-center gap-2 text-[13px] opacity-75">
                <BadgePercent className="size-4" />
                {c.card.rule === 'venue' ? t('commissionSpecialRateTitle') : t('commissionOneRateTitle')}
              </div>
              <p className="mt-2 text-[44px] leading-none font-bold tabular">{c.card.percent}%</p>
              <p className="mt-3 text-[13px] opacity-75">{t('commissionCardBody')}</p>
            </div>
            <div className="space-y-3 p-5">
              <div className="rounded-[12px] bg-tile p-4">
                <p className="text-[13px] font-semibold text-strong">{t('commissionExampleTitle', { amount: money(c.example.amount, intl) })}</p>
                <div className="mt-2 flex justify-between text-[13px] text-muted">
                  <span>{t('commissionWithPercent', { percent: `${c.card.percent}%` })}</span>
                  <span className="tabular">−{money(c.example.commission, intl)}</span>
                </div>
                <div className="mt-1 flex justify-between text-[14px] font-semibold text-strong">
                  <span>{t('commissionYouGet')}</span>
                  <span className="tabular">{money(c.example.net, intl)}</span>
                </div>
              </div>
              <p className="flex items-center gap-2 text-[13px] text-muted">
                <Banknote className="size-4" />
                {t('commissionCashNone')}
              </p>
              {c.card.valid_from && (
                <p className="text-[12.5px] text-subtle">{t('commissionValidFrom', { date: dayMonthYear(c.card.valid_from, intl) })}</p>
              )}
            </div>
          </Card>
          {c.next && (
            <Card className="flex items-center gap-3 border-notice-soft bg-notice-soft p-4">
              <CalendarClock className="size-5 text-orange" />
              <p className="text-[13.5px] font-medium text-strong">
                {t('commissionNextRate', { date: c.next.valid_from ? dayMonthYear(c.next.valid_from, intl) : '—', percent: `${c.next.percent}%` })}
              </p>
            </Card>
          )}
          <p className="px-1 text-[12.5px] text-subtle">{t('commissionNoticeDays', { days: c.notice_days })}</p>
        </div>
      )}
    </Page>
  );
}
