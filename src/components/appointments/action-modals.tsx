'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Check, Copy, CreditCard, ExternalLink, Loader2 } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/display';
import { Input, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { bookingApi } from '@/lib/api/endpoints';
import { addDays, apiDate, dayMonth, money, shortWeekdayDayMonth } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Appointment, Charge, Checkout } from '@/lib/types';
import { cn } from '@/lib/utils';

function useRefreshAppointment(id: number) {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: qk.appointment(id) });
    client.invalidateQueries({ queryKey: ['appointments'] });
    client.invalidateQueries({ queryKey: ['overview'] });
    client.invalidateQueries({ queryKey: ['stats'] });
    client.invalidateQueries({ queryKey: qk.checkout(id) });
  };
}

// ── Ödənişi götür (Check out) ───────────────────────────────

const CHECKOUT_ERRORS: Record<string, Parameters<ReturnType<typeof useI18n>['t']>[0]> = {
  CHECKOUT_NOT_OPEN: 'checkoutErrNotOpen',
  CHARGE_IN_PROGRESS: 'checkoutErrLinkOpen',
  ONLINE_PAYMENT_PENDING: 'checkoutErrOnlinePending',
  CASH_PAYMENTS_DISABLED: 'checkoutErrCashOff',
  APPOINTMENT_HAS_NO_CUSTOMER: 'checkoutErrNoClient',
  CHECKOUT_CHANGED: 'checkoutAmountChanged',
};

