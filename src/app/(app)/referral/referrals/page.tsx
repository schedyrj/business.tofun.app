'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { useState } from 'react';

import { NotAvailable, ReferralStatusPill, useMoney, useReferralRules } from '@/components/referral/shared';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Avatar, Card, Chips, EmptyState, ErrorState, Skeleton } from '@/components/ui/display';
import { referralApi } from '@/lib/api/endpoints';
import { dayMonthShort } from '@/lib/format';
import { qk, useInviteEarn, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { ReferralItem, ReferralRules } from '@/lib/types';
import { cn } from '@/lib/utils';

const FILTERS = ['all', 'active', 'pending', 'expired', 'rejected'] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_LABEL = {
  all: 'inviteFilterAll',
  active: 'inviteFilterActive',
  pending: 'inviteFilterPending',
  expired: 'inviteFilterExpired',
  rejected: 'inviteFilterRejected',
} as const;

export default function MyReferralsPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const { enabled } = useInviteEarn();
  const rules = useReferralRules();
  const [filter, setFilter] = useState<Filter>('all');

  const counts = useQuery({ queryKey: qk.referralCounts(venueId), queryFn: () => referralApi.counts(venueId), enabled });
  const list = useInfiniteQuery({
    queryKey: qk.referrals(venueId, filter),
    queryFn: ({ pageParam }) =>
      referralApi.referrals(venueId, { program: 'business', filter, per_page: 30, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
    enabled,
  });

  if (!enabled) {
    return (
      <Page back="/referral" title={t('inviteMyReferrals')} width="narrow">
        <NotAvailable />
      </Page>
    );
  }

  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const c = counts.data?.business ?? {};
  const total = c.all ?? 0;

  return (
    <Page back="/referral" title={t('inviteMyReferrals')} subtitle={t('inviteMyReferralsSubtitle')} width="narrow">
      <p className="mb-3 text-[13px] font-medium text-subtle">{t('inviteTabBusinesses', { count: total })}</p>
      <Chips
        className="mb-4"
        value={filter}
        onChange={setFilter}
        options={FILTERS.map((f) => ({ value: f, label: t(FILTER_LABEL[f], { count: c[f] ?? 0 }) }))}
      />

      {list.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : list.isError ? (
        <ErrorState title={t('inviteListNotLoaded')} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        filter === 'all' ? (
          <EmptyState
            icon={Store}
            title={t('inviteNoBusinessesYet')}
            action={<ButtonLink href="/referral/business">{t('inviteBusinessTitle')}</ButtonLink>}
          />
        ) : (
          <EmptyState title={t('inviteNoneInFilter')} subtitle={t('inviteNoneInFilterHint')} />
        )
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <ReferralCard key={item.id} item={item} rules={rules.data} />
          ))}
        </div>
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

function ReferralCard({ item, rules }: { item: ReferralItem; rules?: ReferralRules }) {
  const { t, intl } = useI18n();
  const fmt = useMoney();
  const p = item.progress;
  const bookings = p
    ? [
        t('inviteBookingsProgress', { done: p.bookings, required: p.required_bookings }),
        p.required_clients > 0 ? t('inviteClientsProgress', { done: p.clients, required: p.required_clients }) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  const join = (parts: string[]) => parts.filter(Boolean).join(' · ');

  const subtitle = (() => {
    switch (item.ui_status) {
      case 'rejected':
        switch (item.reason_code) {
          case 'SELF_INVITE':
            return t('inviteReasonSelf');
          case 'SAME_DEVICE':
          case 'SAME_PHONE':
          case 'SAME_EMAIL':
            return t('inviteReasonDuplicate');
          case 'EXISTING_CUSTOMER':
            return t('inviteReasonExisting');
          default:
            return t('inviteReasonAdmin');
        }
      case 'capped': {
        const cap = rules?.business.monthly_cap ?? 0;
        return cap > 0 ? t('inviteMonthlyLimit', { done: cap, cap }) : t('inviteStatusCapped');
      }
      case 'expired':
        return join([bookings, rules ? t('inviteDaysPassed', { count: rules.business.days }) : '']);
      case 'active':
        return join([bookings, item.paid_at ? t('invitePaidOn', { date: dayMonthShort(item.paid_at, intl) }) : t('inviteOnHold')]);
      default:
        if (item.status === 'signed_up') return t('inviteBizSignedUp');
        if (item.status === 'verifying') return t('inviteBizVerifying');
        return join([bookings, item.days_left != null ? t('inviteDaysLeft', { count: item.days_left }) : '']);
    }
  })();

  const progress = (() => {
    if (item.ui_status === 'active') return 1;
    if (item.ui_status === 'rejected' || item.ui_status === 'capped') return 0;
    if (item.step < 3) return item.step === 2 ? 0.12 : 0.05;
    if (!p) return 0;
    const b = p.required_bookings <= 0 ? 1 : p.bookings / p.required_bookings;
    const cl = p.required_clients <= 0 ? 1 : p.clients / p.required_clients;
    return Math.min(1, Math.min(b, cl));
  })();

  const bonus =
    item.bonus.state === 'paid'
      ? { text: `+${fmt(item.bonus.amount)}`, cls: 'text-trend-up' }
      : item.bonus.state === 'pending'
        ? { text: t('inviteBonusPending', { amount: fmt(item.bonus.amount) }), cls: 'text-strong' }
        : { text: t('inviteNoBonus'), cls: 'text-subtle' };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <Avatar name={item.name} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[14.5px] font-semibold text-strong">{item.name}</p>
            <ReferralStatusPill item={item} />
          </div>
          <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tile-strong">
        <div
          className={cn(
            'h-full rounded-full transition-[width]',
            item.ui_status === 'active' ? 'bg-trend-up' : item.ui_status === 'pending' ? 'bg-primary' : 'bg-faint',
          )}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-[12px]">
        <span className="text-subtle">
          {item.ui_status === 'active' ? t('inviteDone') : t('inviteStepOf', { step: item.step, steps: item.steps })}
        </span>
        <span className={cn('font-semibold', bonus.cls)}>{bonus.text}</span>
      </div>
    </Card>
  );
}
