'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessagesSquare,
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Hourglass,
  MessageSquareText,
  Phone,
  Repeat2,
  Undo2,
  UserX,
  XCircle,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import {
  CancelModal,
  CheckoutModal,
  RefundModal,
  SuggestTimeModal,
  useRescheduleErrorMessage,
} from '@/components/appointments/action-modals';
import { StatusPill, durationOf, useDuration, useStatusChange } from '@/components/appointments/shared';
import { DisputeCard } from '@/components/appointments/dispute-card';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Avatar, Card, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui/display';
import { useConfirm } from '@/components/ui/modal';
import { isApiError } from '@/lib/api/client';
import { bookingApi, messengerApi } from '@/lib/api/endpoints';
import { dayMonthTime, formatPhone, money, relativeTime, timeRange, toDate, weekdayDayMonth } from '@/lib/format';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Appointment, Charge } from '@/lib/types';
import { cn } from '@/lib/utils';

type View =
  | 'awaitingApproval'
  | 'requestExpired'
  | 'upcoming'
  | 'needsOutcome'
  | 'completed'
  | 'noShow'
  | 'cancelledByYou'
  | 'cancelledByClient';

/** Bir ekran, səkkiz vəziyyət — mobil `AppointmentOutcomeView`. */
function viewOf(a: Appointment): View {
  const end = toDate(a.end_at) ?? toDate(a.start_at)!;
  const past = end < new Date();
  switch (a.status) {
    case 'pending':
      return past ? 'requestExpired' : 'awaitingApproval';
    case 'confirmed':
      return past ? 'needsOutcome' : 'upcoming';
    case 'completed':
      return 'completed';
    case 'no_show':
      return 'noShow';
    default:
      return a.cancelled_by === 'customer' ? 'cancelledByClient' : 'cancelledByYou';
  }
}

export default function AppointmentDetailPage() {
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const query = useQuery({ queryKey: qk.appointment(id), queryFn: () => bookingApi.get(id) });

  if (query.isLoading) {
    return (
      <Page title={t('appointmentDetail')} back="/appointments" width="default">
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[280px] rounded-2xl" />
        </div>
      </Page>
    );
  }

  if (query.isError || !query.data) {
    const notFound = isApiError(query.error, 'APPOINTMENT_NOT_FOUND') || isApiError(query.error, 'NOT_FOUND');
    return (
      <Page title={t('appointmentDetail')} back="/appointments">
        {notFound ? (
          <EmptyState icon={AlertCircle} title={t('appointmentNotFound')} />
        ) : (
          <ErrorState title={t('appointmentsNotLoaded')} onRetry={() => query.refetch()} />
        )}
      </Page>
    );
  }

  return <Detail appointment={query.data} />;
}

