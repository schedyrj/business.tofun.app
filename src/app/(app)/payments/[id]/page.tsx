'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarDays, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

import { PaymentStatusPill, useMethodLabel } from '@/components/payments/shared';
import { Page } from '@/components/shell/page';
import { Avatar, Card, EmptyState, ErrorState, InfoRow, Skeleton } from '@/components/ui/display';
import { isApiError } from '@/lib/api/client';
import { paymentsApi } from '@/lib/api/endpoints';
import { dayMonthTime, dayMonthYear, formatPhone, money } from '@/lib/format';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export default function PaymentDetailPage() {
  const { t, intl } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const venueId = useVenueId();
  const methodLabel = useMethodLabel();
  const query = useQuery({ queryKey: qk.payment(venueId, id), queryFn: () => paymentsApi.detail(venueId, id) });

  if (query.isLoading) {
    return (
      <Page back="/payments" title={t('transaction')} width="narrow">
        <Skeleton className="h-96 rounded-2xl" />
      </Page>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Page back="/payments" title={t('transaction')} width="narrow">
        {isApiError(query.error, 'PAYMENT_NOT_FOUND') ? (
          <EmptyState icon={AlertCircle} title={t('paymentsNotFound')} />
        ) : (
          <ErrorState title={t('paymentsNotLoaded')} onRetry={() => query.refetch()} />
        )}
      </Page>
    );
  }

  const p = query.data;
  return (
    <Page back="/payments" title={p.transaction_code ?? t('transaction')} subtitle={dayMonthTime(p.occurred_at, intl)} width="narrow">
      <div className="space-y-4">
        <Card className="p-6 text-center">
          <p className={cn('text-[36px] font-bold tracking-tight tabular', p.amount < 0 ? 'text-red' : 'text-strong')}>{money(p.amount, intl)}</p>
          <div className="mt-2 flex justify-center">
            <PaymentStatusPill payment={p} />
          </div>
          {p.commission && (
            <div className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3 text-left">
              <div className="rounded-[12px] bg-tile p-3">
                <p className="text-[12px] text-subtle">{t('commissionWithPercent', { percent: `${p.commission.percent}%` })}</p>
                <p className="mt-1 font-semibold text-strong tabular">{money(-p.commission.amount, intl)}</p>
              </div>
              <div className="rounded-[12px] bg-verified-soft p-3">
                <p className="text-[12px] text-on-success-soft">{t('commissionYouGet')}</p>
                <p className="mt-1 font-semibold text-on-success-soft tabular">{money(p.net, intl)}</p>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-3">
            <Avatar src={p.customer_photo_url} name={p.customer_name} size={40} />
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold text-strong">{p.customer_name ?? '—'}</p>
              {p.customer_phone && <p className="text-[12.5px] text-subtle">{formatPhone(p.customer_phone)}</p>}
            </div>
          </div>
          <div className="divide-y divide-divider">
            <InfoRow label={t('service')} value={p.service_name ?? '—'} />
            {p.staff_name && <InfoRow label={t('staffMember')} value={p.staff_name} />}
            <InfoRow label={t('method')} value={`${methodLabel(p)}${p.card?.masked_pan ? ` · ${p.card.masked_pan}` : ''}`} />
            {p.service_amount != null && <InfoRow label={t('servicePrice')} value={money(p.service_amount, intl)} />}
            {!!p.tax_amount && <InfoRow label={`${t('taxSettings')} (${p.tax_percent ?? 0}%)`} value={money(p.tax_amount, intl)} />}
            {p.payout && (
              <InfoRow
                label={t('payout')}
                value={
                  p.payout.paid_out_at
                    ? t('paymentsPaidOutOn', { date: dayMonthYear(p.payout.paid_out_at, intl) })
                    : p.payout.date
                      ? `${t('payoutPending')} · ${dayMonthYear(p.payout.date, intl)}`
                      : t('payoutPending')
                }
              />
            )}
            {p.note && <InfoRow label={t('notes')} value={p.note} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {p.appointment_id && (
              <Link
                href={`/appointments/${p.appointment_id}`}
                className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-tile px-3 text-[13px] font-semibold text-strong hover:bg-tile-strong"
              >
                <CalendarDays className="size-4" />
                {t('appointment')}
              </Link>
            )}
            {p.receipt?.url?.startsWith('https://') && (
              <a
                href={p.receipt.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-tile px-3 text-[13px] font-semibold text-strong hover:bg-tile-strong"
              >
                <ExternalLink className="size-4" />
                {t('paymentsReceiptNumber', { number: p.receipt.number })}
              </a>
            )}
          </div>
        </Card>

        {!!p.parts?.length && (
          <Card className="p-5">
            <p className="mb-2 text-[14px] font-semibold text-strong">{t('webCharges')}</p>
            <ul className="divide-y divide-divider">
              {p.parts.map((part, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="text-muted">
                    {part.source === 'cash' ? t('methodCash') : part.source === 'terminal' ? t('paymentsOwnTerminal') : t('methodCard')}
                    <span className="block text-[12px] text-subtle">{dayMonthTime(part.occurred_at, intl)}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-strong tabular">{money(part.amount, intl)}</span>
                    {part.commission > 0 && <span className="block text-[12px] text-subtle tabular">−{money(part.commission, intl)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {!!p.refunds?.length && (
          <Card className="p-5">
            <p className="mb-2 text-[14px] font-semibold text-strong">{t('refunds')}</p>
            <ul className="divide-y divide-divider">
              {p.refunds.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="text-muted">
                    {dayMonthTime(r.occurred_at, intl)}
                    {r.note && <span className="block text-[12px] text-subtle">{r.note}</span>}
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-red tabular">{money(-Math.abs(r.amount), intl)}</span>
                    {r.commission_returned > 0 && (
                      <span className="block text-[12px] text-subtle">
                        {t('commissionReturned')} {money(r.commission_returned, intl)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </Page>
  );
}
