'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Page } from '@/components/shell/page';
import { AccessPill, StaffStatusPill, staffName } from '@/components/staff/shared';
import { ButtonLink } from '@/components/ui/button';
import { Avatar, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { SearchInput } from '@/components/ui/field';
import { staffApi } from '@/lib/api/endpoints';
import { minutesToTime } from '@/lib/format';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Staff } from '@/lib/types';

type Tab = 'all' | 'working' | 'off' | 'leave';

function tabOf(s: Staff): Exclude<Tab, 'all'> {
  if (s.status === 'working_today') return 'working';
  if (s.status === 'on_leave') return 'leave';
  return 'off';
}

export default function StaffPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: qk.staff(venueId), queryFn: () => staffApi.list(venueId) });

  const counts = useMemo(() => {
    const c = { all: 0, working: 0, off: 0, leave: 0 };
    for (const s of query.data ?? []) {
      c.all++;
      c[tabOf(s)]++;
    }
    return c;
  }, [query.data]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (s) =>
        (tab === 'all' || tabOf(s) === tab) &&
        (!q || staffName(s).toLowerCase().includes(q) || s.title?.toLowerCase().includes(q) || s.phone?.includes(q)),
    );
  }, [query.data, tab, search]);

  return (
    <Page
      width="wide"
      title={t('staff')}
      actions={
        <ButtonLink href="/staff/new" icon={<Plus className="size-4" />}>
          {t('addStaff')}
        </ButtonLink>
      }
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder={t('searchStaff')} className="flex-1" />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: t('filterAll'), count: counts.all },
            { value: 'working', label: t('tabWorking'), count: counts.working },
            { value: 'off', label: t('tabOff'), count: counts.off },
            { value: 'leave', label: t('tabLeave'), count: counts.leave },
          ]}
        />
      </div>

      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[148px] rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState title={t('staffNotLoaded')} onRetry={() => query.refetch()} />
      ) : list.length === 0 ? (
        search || tab !== 'all' ? (
          <EmptyState icon={Users} title={t('noMatchesFound')} subtitle={t('noMatchesHint')} />
        ) : (
          <EmptyState
            icon={Users}
            title={t('noStaffYet')}
            action={
              <ButtonLink href="/staff/new" icon={<Plus className="size-4" />}>
                {t('addStaff')}
              </ButtonLink>
            }
          />
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <StaffCard key={s.id} staff={s} />
          ))}
        </div>
      )}
    </Page>
  );
}

function StaffCard({ staff: s }: { staff: Staff }) {
  const { t } = useI18n();
  return (
    <Link
      href={`/staff/${s.id}`}
      className="group flex flex-col rounded-2xl border border-divider bg-card p-4 shadow-button transition hover:-translate-y-0.5 hover:shadow-pop"
    >
      <div className="flex items-start gap-3">
        <Avatar src={s.photo_url} name={staffName(s)} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-strong">{staffName(s)}</p>
          <p className="truncate text-[13px] text-muted">{s.title || '—'}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StaffStatusPill staff={s} />
            <AccessPill status={s.access_status} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-divider pt-3 text-[12.5px] text-muted">
        <span className="flex items-center gap-1.5">
          <CalendarClock className="size-3.5" />
          {s.today_start_minutes != null && s.today_end_minutes != null
            ? `${minutesToTime(s.today_start_minutes)}–${minutesToTime(s.today_end_minutes)}`
            : s.leave_until
              ? t('backOnDate', { date: s.leave_until })
              : (s.schedule_summary ?? '—')}
        </span>
        <span className="font-medium text-strong">{t('appointmentsShort', { count: s.appointments_today ?? 0 })}</span>
      </div>
    </Link>
  );
}
