'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Hourglass, LayoutGrid, Plus } from 'lucide-react';
import { useState } from 'react';

import { ReservationRow } from '@/components/dining/reservation-row';
import { NewReservationModal } from '@/components/dining/new-reservation';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, SectionTitle, Skeleton, StatTile } from '@/components/ui/display';
import { diningApi } from '@/lib/api/dining';
import { apiDate, weekdayDayMonth } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useActiveVenue, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

import { hhmm } from '@/components/dining/shared';

/** "Panel": günün rəqəmləri, cavab gözləyən sorğular, növbəti gələnlər. */
export default function DiningDashboardPage() {
  return (
    <RestaurantOnly>
      <Dashboard />
    </RestaurantOnly>
  );
}

function Dashboard() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const { venue } = useActiveVenue();
  const [adding, setAdding] = useState(false);
  const today = apiDate(new Date());

  const query = useQuery({
    queryKey: dqk.dashboard(venueId, today),
    queryFn: () => diningApi.dashboard(venueId, today),
    enabled: venueId > 0,
    refetchInterval: 30_000,
  });
  const d = query.data;

  return (
    <Page
      width="wide"
      title={venue?.name ?? t('dnNavPanel')}
      subtitle={weekdayDayMonth(new Date(), intl)}
      actions={
        <>
          <ButtonLink href="/dining/waitlist" variant="outline" icon={<Hourglass className="size-4" />}>
            {d?.waitlist ? t('dnWlCount', { count: d.waitlist }) : t('dnWaitlist')}
          </ButtonLink>
          <ButtonLink href="/dining/floor" variant="outline" icon={<LayoutGrid className="size-4" />}>
            {t('dnNavFloor')}
          </ButtonLink>
          <ButtonLink href="/dining/book" variant="outline" icon={<CalendarDays className="size-4" />}>
            {t('dnNavBook')}
          </ButtonLink>
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            {t('dnNewReservation')}
          </Button>
        </>
      }
    >
      {query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {query.isPending ? (
              Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)
            ) : (
              <>
                <StatTile label={t('dnReservations')} value={d!.reservations} footer={t('dnToday')} />
                <StatTile label={t('dnCovers')} value={d!.covers} footer={t('dnSeatsTotal', { count: d!.seats })} />
                <StatTile
                  label={t('dnOccupancy')}
                  value={`${d!.occupancy_percent}%`}
                  footer={d!.peak_at ? t('dnPeakAt', { time: hhmm(d!.peak_at) }) : undefined}
                />
                <StatTile label={t('dnSeatedNow')} value={d!.seated_now} footer={`${t('dnNoShows')}: ${d!.no_shows}`} />
              </>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <SectionTitle>{t('dnRequests')}</SectionTitle>
              <Card className="divide-y divide-divider overflow-hidden">
                {query.isPending ? (
                  <Skeleton className="m-4 h-16" />
                ) : d!.requests.length === 0 ? (
                  <EmptyState title={t('dnNoRequests')} />
                ) : (
                  d!.requests.map((r) => <ReservationRow key={r.id} reservation={r} compact />)
                )}
              </Card>
            </section>
            <section>
              <SectionTitle>{t('dnNextArrivals')}</SectionTitle>
              <Card className="divide-y divide-divider overflow-hidden">
                {query.isPending ? (
                  <Skeleton className="m-4 h-16" />
                ) : d!.next_arrivals.length === 0 ? (
                  <EmptyState title={t('dnNoArrivals')} />
                ) : (
                  d!.next_arrivals.map((r) => <ReservationRow key={r.id} reservation={r} compact />)
                )}
              </Card>
            </section>
          </div>
        </div>
      )}
      <NewReservationModal open={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}