export function CheckoutModal({ appointment, open, onClose }: { appointment: Appointment; open: boolean; onClose: () => void }) {
  const { t, intl } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshAppointment(appointment.id);
  const client = useQueryClient();
  const [method, setMethod] = useState<'cash' | 'card'>('cash');

  const checkout = useQuery({
    queryKey: qk.checkout(appointment.id),
    queryFn: () => bookingApi.checkout(appointment.id),
    enabled: open,
    // Link açıqdırsa vəziyyəti hər 3 saniyədən bir soruşuruq.
    refetchInterval: (q) => {
      const status = q.state.data?.charge?.status;
      return status === 'preparing' || status === 'waiting' ? 3000 : false;
    },
  });

  const data = checkout.data;
  const charge = data?.charge;

  useEffect(() => {
    if (charge?.status === 'paid') refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charge?.status]);

  const submit = useMutation({
    mutationFn: (c: Checkout) => bookingApi.doCheckout(appointment.id, method, c.due),
    onSuccess: (next) => {
      client.setQueryData(qk.checkout(appointment.id), next);
      refresh();
      if (!next.charge || next.state === 'done') {
        toast.success(t('bannerCompleted'));
        onClose();
      }
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        const key = CHECKOUT_ERRORS[error.code];
        const fresh = error.details?.checkout as Checkout | undefined;
        if (fresh) client.setQueryData(qk.checkout(appointment.id), fresh);
        if (key) return void toast.error(t(key));
      }
      toast.error(errorMessage(error, t('outcomeSaveFailed')));
    },
  });

  const cancelLink = useMutation({
    mutationFn: () => bookingApi.cancelCheckout(appointment.id),
    onSuccess: (next) => client.setQueryData(qk.checkout(appointment.id), next),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const linkOpen = charge && (charge.status === 'preparing' || charge.status === 'waiting');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('checkoutTitle')}
      description={data?.client ? `${data.client.name} · ${data.client.returning ? t('checkoutReturningClient') : t('checkoutNewClient')}` : undefined}
      footer={
        data && !linkOpen && charge?.status !== 'paid' ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button loading={submit.isPending} onClick={() => submit.mutate(data)} disabled={method === 'cash' && !data.cash.allowed}>
              {data.due > 0 ? t('checkoutCharge', { amount: money(data.due, intl) }) : t('checkoutComplete')}
            </Button>
          </>
        ) : undefined
      }
    >
      {checkout.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-28" />
        </div>
      ) : checkout.isError || !data ? (
        <div className="py-6 text-center">
          <p className="text-[14px] text-strong">{t('checkoutNotLoaded')}</p>
          <Button className="mt-4" variant="outline" size="sm" onClick={() => checkout.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-[12px] bg-tile p-4">
            <ul className="space-y-2">
              {data.lines.map((line) => (
                <li key={line.id} className="flex items-start justify-between gap-3 text-[13.5px]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-strong">{line.name}</span>
                    {line.staff_name && <span className="block text-[12px] text-subtle">{line.staff_name}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-medium text-strong tabular">{money(line.price, intl)}</span>
                    {line.paid_by !== 'due' && (
                      <span className="block text-[11.5px] text-trend-up">
                        {line.paid_by === 'online' ? t('checkoutPaidOnline') : t('checkoutFromBlock')}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[14px]">
              <span className="text-muted">{t('totalDue')}</span>
              <span className="text-[18px] font-bold text-strong tabular">{money(data.due, intl)}</span>
            </div>
          </div>

          {linkOpen || charge?.status === 'paid' ? (
            <PaymentLink checkout={data} onCancel={() => cancelLink.mutate()} cancelling={cancelLink.isPending} />
          ) : data.due > 0 ? (
            <div>
              <p className="mb-2 text-[13px] font-medium text-strong">{t('webPaymentMethod')}</p>
              <div className="grid grid-cols-2 gap-2">
                <MethodTile
                  active={method === 'cash'}
                  disabled={!data.cash.allowed}
                  onClick={() => setMethod('cash')}
                  icon={<Banknote className="size-5" />}
                  title={t('webCash')}
                />
                <MethodTile
                  active={method === 'card'}
                  onClick={() => setMethod('card')}
                  icon={<CreditCard className="size-5" />}
                  title={t('webCard')}
                />
              </div>
              {method === 'card' && (
                <div className="mt-3 rounded-[10px] bg-info-soft px-3.5 py-3 text-[12.5px] text-on-info-soft">
                  {data.card.mode === 'link' ? (
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span>{t('webCommission')} ({data.card.percent}%)</span>
                        <span className="tabular">−{money(data.card.commission, intl)}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span>{t('webYouGet')}</span>
                        <span className="tabular">{money(data.card.net, intl)}</span>
                      </div>
                    </div>
                  ) : (
                    t('webCheckoutRecordHint')
                  )}
                </div>
              )}
              {charge && ['failed', 'expired', 'cancelled', 'unavailable'].includes(charge.status) && (
                <p className="mt-3 rounded-[10px] bg-red-soft px-3.5 py-2.5 text-[12.5px] text-red">
                  {charge.status === 'failed'
                    ? t('checkoutLinkFailed')
                    : charge.status === 'expired'
                      ? t('checkoutLinkExpired')
                      : charge.status === 'cancelled'
                        ? t('checkoutLinkCancelled')
                        : t('checkoutLinkUnavailable')}
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-[10px] bg-verified-soft px-3.5 py-3 text-[13px] text-on-success-soft">{t('checkoutNothingDue')}</p>
          )}
        </div>
      )}
    </Modal>
  );
}

function MethodTile({
  active,
  onClick,
  icon,
  title,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative flex h-20 flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 text-[13.5px] font-semibold transition disabled:opacity-40',
        active ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-card text-strong hover:border-subtle',
      )}
    >
      {icon}
      {title}
      {active && (
        <span className="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full bg-primary text-white">
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

function PaymentLink({ checkout, onCancel, cancelling }: { checkout: Checkout; onCancel: () => void; cancelling: boolean }) {
  const { t, intl } = useI18n();
  const charge = checkout.charge!;
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (!charge.url) return;
    let alive = true;
    QRCode.toDataURL(charge.url, { margin: 1, width: 360 }).then((src) => alive && setQr(src));
    return () => {
      alive = false;
    };
  }, [charge.url]);

  if (charge.status === 'paid') {
    return (
      <div className="rounded-[12px] bg-verified-soft p-5 text-center text-on-success-soft">
        <Check className="mx-auto size-8" />
        <p className="mt-2 text-[15px] font-semibold">{t('checkoutPaid', { amount: money(charge.amount, intl) })}</p>
      </div>
    );
  }

  if (charge.status === 'preparing' || !charge.url) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-[12px] bg-tile p-8 text-[13.5px] text-muted">
        <Loader2 className="size-4 animate-spin" />
        {t('checkoutPreparingLink')}
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-border p-4 text-center">
      <p className="text-[13.5px] font-medium text-strong">{t('checkoutScanToPay', { amount: money(charge.amount, intl) })}</p>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qr} alt="QR" className="mx-auto my-4 size-48 rounded-lg bg-white p-2" />
      ) : (
        <Skeleton className="mx-auto my-4 size-48" />
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          size="sm"
          variant="outline"
          icon={<Copy className="size-4" />}
          onClick={() => {
            navigator.clipboard.writeText(charge.url!);
            toast.success(t('webCopied'));
          }}
        >
          {t('webCopyLink')}
        </Button>
        <a
          href={charge.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-border px-3 text-[13px] font-semibold text-strong hover:bg-tile"
        >
          <ExternalLink className="size-4" />
          {t('webPaymentLink')}
        </a>
        <Button size="sm" variant="danger-soft" loading={cancelling} onClick={onCancel}>
          {t('checkoutCancelLink')}
        </Button>
      </div>
    </div>
  );
}

// ── Ləğv et ─────────────────────────────────────────────────

export function CancelModal({
  appointment,
  open,
  onClose,
  allowCustomer = true,
}: {
  appointment: Appointment;
  open: boolean;
  onClose: () => void;
  allowCustomer?: boolean;
}) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshAppointment(appointment.id);
  const [by, setBy] = useState<'business' | 'customer'>('business');
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      bookingApi.setStatus(appointment.id, {
        status: 'cancelled',
        cancelled_by: by,
        reason: reason.trim() || undefined,
      }),
    onSuccess: () => {
      refresh();
      toast.success(by === 'customer' ? t('bannerCancelledByClient') : t('bannerCancelledByProvider'));
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, t('outcomeSaveFailed'))),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t('cancelAppointmentTitle')}
      description={t('cancelAppointmentBody', { name: appointment.customer_name })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('back')}
          </Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {t('cancelAppointment')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {allowCustomer && (
          <div>
            <p className="mb-2 text-[13px] font-medium text-strong">{t('whoCancelled')}</p>
            <div className="space-y-2">
              {(['business', 'customer'] as const).map((value) => (
                <label
                  key={value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-[12px] border-2 p-3 transition',
                    by === value ? 'border-primary bg-primary-soft/50' : 'border-border hover:border-subtle',
                  )}
                >
                  <input
                    type="radio"
                    name="cancelled_by"
                    checked={by === value}
                    onChange={() => setBy(value)}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span>
                    <span className="block text-[14px] font-medium text-strong">
                      {value === 'business' ? t('webByVenue') : t('webByClient')}
                    </span>
                    <span className="block text-[12px] text-subtle">
                      {value === 'business' ? t('cancelledByYouHint') : t('cancelledByClientHint')}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}
        <Textarea
          label={t('reason')}
          optionalLabel={t('optional')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('webCancelledReasonPlaceholder')}
          rows={3}
          maxLength={500}
        />
      </div>
    </Modal>
  );
}

// ── Başqa vaxt təklif et ────────────────────────────────────

const RESCHEDULE_ERRORS: Record<string, Parameters<ReturnType<typeof useI18n>['t']>[0]> = {
  SLOT_TAKEN: 'rescheduleErrTaken',
  SLOT_NOT_AVAILABLE: 'rescheduleErrTaken',
  RESCHEDULE_TOO_SOON: 'rescheduleErrTooSoon',
  RESCHEDULE_NOT_POSSIBLE: 'rescheduleErrNotPossible',
  RESCHEDULE_NOT_ALLOWED: 'rescheduleErrNotAllowed',
  RESCHEDULE_ALREADY_OFFERED: 'rescheduleErrAlreadyOffered',
  RESCHEDULE_NOT_OFFERED: 'rescheduleErrNotOffered',
};

export function useRescheduleErrorMessage() {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  return (error: unknown) => {
    if (error instanceof ApiError && RESCHEDULE_ERRORS[error.code]) return t(RESCHEDULE_ERRORS[error.code]);
    return errorMessage(error);
  };
}

export function SuggestTimeModal({ appointment, open, onClose }: { appointment: Appointment; open: boolean; onClose: () => void }) {
  const { t, intl } = useI18n();
  const refresh = useRefreshAppointment(appointment.id);
  const rescheduleError = useRescheduleErrorMessage();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(new Date(), i)), []);
  const [day, setDay] = useState(() => apiDate(new Date(appointment.start_at) > new Date() ? new Date(appointment.start_at) : new Date()));
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const times = useQuery({
    queryKey: ['reschedule-times', appointment.id, day],
    queryFn: () => bookingApi.rescheduleTimes(appointment.id, day),
    enabled: open,
  });

  const mutation = useMutation({
    mutationFn: () => bookingApi.reschedule(appointment.id, `${day}T${picked}:00`, note.trim() || undefined),
    onSuccess: () => {
      refresh();
      toast.success(t('suggestTimeSent', { name: appointment.customer_name }));
      onClose();
    },
    onError: (error) => {
      toast.error(rescheduleError(error));
      times.refetch();
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={t('suggestAnotherTime')}
      description={t('suggestTimeIntro', { name: appointment.customer_name })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button disabled={!picked} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {t('suggestTimeSend')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-[13px] font-medium text-strong">{t('suggestTimeDay')}</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
            {days.map((d) => {
              const value = apiDate(d);
              const active = value === day;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setDay(value);
                    setPicked(null);
                  }}
                  className={cn(
                    'flex w-[68px] shrink-0 flex-col items-center rounded-[12px] border py-2 transition',
                    active ? 'border-inverse bg-inverse text-on-inverse' : 'border-border bg-card text-strong hover:border-subtle',
                  )}
                >
                  <span className="text-[11px] capitalize opacity-70">{shortWeekdayDayMonth(d, intl).split(',')[0]}</span>
                  <span className="text-[16px] font-semibold tabular">{d.getDate()}</span>
                  <span className="text-[11px] opacity-70">{dayMonth(d, intl).replace(/^\d+\s*/, '').slice(0, 3)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-medium text-strong">{t('suggestTimeTime')}</p>
          {times.isLoading ? (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : times.isError ? (
            <p className="text-[13px] text-red">{rescheduleError(times.error)}</p>
          ) : times.data!.times.length === 0 ? (
            <p className="rounded-[10px] bg-tile px-4 py-3 text-[13px] text-muted">{t('suggestTimeNoTimes')}</p>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {times.data!.times.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPicked(value)}
                  className={cn(
                    'h-10 rounded-[10px] border text-[13.5px] font-medium transition tabular',
                    picked === value ? 'border-primary bg-primary text-white' : 'border-border bg-card text-strong hover:border-primary',
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          )}
        </div>
        <Textarea
          label={t('suggestTimeNoteLabel')}
          placeholder={t('suggestTimeNoteHint')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={300}
        />
        <p className="rounded-[10px] bg-notice-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-strong">
          {t('suggestTimeExpiryNote')}
        </p>
      </div>
    </Modal>
  );
}

// ── Qaytarma ────────────────────────────────────────────────

export function RefundModal({
  appointmentId,
  charge,
  refundable,
  onClose,
}: {
  appointmentId: number;
  charge: Charge | null;
  refundable: number;
  onClose: () => void;
}) {
  const { t, intl } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshAppointment(appointmentId);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const value = Number(amount.replace(',', '.'));
  const valid = value > 0 && value <= refundable + 0.001;

  const mutation = useMutation({
    mutationFn: () => bookingApi.refund(appointmentId, charge!.id, Math.round(value * 100) / 100, note.trim() || undefined),
    onSuccess: () => {
      refresh();
      toast.success(t('webRefundDone'));
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Modal
      open={!!charge}
      onClose={onClose}
      size="sm"
      title={t('webRefundTitle')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="danger" disabled={!valid} loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {t('webRefund')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label={t('amount')}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
          hint={t('webRefundMax', { amount: money(refundable, intl) })}
          leading={<span className="text-[14px]">₼</span>}
          trailing={
            <button type="button" className="text-[12px] font-semibold text-primary" onClick={() => setAmount(refundable.toFixed(2))}>
              MAX
            </button>
          }
        />
        <Textarea label={t('notes')} optionalLabel={t('optional')} value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </div>
    </Modal>
  );
}