function Detail({ appointment: a }: { appointment: Appointment }) {
  const { t, intl } = useI18n();
  const duration = useDuration();
  const view = viewOf(a);
  const start = toDate(a.start_at)!;
  const offer = a.reschedule && a.reschedule.status === 'pending' ? a.reschedule : null;

  return (
    <Page
      back="/appointments"
      title={a.customer_name}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
          <StatusPill status={a.status} />
          {offer && <Pill tone="info">{t('rescheduleAwaitingClient')}</Pill>}
          <span className="text-muted">#{a.id}</span>
        </span>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="space-y-4">
          <Banner appointment={a} view={view} />
          {offer && <RescheduleCard appointment={a} />}

          <Card className="p-5">
            <SectionHead icon={<CalendarDays className="size-4" />} title={t('webAppointmentInfo')} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Fact label={t('date')} value={<span className="first-letter:uppercase">{weekdayDayMonth(start, intl)}</span>} />
              <Fact label={t('time')} value={<span className="tabular">{timeRange(a.start_at, a.end_at)}</span>} />
              <Fact label={t('duration')} value={duration(durationOf(a))} />
            </div>
          </Card>

          <Card className="p-5">
            <SectionHead icon={<CalendarClock className="size-4" />} title={t('webServices')} />
            <ul className="divide-y divide-divider">
              {a.services.map((s, i) => (
                <li key={`${s.service_id}-${i}`} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-strong">{s.name}</p>
                    <p className="text-[12.5px] text-subtle">
                      {duration(s.duration_minutes)}
                      {(s.staff_name ?? a.staff_name) && ` · ${s.staff_name ?? a.staff_name}`}
                    </p>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold text-strong tabular">{money(s.price, intl)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between border-t border-divider pt-3">
              <span className="text-[13.5px] text-muted">{t('total')}</span>
              <span className="text-[18px] font-bold text-strong tabular">{money(a.total_price, intl)}</span>
            </div>
          </Card>

          {a.note && (
            <Card className="p-5">
              <SectionHead icon={<MessageSquareText className="size-4" />} title={t('clientNote')} />
              <p className="text-[14px] leading-relaxed whitespace-pre-line text-strong">{a.note}</p>
            </Card>
          )}

          <DisputeCard appointmentId={a.id} policy={a.policy} />
          <Charges appointment={a} />
        </div>

        <div className="space-y-4 lg:sticky lg:top-6">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar src={a.customer_photo_url} name={a.customer_name} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold text-strong">{a.customer_name}</p>
                {a.visit_count != null && a.visit_count > 0 && (
                  <p className="text-[12.5px] text-subtle">{t('visitNumber', { count: a.visit_count })}</p>
                )}
              </div>
            </div>
            {a.customer_phone && (
              <a
                href={`tel:${a.customer_phone}`}
                className="mt-4 flex h-11 items-center justify-center gap-2 rounded-[10px] bg-tile text-[14px] font-semibold text-strong transition hover:bg-tile-strong"
              >
                <Phone className="size-4" />
                {formatPhone(a.customer_phone)}
              </a>
            )}
            <OpenChatButton appointment={a} />
          </Card>

          <Actions appointment={a} view={view} />
        </div>
      </div>
    </Page>
  );
}

function SectionHead({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2 text-[14px] font-semibold text-strong">
      <span className="flex size-7 items-center justify-center rounded-lg bg-tile text-muted">{icon}</span>
      {title}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-[12px] bg-tile p-3.5">
      <p className="text-[12px] text-subtle">{label}</p>
      <p className="mt-1 text-[14px] font-semibold text-strong">{value}</p>
    </div>
  );
}

function Banner({ appointment: a, view }: { appointment: Appointment; view: View }) {
  const { t, intl } = useI18n();
  const config: Partial<Record<View, { tone: string; icon: ReactNode; text: string }>> = {
    awaitingApproval: { tone: 'bg-notice-soft text-orange', icon: <Hourglass className="size-4" />, text: t('outcomeAwaitingApproval') },
    requestExpired: { tone: 'bg-notice-soft text-orange', icon: <AlertCircle className="size-4" />, text: t('bannerRequestExpired') },
    needsOutcome: { tone: 'bg-notice-soft text-orange', icon: <Clock className="size-4" />, text: t('outcomeNeeded') },
    completed: { tone: 'bg-verified-soft text-on-success-soft', icon: <CheckCircle2 className="size-4" />, text: t('bannerCompleted') },
    noShow: { tone: 'bg-neutral-soft text-muted', icon: <UserX className="size-4" />, text: t('bannerNoShow') },
    cancelledByYou: { tone: 'bg-red-soft text-red', icon: <XCircle className="size-4" />, text: t('bannerCancelledByProvider') },
    cancelledByClient: { tone: 'bg-red-soft text-red', icon: <XCircle className="size-4" />, text: t('bannerCancelledByClient') },
  };
  const c = config[view];
  if (!c) return null;

  const reason =
    a.cancellation_reason === 'reschedule_declined'
      ? t('rescheduleReasonDeclined')
      : a.cancellation_reason === 'reschedule_expired'
        ? t('rescheduleReasonExpired')
        : a.cancellation_reason;

  return (
    <div className={cn('flex items-start gap-3 rounded-2xl px-4 py-3.5', c.tone)}>
      <span className="mt-0.5 shrink-0">{c.icon}</span>
      <div className="min-w-0 text-[13.5px] leading-relaxed">
        <p className="font-medium">{c.text}</p>
        {a.cancelled_at && (view === 'cancelledByYou' || view === 'cancelledByClient') && (
          <p className="mt-0.5 opacity-80">{dayMonthTime(a.cancelled_at, intl)}</p>
        )}
        {reason && (view === 'cancelledByYou' || view === 'cancelledByClient') && (
          <p className="mt-1 opacity-90">
            {t('reason')}: {reason}
          </p>
        )}
      </div>
    </div>
  );
}

function RescheduleCard({ appointment: a }: { appointment: Appointment }) {
  const { t, intl } = useI18n();
  const offer = a.reschedule!;
  return (
    <Card className="border-info-soft bg-info-soft/40 p-5">
      <div className="flex items-center gap-2 text-[14px] font-semibold text-on-info-soft">
        <Repeat2 className="size-4" />
        {t('rescheduleOfferTitle')}
      </div>
      <p className="mt-2 text-[18px] font-bold text-strong first-letter:uppercase">
        {weekdayDayMonth(offer.start_at, intl)} · <span className="tabular">{timeRange(offer.start_at, offer.end_at)}</span>
      </p>
      {offer.original_start_at && (
        <p className="mt-1 text-[13px] text-muted">{t('rescheduleOfferWas', { when: dayMonthTime(offer.original_start_at, intl) })}</p>
      )}
      {offer.note && <p className="mt-3 rounded-[10px] bg-card px-3.5 py-2.5 text-[13px] text-strong">“{offer.note}”</p>}
      {offer.expires_at && (
        <p className="mt-3 text-[12.5px] text-muted">
          {t('rescheduleOfferExpires', { name: a.customer_name, when: dayMonthTime(offer.expires_at, intl) })}
        </p>
      )}
    </Card>
  );
}

function Actions({ appointment: a, view }: { appointment: Appointment; view: View }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const { can } = useAccess();
  const change = useStatusChange();
  const client = useQueryClient();
  const rescheduleError = useRescheduleErrorMessage();
  const manages = can('calendar.manage');
  const [modal, setModal] = useState<'checkout' | 'cancel' | 'suggest' | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const offer = a.reschedule && a.reschedule.status === 'pending' ? a.reschedule : null;
  const started = (toDate(a.start_at) ?? new Date()) <= new Date();

  const reject = async () => {
    const ok = await confirm({
      title: t('rejectRequestTitle'),
      message: t('rejectRequestBody', { name: a.customer_name }),
      note: t('rejectRequestNote'),
      confirmLabel: t('rejectRequest'),
    });
    if (ok) change.mutate({ id: a.id, status: 'cancelled', cancelled_by: 'business' });
  };

  const noShow = async () => {
    const ok = await confirm({
      title: t('webMarkNoShowTitle', { name: a.customer_name }),
      message: t('webMarkNoShowBody'),
      confirmLabel: t('policyMarkNoShow'),
    });
    if (ok) change.mutate({ id: a.id, status: 'no_show' });
  };

  const withdraw = async () => {
    const ok = await confirm({
      title: t('rescheduleWithdrawTitle'),
      message: t('rescheduleWithdrawBody', { name: a.customer_name }),
      confirmLabel: t('rescheduleWithdraw'),
    });
    if (!ok) return;
    setWithdrawing(true);
    try {
      await bookingApi.withdrawReschedule(a.id);
      toast.success(t('rescheduleWithdrawn'));
      await client.invalidateQueries({ queryKey: qk.appointment(a.id) });
      client.invalidateQueries({ queryKey: ['appointments'] });
    } catch (error) {
      toast.error(rescheduleError(error));
    } finally {
      setWithdrawing(false);
    }
  };

  const policyActions = (a.policy as { actions?: { mark_no_show?: { allowed?: boolean } } } | null)?.actions;
  const noShowBlocked = policyActions?.mark_no_show?.allowed === false;
  const busy = change.isPending;

  let content: ReactNode = null;

  if (offer) {
    content = (
      <>
        <Button block variant="outline" loading={withdrawing} icon={<Undo2 className="size-4" />} onClick={withdraw}>
          {t('rescheduleWithdraw')}
        </Button>
        <Button block variant="danger-soft" disabled={busy} onClick={a.status === 'pending' ? reject : () => setModal('cancel')}>
          {a.status === 'pending' ? t('rejectRequest') : t('cancelAppointment')}
        </Button>
      </>
    );
  } else if (view === 'awaitingApproval' || view === 'requestExpired') {
    content = (
      <>
        <Button
          block
          size="lg"
          variant="inverse"
          loading={busy && change.variables?.status === 'confirmed'}
          disabled={busy}
          onClick={() => change.mutate({ id: a.id, status: 'confirmed' })}
        >
          {t('confirm')}
        </Button>
        <Button block variant="danger-soft" disabled={busy} onClick={reject}>
          {t('rejectRequest')}
        </Button>
        {view === 'awaitingApproval' && (
          <Button block variant="ghost" icon={<Repeat2 className="size-4" />} onClick={() => setModal('suggest')}>
            {t('suggestAnotherTime')}
          </Button>
        )}
      </>
    );
  } else if (view === 'upcoming') {
    content = (
      <>
        {manages && started && (
          <Button block size="lg" variant="inverse" onClick={() => setModal('checkout')}>
            {t('markAsCompleted')}
          </Button>
        )}
        <Button block variant="danger-soft" onClick={() => setModal('cancel')}>
          {t('cancelAppointment')}
        </Button>
        {!started && (
          <Button block variant="ghost" icon={<Repeat2 className="size-4" />} onClick={() => setModal('suggest')}>
            {t('suggestAnotherTime')}
          </Button>
        )}
      </>
    );
  } else if (view === 'needsOutcome' && manages) {
    content = (
      <>
        <Button block size="lg" variant="inverse" onClick={() => setModal('checkout')}>
          {t('markAsCompleted')}
        </Button>
        <Button block variant="outline" disabled={busy || noShowBlocked} loading={busy && change.variables?.status === 'no_show'} onClick={noShow}>
          {t('policyMarkNoShow')}
        </Button>
        {noShowBlocked && <p className="text-center text-[12px] text-subtle">{t('policyNoShowTooEarlyNoTime')}</p>}
        <Button block variant="danger-soft" disabled={busy} onClick={() => setModal('cancel')}>
          {t('cancelAppointment')}
        </Button>
      </>
    );
  } else if (view === 'completed' && manages) {
    content = (
      <Button block variant="outline" onClick={() => setModal('checkout')}>
        {t('checkoutCollectPayment')}
      </Button>
    );
  }

  if (!content) return null;

  return (
    <Card className="space-y-2 p-4">
      {content}
      <CheckoutModal appointment={a} open={modal === 'checkout'} onClose={() => setModal(null)} />
      <CancelModal appointment={a} open={modal === 'cancel'} onClose={() => setModal(null)} allowCustomer={manages} />
      {modal === 'suggest' && <SuggestTimeModal appointment={a} open onClose={() => setModal(null)} />}
    </Card>
  );
}

function Charges({ appointment: a }: { appointment: Appointment }) {
  const { t, intl } = useI18n();
  const { can } = useAccess();
  const [refunding, setRefunding] = useState<Charge | null>(null);
  const charges = a.charges ?? [];
  if (!can('payments.manage') && !can('calendar.manage')) return null;

  const label = (kind: Charge['kind']) =>
    kind === 'service'
      ? t('webChargeService')
      : kind === 'cancellation_fee'
        ? t('webChargeCancellationFee')
        : kind === 'no_show_fee'
          ? t('webChargeNoShowFee')
          : t('webChargeRefund');

  const refundedFor = (id: number) =>
    charges.filter((c) => c.parent_charge_id === id).reduce((sum, c) => sum + Math.abs(c.amount), 0);

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2 text-[14px] font-semibold text-strong">{t('webCharges')}</div>
      {charges.length === 0 ? (
        <p className="text-[13px] text-subtle">{t('webNoCharges')}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {charges.map((c) => {
            const refundable = c.kind !== 'refund' && c.status === 'paid' ? c.amount - refundedFor(c.id) : 0;
            return (
              <li key={c.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-strong">{label(c.kind)}</p>
                  <p className="text-[12px] text-subtle">
                    {relativeTime(c.occurred_at, intl, t)}
                    {c.method && ` · ${c.method === 'cash' ? t('webCash') : t('webCard')}`}
                    {c.note && ` · ${c.note}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn('text-[14px] font-semibold tabular', c.amount < 0 ? 'text-red' : 'text-strong')}>
                    {money(c.amount, intl)}
                  </p>
                  <Pill tone={c.status === 'paid' ? 'success' : c.status === 'pending' ? 'warning' : 'neutral'} className="mt-1">
                    {c.status === 'paid' ? t('statusPaid') : c.status === 'pending' ? t('statusPending') : t('statusFailed')}
                  </Pill>
                </div>
                {can('payments.manage') && refundable > 0.004 && (
                  <Button size="sm" variant="ghost" onClick={() => setRefunding(c)}>
                    {t('webRefund')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <RefundModal
        appointmentId={a.id}
        charge={refunding}
        refundable={refunding ? refunding.amount - refundedFor(refunding.id) : 0}
        onClose={() => setRefunding(null)}
      />
    </Card>
  );
}

/** Randevudan söhbətə — mobil "Mesaj" düyməsi. */
function OpenChatButton({ appointment: a }: { appointment: Appointment }) {
  const { t } = useI18n();
  const router = useRouter();
  const venueId = useVenueId();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      block
      className="mt-2.5"
      loading={busy}
      icon={<MessagesSquare className="size-4" />}
      onClick={async () => {
        setBusy(true);
        try {
          const id = await messengerApi.open(venueId, a.id);
          if (id > 0) router.push(`/messages/${id}`);
        } catch (error) {
          toast.error(
            isApiError(error, 'CUSTOMER_NOT_ON_APP')
              ? t('chatCustomerNotOnApp')
              : isApiError(error) && error.message
                ? error.message
                : t('chatCouldNotOpen'),
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      {t('chatOpen')}
    </Button>
  );
}
