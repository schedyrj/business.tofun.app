'use client';

import { Pill } from '@/components/ui/display';
import { useI18n } from '@/lib/i18n/provider';
import type { Payment } from '@/lib/types';

export function PaymentStatusPill({ payment }: { payment: Payment }) {
  const { t } = useI18n();
  if (payment.amount < 0 || payment.status === 'refunded') return <Pill tone="danger">{t('paymentsRefunded')}</Pill>;
  if (payment.status === 'pending') return <Pill tone="warning">{t('paymentsAwaitingPayment')}</Pill>;
  if (payment.status === 'paid') return <Pill tone="success">{t('statusPaid')}</Pill>;
  return <Pill tone="neutral">{t('statusFailed')}</Pill>;
}

export function useMethodLabel() {
  const { t } = useI18n();
  return (p: Pick<Payment, 'channel' | 'method'>) =>
    p.channel === 'terminal'
      ? `${t('methodCard')} · ${t('paymentsOwnTerminal')}`
      : p.channel === 'card' || p.method === 'card'
        ? t('methodCard')
        : p.channel === 'cash' || p.method === 'cash'
          ? t('methodCash')
          : t('methodNotRecorded');
}
