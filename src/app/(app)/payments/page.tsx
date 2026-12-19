'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Banknote, CreditCard, Percent, Receipt, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { PaymentStatusPill, useMethodLabel } from '@/components/payments/shared';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Avatar, Card, Chips, EmptyState, ErrorState, Skeleton } from '@/components/ui/display';
import { Select } from '@/components/ui/field';
import { paymentsApi } from '@/lib/api/endpoints';
import { apiMonth, dayMonthTime, money, monthYear } from '@/lib/format';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

type StatusFilter = 'all' | 'paid' | 'pending' | 'refunded';

export default function PaymentsPage() {
  const { t, intl } = useI18n();
  const router = useRouter();
  const venueId = useVenueId();
  const methodLabel = useMethodLabel();
  const [month, setMonth] = useState(() => apiMonth(new Date()));
  const [status, setStatus] = useState<StatusFilter>('all');

  const monthly = useQuery({ queryKey: qk.paymentMonthly(venueId, month), queryFn: () => paymentsApi.monthly(venueId, month) });
  const list = useInfiniteQuery({
    queryKey: qk.payments(venueId, `${month}:${status}`),
    queryFn: ({ pageParam }) =>
      paymentsApi.list(venueId, { month, status: status === 'all' ? undefined : status, per_page: 30, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const months = monthly.data?.months?.length ? monthly.data.months : [month];

  return (
    <Page
      width="wide"
      title={t('payments')}
      subtitle={t('paymentsSubtitle')}
      actions={
        <>
          <div className="w-48">
            <Select value={month} onChange={(e) => setMonth(e.target.value)} aria-label={t('paymentsChooseMonth')} className="h-10">
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthYear(`${m}-01`, intl)}
                </option>
              ))}
            </Select>
          </div>
          <ButtonLink href="/settings/commission" variant="outline" size="sm" icon={<Percent className="size-4" />}>
            {t('commissionTitle')}
          </ButtonLink>
        </>
      }
    >
      {monthly.isLoading ? (
        <Skeleton className="mb-6 h-[132px] rounded-2xl" />
      ) : monthly.isError ? (
        <Card className="mb-6">
          <ErrorState title={t('paymentsTotalsNotLoaded')} onRetry={() => monthly.refetch()} className="py-8" />
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Figure icon={<CreditCard className="size-4" />} tone="bg-info-soft text-on-info-soft" label={t('paymentsCardCount', { count: monthly.data!.card.count })} value={money(monthly.data!.card.gross, intl)} />
          <Figure
            icon={<Percent className="size-4" />}
            tone="bg-notice-soft text-orange"
            label={`${t('commissionTofun')} · ${monthly.data!.rate.percent}%`}
            value={money(-monthly.data!.card.commission, intl)}
            footer={monthly.data!.card.refunds ? `${t('refunds')}: ${money(-monthly.data!.card.refunds, intl)}` : undefined}
          />
          <Figure icon={<Wallet className="size-4" />} tone="bg-verified-soft text-on-success-soft" label={t('commissionYouGet')} value={money(monthly.data!.card.net, intl)} strong />
          <Figure
            icon={<Banknote className="size-4" />}
            tone="bg-tile-strong text-muted"
            label={`${t('methodCash')} · ${t('paymentsOwnTerminal')}`}
            value={money(monthly.data!.other.amount, intl)}
            footer={`${monthly.data!.other.count}`}
          />
        </div>
      )}

      <Chips<StatusFilter>
        className="mb-4"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'all', label: t('filterAll') },
          { value: 'paid', label: t('tabPaid') },
          { value: 'pending', label: t('tabPending') },
          { value: 'refunded', label: t('tabRefund') },
        ]}
      />

      {list.isLoading ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : list.isError ? (
        <ErrorState title={t('paymentsNotLoaded')} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={Receipt} title={status === 'all' ? t('paymentsMonthEmpty') : t('noMatchesFound')} />
      ) : (
        <Card className="overflow-hidden">
          <table className="hidden w-full text-left md:table">
            <thead className="border-b border-divider bg-tile/60 text-[12px] text-subtle">
              <tr>
                <th className="px-5 py-3 font-medium">{t('webCustomer')}</th>
                <th className="px-3 py-3 font-medium">{t('date')}</th>
                <th className="px-3 py-3 font-medium">{t('method')}</th>
                <th className="px-3 py-3 font-medium">{t('status')}</th>
                <th className="px-3 py-3 text-right font-medium">{t('amount')}</th>
                <th className="px-5 py-3 text-right font-medium">{t('commissionYouGet')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {items.map((p) => (
                <tr key={p.id} onClick={() => router.push(`/payments/${p.id}`)} className="cursor-pointer text-[13.5px] transition hover:bg-tile">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={p.customer_photo_url} name={p.customer_name} size={34} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-strong">{p.customer_name ?? '—'}</p>
                        <p className="truncate text-[12px] text-subtle">
                          {p.service_name}
                          {p.kind === 'cancellation_fee' && ` · ${t('paymentsChipLateCancel')}`}
                          {p.kind === 'no_show_fee' && ` · ${t('noShowFee')}`}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-muted tabular">{dayMonthTime(p.occurred_at, intl)}</td>
                  <td className="px-3 py-3 text-muted">{methodLabel(p)}</td>
                  <td className="px-3 py-3">
                    <PaymentStatusPill payment={p} />
                  </td>
                  <td className={cn('px-3 py-3 text-right font-semibold tabular', p.amount < 0 ? 'text-red' : 'text-strong')}>{money(p.amount, intl)}</td>
                  <td className="px-5 py-3 text-right text-muted tabular">{p.net != null ? money(p.net, intl) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-divider md:hidden">
            {items.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => router.push(`/payments/${p.id}`)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-tile">
                  <Avatar src={p.customer_photo_url} name={p.customer_name} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-strong">{p.customer_name ?? '—'}</span>
                    <span className="block truncate text-[12px] text-subtle">
                      {dayMonthTime(p.occurred_at, intl)} · {methodLabel(p)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className={cn('block text-[14px] font-semibold tabular', p.amount < 0 ? 'text-red' : 'text-strong')}>{money(p.amount, intl)}</span>
                    <PaymentStatusPill payment={p} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {list.hasNextPage && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
            {t('webLoadMore')}
          </Button>
        </div>
      )}
    </Page>
  );
}

function Figure({
  icon,
  tone,
  label,
  value,
  footer,
  strong,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: string;
  footer?: string;
  strong?: boolean;
}) {
  return (
    <Card className={cn('p-4 sm:p-5', strong && 'bg-inverse text-on-inverse')}>
      <span className={cn('flex size-8 items-center justify-center rounded-[10px]', strong ? 'bg-white/10 dark:bg-black/10' : tone)}>{icon}</span>
      <p className={cn('mt-3 truncate text-[12.5px]', strong ? 'opacity-70' : 'text-muted')}>{label}</p>
      <p className={cn('mt-1 text-[20px] font-bold tabular', !strong && 'text-strong')}>{value}</p>
      {footer && <p className={cn('mt-0.5 text-[12px]', strong ? 'opacity-60' : 'text-subtle')}>{footer}</p>}
    </Card>
  );
}
