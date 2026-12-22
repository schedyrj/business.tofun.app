'use client';

import { Armchair, Banknote, Clock, Phone, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { Reservation } from '@/lib/api/dining';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { OCCASION_LABEL, SOURCE_LABEL, StatePill, amountText, hhmm, minutesLeft, useDepositPaid, useReservationMove } from './shared';

/**
 * Dəftərin bir sətri: saat, qonaq, nəfər, masa, vəziyyət və o vəziyyətdə
 * mümkün olan hərəkətlər. Telefon yalnız rezerv canlı olanda gəlir.
 */
export function ReservationRow({
  reservation: r,
  onChangeTable,
  compact = false,
}: {
  reservation: Reservation;
  onChangeTable?: (r: Reservation) => void;
  compact?: boolean;
}) {
  const t = useT();
  const { run, pending } = useReservationMove();
  const deposit = useDepositPaid();
  const busy = pending?.id === r.id || (deposit.isPending && deposit.variables?.id === r.id);
  const alive = ['request', 'confirmed', 'seated'].includes(r.state);
  const left = r.state === 'request' ? minutesLeft(r.request_expires_at) : null;

  return (
    <div className={cn('flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5', busy && 'opacity-60')}>
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div className="w-12 shrink-0 pt-0.5 text-[15px] font-semibold text-strong tabular">{hhmm(r.starts_at)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[14.5px] font-medium text-strong">{r.customer_name || t('notSpecified')}</span>
            <StatePill state={r.state} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" />
              {t('dnGuestsCount', { count: r.covers })}
            </span>
            {r.units.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <Armchair className="size-3.5" />
                {r.units.map((u) => u.label).join(' + ')}
                {r.area?.name ? ` · ${r.area.name}` : ''}
              </span>
            )}
            {r.guest_phone && (
              <a href={`tel:${r.guest_phone}`} className="inline-flex items-center gap-1 hover:text-strong">
                <Phone className="size-3.5" />
                {r.guest_phone}
              </a>
            )}
            <span>{t(SOURCE_LABEL[r.source])}</span>
            {r.occasion && OCCASION_LABEL[r.occasion] && <span>{t(OCCASION_LABEL[r.occasion])}</span>}
            <span className="text-faint">{r.code}</span>
            {r.deposit && (
              <span className={cn('inline-flex items-center gap-1 font-medium', r.deposit.paid ? 'text-trend-up' : 'text-orange')}>
                <Banknote className="size-3.5" />
                {t('dnDepositDue', { amount: amountText(r.deposit.amount) })} · {t(r.deposit.paid ? 'dnDepositPaid' : 'dnDepositNotPaid')}
              </span>
            )}
          </div>
          {!compact && r.note && <p className="mt-1.5 text-[12.5px] text-subtle">{r.note}</p>}
          {left != null && (
            <p className={cn('mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium', left > 0 ? 'text-orange' : 'text-red')}>
              <Clock className="size-3.5" />
              {left > 0 ? t('dnAnswerWithin', { minutes: left }) : t('dnAnswerLate')}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {r.state === 'request' && (
          <>
            <Button size="sm" variant="success" onClick={() => run('accept', r.id)} disabled={busy}>
              {t('dnAccept')}
            </Button>
            <Button size="sm" variant="danger-soft" onClick={() => run('decline', r.id)} disabled={busy}>
              {t('dnDecline')}
            </Button>
          </>
        )}
        {r.state === 'confirmed' && (
          <>
            <Button size="sm" onClick={() => run('seat', r.id)} disabled={busy}>
              {t('dnSeat')}
            </Button>
            {!compact && (
              <Button size="sm" variant="outline" onClick={() => run('noShow', r.id)} disabled={busy}>
                {t('dnMarkNoShow')}
              </Button>
            )}
          </>
        )}
        {r.state === 'seated' && (
          <Button size="sm" variant="inverse" onClick={() => run('complete', r.id)} disabled={busy}>
            {t('dnComplete')}
          </Button>
        )}
        {r.deposit && alive && !r.deposit.paid && (
          <Button size="sm" variant="outline" onClick={() => deposit.mutate({ id: r.id, paid: true })} disabled={busy}>
            {t('dnDepositMarkPaid')}
          </Button>
        )}
        {!compact && r.deposit?.paid && alive && (
          <Button size="sm" variant="ghost" onClick={() => deposit.mutate({ id: r.id, paid: false })} disabled={busy}>
            {t('dnDepositUnmark')}
          </Button>
        )}
        {!compact && onChangeTable && ['request', 'confirmed', 'seated'].includes(r.state) && (
          <Button size="sm" variant="ghost" onClick={() => onChangeTable(r)} disabled={busy}>
            {t('dnChangeTable')}
          </Button>
        )}
        {!compact && ['request', 'confirmed'].includes(r.state) && (
          <Button size="sm" variant="ghost" className="text-red" onClick={() => run('cancel', r.id)} disabled={busy}>
            {t('cancel')}
          </Button>
        )}
      </div>
    </div>
  );
}
