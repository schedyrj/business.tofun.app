'use client';

import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  Gift,
  X,
  Activity,
  CalendarClock,
  CalendarDays,
  Clock,
  Crown,
  Receipt,
  Scissors,
  Star,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { STATUS_LABEL, serviceTitle, useStatusChange } from '@/components/appointments/shared';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import {
  Avatar,
  Card,
  DeltaBadge,
  EmptyState,
  ErrorState,
  Pill,
  SectionTitle,
  Segmented,
  Skeleton,
} from '@/components/ui/display';
import { useConfirm } from '@/components/ui/modal';
import { bookingApi, referralApi, venueApi } from '@/lib/api/endpoints';
import { useVertical } from '@/lib/hooks/dining';
import { apiDate, dayMonth, money, percent, relativeTime, timeRange } from '@/lib/format';
import { qk, useAccess, useActiveVenue, useInviteEarn, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Appointment, StatsPeriod, VenueOverview, VenueStats } from '@/lib/types';
import { cn } from '@/lib/utils';

type PeriodChoice = 'default' | StatsPeriod;
type OverviewQuery = UseQueryResult<VenueOverview>;

export default function DashboardPage() {
  const router = useRouter();
  const { isRestaurant } = useVertical();

  // Restoranın ana səhifəsi restoran panelidir.
  useEffect(() => {
    if (isRestaurant) router.replace('/dining');
  }, [isRestaurant, router]);

  if (isRestaurant) return null;
  return <BeautyDashboard />;
}

function BeautyDashboard() {
  const { t } = useI18n();
  const { venue } = useActiveVenue();
  const { seesVenueStats } = useAccess();

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('webGreetingMorning') : hour < 18 ? t('webGreetingDay') : t('webGreetingEvening');

  return (
    <Page
      width="wide"
      title={venue?.name ?? t('appName')}
      subtitle={greeting}
      actions={
        <ButtonLink href="/appointments" variant="outline" icon={<CalendarDays className="size-4" />}>
          {t('webOpenCalendar')}
        </ButtonLink>
      }
    >
      <InviteBanner />
      {seesVenueStats ? <OwnerDashboard /> : <StaffDashboard />}
    </Page>
  );
}

// ── Dəvət et və qazan zolağı (A-B0b) ───────────────────────

