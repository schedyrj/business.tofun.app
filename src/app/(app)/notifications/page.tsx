'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BellOff, CalendarPlus, CalendarX2, CheckCheck, CreditCard, Gift, UserCog, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { notificationsApi } from '@/lib/api/endpoints';
import { relativeTime } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { AppNotification } from '@/lib/types';
import { cn } from '@/lib/utils';

type Tab = 'all' | 'booking' | 'payment' | 'staff_request';

const KIND: Record<string, { icon: typeof Users; tone: string; title: MessageKey }> = {
  booking: { icon: CalendarPlus, tone: 'bg-info-soft text-on-info-soft', title: 'notifNewBooking' },
  cancellation: { icon: CalendarX2, tone: 'bg-red-soft text-red', title: 'notifCancelled' },
  payment: { icon: CreditCard, tone: 'bg-verified-soft text-on-success-soft', title: 'notifPayment' },
  staff: { icon: Users, tone: 'bg-primary-soft text-primary', title: 'notifStaff' },
  staff_request: { icon: UserCog, tone: 'bg-notice-soft text-orange', title: 'notifStaffRequest' },
  referral: { icon: Gift, tone: 'bg-notice-soft text-orange', title: 'notifStaff' },
};

export default function NotificationsPage() {
  const { t, intl } = useI18n();
  const router = useRouter();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const { can } = useAccess();
  const [tab, setTab] = useState<Tab>('all');

  const list = useInfiniteQuery({
    queryKey: qk.notifications(venueId, tab),
    queryFn: ({ pageParam }) =>
      notificationsApi.list(venueId, { kind: tab === 'all' ? undefined : tab, per_page: 30, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const hasUnread = items.some((n) => !n.is_read);

  const readAll = useMutation({
    mutationFn: () => notificationsApi.readAll(venueId),
    onSuccess: () => client.invalidateQueries({ queryKey: ['notifications', venueId] }),
    onError: (e) => toast.error(errorMessage(e, t('notificationsNotMarkedRead'))),
  });

  /** Bildiriş nəyə aiddirsə, onu açır — mobil `notificationOpener`. */
  const open = (n: AppNotification) => {
    if (n.subject_type === 'commission' && can('payments.manage')) return router.push('/settings/commission');
    if (n.kind === 'referral') return router.push(n.subject_type === 'wallet' ? '/referral/wallet' : '/referral/referrals');
    if (n.subject_type === 'appointment' && n.subject_id) return router.push(`/appointments/${n.subject_id}`);
    if (n.subject_type === 'payment' && n.subject_id && can('payments.manage')) return router.push(`/payments/${n.subject_id}`);
    if (n.subject_type === 'staff' && n.subject_id && can('staff.manage')) return router.push(`/staff/${n.subject_id}`);
    if (n.subject_type === 'review') return router.push('/reviews');
  };

  return (
    <Page
      width="narrow"
      title={t('notifications')}
      subtitle={t('notificationsSubtitle')}
      actions={
        hasUnread && (
          <Button variant="outline" size="sm" icon={<CheckCheck className="size-4" />} loading={readAll.isPending} onClick={() => readAll.mutate()}>
            {t('markAllRead')}
          </Button>
        )
      }
    >
      <Segmented
        className="mb-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: t('filterAll') },
          { value: 'booking', label: t('tabBooking') },
          { value: 'payment', label: t('tabPayments') },
          { value: 'staff_request', label: t('tabStaffRequest') },
        ]}
      />
      {list.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState title={t('notificationsNotLoaded')} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={BellOff} title={tab === 'all' ? t('noNotificationsYet') : t('noMatchesFound')} />
      ) : (
        <Card className="divide-y divide-divider overflow-hidden">
          {items.map((n) => {
            const kind = KIND[n.kind] ?? KIND.staff;
            const Icon = kind.icon;
            // `referral` başlığı hadisənin özüdür (serverdən); qalanları növdən qurulur.
            const title = n.kind === 'referral' || !KIND[n.kind] ? n.title : n.title || t(kind.title);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => open(n)}
                className={cn('flex w-full items-start gap-3 px-4 py-4 text-left transition hover:bg-tile sm:px-5', !n.is_read && 'bg-tile-strong/60')}
              >
                <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full', kind.tone)}>
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn('text-[14px] text-strong', !n.is_read ? 'font-semibold' : 'font-medium')}>{title}</span>
                    <span className="shrink-0 text-[12px] text-subtle">{relativeTime(n.created_at, intl, t)}</span>
                  </span>
                  {n.body && <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{n.body}</span>}
                </span>
                {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-unread" aria-hidden />}
              </button>
            );
          })}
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