/** Göstərib-göstərməməyə server qərar verir; ✕ onu serverdə bağlayır. */
function InviteBanner() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const { banner } = useInviteEarn();
  const state = useQuery({
    queryKey: ['referral-banner', venueId],
    queryFn: () => referralApi.banner(venueId),
    enabled: banner && venueId > 0,
    staleTime: 10 * 60_000,
    retry: false,
  });
  const rules = useQuery({ queryKey: ['referral-rules'], queryFn: referralApi.rules, enabled: !!state.data?.show, staleTime: 30 * 60_000 });
  const dismiss = useMutation({
    mutationFn: () => referralApi.dismissBanner(venueId),
    onMutate: () => client.setQueryData(['referral-banner', venueId], { show: false }),
  });
  if (!banner || !state.data?.show) return null;
  const bonus = rules.data?.business.bonus;

  return (
    <div className="mb-5 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-primary to-[#2a3fb0] p-4 text-white shadow-card sm:p-5">
      <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 sm:flex">
        <Gift className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{t('inviteBannerTitle')}</p>
        <p className="mt-0.5 text-[13px] text-white/80">
          {bonus ? t('inviteBannerBody', { amount: money(bonus, intl, 0) }) : t('inviteBannerBodyGeneric')}
        </p>
      </div>
      <Link
        href="/referral/business"
        className="inline-flex h-10 shrink-0 items-center rounded-[10px] bg-white px-4 text-[13.5px] font-semibold text-primary transition hover:bg-white/90"
      >
        {t('inviteAction')}
      </Link>
      <button
        type="button"
        onClick={() => dismiss.mutate()}
        aria-label={t('inviteBannerHide')}
        title={t('inviteBannerHide')}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

// ── Sahibkar paneli ─────────────────────────────────────────

function OwnerDashboard() {
  const { t } = useI18n();
  const { venue } = useActiveVenue();
  const venueId = venue!.id;
  const [period, setPeriod] = useState<PeriodChoice>('default');
  const today = apiDate(new Date());

  const stats = useQuery({
    queryKey: qk.stats(venueId, period),
    queryFn: () => venueApi.stats(venueId, period === 'default' ? {} : { period }),
  });
  const overview = useQuery({
    queryKey: qk.overview(venueId, today),
    queryFn: () => venueApi.overview(venueId, today),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'default', label: t('statsPeriodDefault') },
          { value: 'week', label: t('thisWeek') },
          { value: 'month', label: t('thisMonth') },
          { value: 'quarter', label: t('webThisQuarter') },
          { value: 'year', label: t('webThisYear') },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {stats.isLoading ? (
            <Skeleton className="h-[236px] rounded-2xl" />
          ) : stats.isError ? (
            <Card>
              <ErrorState title={t('revenueNotLoaded')} onRetry={() => stats.refetch()} />
            </Card>
          ) : (
            <RevenueHero stats={stats.data!} />
          )}
        </div>
        <TodayCard overview={overview} />
      </div>

      {stats.data && <KpiGrid stats={stats.data} />}

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PendingRequests />
        </div>
        <div className="space-y-4">
          <StaffToday overview={overview} />
          <RecentActivity overview={overview} />
        </div>
      </div>
    </div>
  );
}

function RevenueHero({ stats }: { stats: VenueStats }) {
  const { t, intl } = useI18n();
  return (
    <div className="relative h-full overflow-hidden rounded-2xl bg-inverse p-6 text-on-inverse sm:p-7">
      <svg
        className="pointer-events-none absolute -right-16 -bottom-24 size-[340px] opacity-[0.08]"
        viewBox="0 0 200 200"
        aria-hidden
      >
        <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="100" cy="100" r="44" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] opacity-80">{t('revenue')}</span>
          {stats.revenue_change_percent != null && (
            <span className="rounded-full bg-white/10 px-2.5 py-1 dark:bg-black/10">
              <DeltaBadge value={stats.revenue_change_percent} className="!text-current" />
            </span>
          )}
        </div>
        <div className="mt-3 text-[34px] leading-none font-bold tracking-tight tabular sm:text-[40px]">
          {money(stats.revenue, intl)}
        </div>
        <p className="mt-3 text-[13px] opacity-70">
          {t('webPreviousPeriod', { amount: money(stats.previous_revenue, intl) })}
        </p>

        <div className="mt-7 grid grid-cols-3 gap-3 border-t border-current/10 pt-5">
          <HeroFigure label={t('webServiceRevenue')} value={money(stats.service_revenue, intl)} />
          <HeroFigure label={t('webFeeRevenue')} value={money(stats.fee_revenue, intl)} />
          <HeroFigure label={t('refunds')} value={money(stats.refunds, intl)} />
        </div>
      </div>
    </div>
  );
}

function HeroFigure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] opacity-60">{label}</p>
      <p className="mt-1 truncate text-[16px] font-semibold tabular">{value}</p>
    </div>
  );
}

function TodayCard({ overview }: { overview: OverviewQuery }) {
  const { t } = useI18n();
  if (overview.isLoading) return <Skeleton className="h-[236px] rounded-2xl" />;
  if (overview.isError || !overview.data) {
    return (
      <Card>
        <ErrorState title={t('appointmentsNotLoaded')} onRetry={() => overview.refetch()} />
      </Card>
    );
  }
  const o = overview.data;
  const rows: { label: string; value: number; tone: string }[] = [
    { label: t('statusConfirmed'), value: o.confirmed_count, tone: 'bg-teal' },
    { label: t('statusPending'), value: o.pending_count, tone: 'bg-orange' },
    { label: t('statusCompleted'), value: o.done_count, tone: 'bg-purple' },
    { label: t('statusCancelled'), value: o.cancelled_count, tone: 'bg-red' },
  ];
  const total = Math.max(1, rows.reduce((s, r) => s + r.value, 0));

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-strong">{t('todaysAppointments')}</h2>
        <Link href="/appointments" className="text-[13px] font-medium text-subtle hover:text-strong">
          {t('seeAll')}
        </Link>
      </div>
      <div className="mt-4 flex items-end gap-3">
        <span className="text-[40px] leading-none font-bold text-strong tabular">{o.appointments_count}</span>
        <span className="pb-1 text-[13px] text-muted">{t('remainingToday', { count: o.remaining_count })}</span>
      </div>
      <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-tile">
        {rows.map((r) =>
          r.value > 0 ? <span key={r.label} className={r.tone} style={{ width: `${(r.value / total) * 100}%` }} /> : null,
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2 text-[13px]">
            <span className={cn('size-2 rounded-full', r.tone)} />
            <span className="flex-1 truncate text-muted">{r.label}</span>
            <span className="font-semibold text-strong tabular">{r.value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between text-[12.5px] text-muted">
          <span>{t('webCompletedShare')}</span>
          <span className="font-semibold text-strong tabular">{percent(o.completed_percent)}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tile">
          <div className="h-full rounded-full bg-trend-up transition-all" style={{ width: `${Math.min(100, o.completed_percent)}%` }} />
        </div>
      </div>
    </Card>
  );
}

function KpiGrid({ stats }: { stats: VenueStats }) {
  const { t, intl } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <Kpi
        icon={<Scissors className="size-4" />}
        tone="bg-info-soft text-on-info-soft"
        label={t('topService')}
        value={stats.top_service_name ?? '—'}
        footer={t('bookingsCount', { count: stats.top_service_bookings })}
        delta={stats.top_service_change_percent}
        href="/services"
      />
      <Kpi
        icon={<Crown className="size-4" />}
        tone="bg-notice-soft text-orange"
        label={t('topStaff')}
        value={stats.top_staff_name ?? '—'}
        footer={money(stats.top_staff_revenue, intl)}
        delta={stats.top_staff_change_percent}
        href="/staff"
      />
      <Kpi
        icon={<Receipt className="size-4" />}
        tone="bg-verified-soft text-on-success-soft"
        label={t('avgBooking')}
        value={money(stats.average_booking, intl)}
        delta={stats.average_booking_change_percent}
        href="/payments"
      />
      <Kpi
        icon={<XCircle className="size-4" />}
        tone="bg-red-soft text-red"
        label={t('cancellations')}
        value={percent(stats.cancellation_rate, 1)}
        footer={t('webNoShowRate', { value: percent(stats.no_show_rate, 1) })}
        delta={stats.cancellation_change_percent == null ? null : -stats.cancellation_change_percent}
        href="/appointments"
      />
    </div>
  );
}

function Kpi({
  icon,
  tone,
  label,
  value,
  footer,
  delta,
  href,
}: {
  icon: ReactNode;
  tone: string;
  label: string;
  value: string;
  footer?: string;
  delta?: number | null;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-divider bg-card p-4 shadow-button transition hover:-translate-y-0.5 hover:shadow-pop sm:p-5"
    >
      <div className="flex items-center justify-between">
        <span className={cn('flex size-8 items-center justify-center rounded-[10px]', tone)}>{icon}</span>
        <DeltaBadge value={delta} />
      </div>
      <p className="mt-4 text-[12.5px] text-muted">{label}</p>
      <p className="mt-1 truncate text-[18px] font-semibold text-strong tabular">{value}</p>
      {footer && <p className="mt-1 truncate text-[12px] text-subtle">{footer}</p>}
    </Link>
  );
}

// ── Gözləyən sorğular ───────────────────────────────────────

function useUpcoming() {
  const { venue } = useActiveVenue();
  const venueId = venue!.id;
  const from = apiDate(new Date());
  return useQuery({
    queryKey: qk.appointments(venueId, `upcoming:${from}`),
    queryFn: async () => {
      const list = await bookingApi.list(venueId, { date_from: from });
      return [...list].sort((a, b) => a.start_at.localeCompare(b.start_at));
    },
    refetchInterval: 60_000,
  });
}

function PendingRequests({ limit = 6 }: { limit?: number }) {
  const { t } = useI18n();
  const upcoming = useUpcoming();
  const requests = useMemo(() => upcoming.data?.filter((a) => a.status === 'pending') ?? [], [upcoming.data]);

  return (
    <Card className="p-5">
      <SectionTitle
        action={
          requests.length > limit && (
            <Link href="/appointments?status=pending" className="text-[13px] font-medium text-subtle hover:text-strong">
              {t('seeAll')}
            </Link>
          )
        }
      >
        {requests.length ? t('pendingRequestsTitle', { count: requests.length }) : t('noPendingRequests')}
      </SectionTitle>
      {upcoming.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[92px]" />
          ))}
        </div>
      ) : upcoming.isError ? (
        <ErrorState title={t('appointmentsNotLoaded')} onRetry={() => upcoming.refetch()} />
      ) : requests.length === 0 ? (
        <EmptyState icon={CalendarClock} title={t('noPendingRequests')} className="py-8" />
      ) : (
        <>
          <p className="-mt-2 mb-3 text-[13px] text-muted">{t('pendingRequestsSubtitle')}</p>
          <div className="grid gap-2 md:grid-cols-2">
            {requests.slice(0, limit).map((a) => (
              <RequestCard key={a.id} appointment={a} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function RequestCard({ appointment: a }: { appointment: Appointment }) {
  const { t, intl } = useI18n();
  const confirm = useConfirm();
  const change = useStatusChange();
  const busy = change.isPending;

  const reject = async () => {
    const ok = await confirm({
      title: t('rejectRequestTitle'),
      message: t('rejectRequestBody', { name: a.customer_name }),
      note: t('rejectRequestNote'),
      confirmLabel: t('rejectRequest'),
    });
    if (ok) change.mutate({ id: a.id, status: 'cancelled', cancelled_by: 'business' });
  };

  return (
    <div className="rounded-[12px] bg-tile p-3.5">
      <Link href={`/appointments/${a.id}`} className="flex items-center gap-2.5">
        <Avatar src={a.customer_photo_url} name={a.customer_name} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] text-muted">{a.customer_name}</p>
          <p className="truncate text-[14px] font-semibold text-strong">{serviceTitle(a)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[12px] font-medium text-strong">{dayMonth(a.start_at, intl)}</p>
          <p className="text-[12px] text-muted tabular">{timeRange(a.start_at, a.end_at)}</p>
        </div>
      </Link>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="inverse"
          loading={busy && change.variables?.status === 'confirmed'}
          disabled={busy}
          onClick={() => change.mutate({ id: a.id, status: 'confirmed' })}
        >
          {t('confirm')}
        </Button>
        <Button size="sm" variant="danger-soft" disabled={busy} onClick={reject}>
          {t('rejectRequest')}
        </Button>
      </div>
    </div>
  );
}

// ── Bu gün işləyənlər və son fəaliyyət ──────────────────────

function StaffToday({ overview }: { overview: OverviewQuery }) {
  const { t } = useI18n();
  const staff = overview.data?.staff_today ?? [];
  return (
    <Card className="p-5">
      <SectionTitle>{t('staffWorkingToday')}</SectionTitle>
      {overview.isLoading ? (
        <Skeleton className="h-24" />
      ) : staff.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-subtle">{t('webNoStaffToday')}</p>
      ) : (
        <ul className="space-y-3">
          {staff.slice(0, 6).map((s) => (
            <li key={s.id} className="flex items-center gap-3">
              <Avatar src={s.photo_url} name={s.name} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-strong">{s.name}</p>
                {s.service && <p className="truncate text-[12px] text-subtle">{s.service}</p>}
              </div>
              <Pill tone={s.status === 'working_today' ? 'success' : s.status === 'on_leave' ? 'warning' : 'neutral'}>
                {s.status === 'working_today'
                  ? t('statusWorkingToday')
                  : s.status === 'on_leave'
                    ? t('statusOnLeave')
                    : t('statusOffToday')}
              </Pill>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentActivity({ overview }: { overview: OverviewQuery }) {
  const { t, intl } = useI18n();
  const items = overview.data?.recent_activity ?? [];
  return (
    <Card className="p-5">
      <SectionTitle>{t('recentActivity')}</SectionTitle>
      {overview.isLoading ? (
        <Skeleton className="h-32" />
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-subtle">{t('webNoActivity')}</p>
      ) : (
        <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-divider">
          {items.slice(0, 6).map((item) => (
            <li key={`${item.kind}-${item.id}`} className="relative flex gap-3">
              <span className="relative z-10 flex size-[31px] shrink-0 items-center justify-center rounded-full bg-tile text-subtle ring-4 ring-card">
                {item.kind === 'review' ? <Star className="size-3.5" /> : item.kind === 'booking' ? <CalendarDays className="size-3.5" /> : <Activity className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="truncate text-[13.5px] font-medium text-strong">{item.title}</p>
                {item.subtitle && <p className="truncate text-[12px] text-muted">{item.subtitle}</p>}
                <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-subtle">
                  <Clock className="size-3" />
                  {relativeTime(item.occurred_at, intl, t)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// ── İşçi paneli ─────────────────────────────────────────────

function StaffDashboard() {
  const { t, intl } = useI18n();
  const { venue } = useActiveVenue();
  const venueId = venue!.id;
  const upcoming = useUpcoming();
  const myStats = useQuery({ queryKey: qk.myStats(venueId, 'default'), queryFn: () => venueApi.myStats(venueId, {}) });

  const todayList = useMemo(() => {
    const now = new Date();
    return (upcoming.data ?? []).filter((a) => {
      const d = new Date(a.start_at);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    });
  }, [upcoming.data]);

  const count = (status: Appointment['status']) => todayList.filter((a) => a.status === status).length;

  return (
    <div className="space-y-6">
      <PendingRequests />

      <div>
        <SectionTitle>{t('today')}</SectionTitle>
        <div className="grid grid-cols-3 gap-3">
          {(['pending', 'confirmed', 'completed'] as const).map((s) => (
            <Link
              key={s}
              href={`/appointments?status=${s}`}
              className="rounded-2xl border border-divider bg-card p-4 shadow-button transition hover:bg-tile"
            >
              <p className="text-[12.5px] text-muted">{t(STATUS_LABEL[s])}</p>
              <p className={cn('mt-2 text-[26px] font-bold tabular', s === 'pending' && count(s) > 0 ? 'text-unread' : 'text-strong')}>
                {count(s)}
              </p>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <SectionTitle>{t('myStatsTitle')}</SectionTitle>
        {myStats.isLoading ? (
          <Skeleton className="h-36 rounded-2xl" />
        ) : myStats.isError ? (
          <Card>
            <ErrorState title={t('myStatsNotLoaded')} onRetry={() => myStats.refetch()} />
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">{t('myRevenue')}</p>
              <p className="mt-2 text-[20px] font-semibold text-strong tabular">{money(myStats.data!.revenue, intl)}</p>
              <DeltaBadge value={myStats.data!.revenue_change_percent} className="mt-1" />
            </Card>
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">{t('webBookingsShort')}</p>
              <p className="mt-2 text-[20px] font-semibold text-strong tabular">{myStats.data!.bookings_count}</p>
            </Card>
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">{t('avgBooking')}</p>
              <p className="mt-2 text-[20px] font-semibold text-strong tabular">{money(myStats.data!.average_booking, intl)}</p>
            </Card>
            <Card className="p-5">
              <p className="text-[12.5px] text-muted">{t('ratingLabel')}</p>
              <p className="mt-2 flex items-center gap-1.5 text-[20px] font-semibold text-strong tabular">
                <Star className="size-4 fill-amber text-amber" />
                {myStats.data!.rating?.toFixed(1) ?? '—'}
              </p>
              <p className="mt-1 text-[12px] text-subtle">{t('basedOnReviews', { count: myStats.data!.rating_count })}</p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

