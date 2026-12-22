'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { NewReservationModal } from '@/components/dining/new-reservation';
import { ReservationRow } from '@/components/dining/reservation-row';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { ACTIVE_STATES, hhmm } from '@/components/dining/shared';
import { TablePicker } from '@/components/dining/table-picker';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { SearchInput } from '@/components/ui/field';
import { diningApi, type Reservation } from '@/lib/api/dining';
import { apiDate, toDate, weekdayDayMonth } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

type Filter = 'all' | 'active' | 'request' | 'seated' | 'completed' | 'closed';

const CLOSED = ['no_show', 'declined', 'request_expired', 'cancelled_by_venue', 'cancelled_by_customer'];

/**
 * "Rezerv dəftəri": bir günün bütün rezervləri saata görə — tətbiqdən,
 * linkdən, telefonla və gəldi-oturdu. Hər 30 saniyədən bir yenilənir.
 */
export default function DiningBookPage() {
  return (
    <RestaurantOnly>
      <Book />
    </RestaurantOnly>
  );
}

function Book() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const [date, setDate] = useState(apiDate(new Date()));
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<Reservation | null>(null);

  const query = useQuery({
    queryKey: dqk.book(venueId, date),
    queryFn: () => diningApi.list(venueId, date),
    enabled: venueId > 0,
    refetchInterval: 30_000,
  });

  const shift = (days: number) => {
    const d = toDate(date)!;
    d.setDate(d.getDate() + days);
    setDate(apiDate(d));
  };

  const rows = useMemo(() => {
    const all = query.data ?? [];
    const term = search.trim().toLowerCase();
    return all.filter((r) => {
      if (filter === 'active' && !ACTIVE_STATES.includes(r.state)) return false;
      if (filter === 'request' && r.state !== 'request') return false;
      if (filter === 'seated' && r.state !== 'seated') return false;
      if (filter === 'completed' && r.state !== 'completed') return false;
      if (filter === 'closed' && !CLOSED.includes(r.state)) return false;
      if (!term) return true;
      return [r.customer_name, r.guest_phone, r.code].some((v) => (v ?? '').toLowerCase().includes(term));
    });
  }, [query.data, filter, search]);

  const byHour = useMemo(() => {
    const groups = new Map<string, Reservation[]>();
    for (const r of [...rows].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
      const hour = `${hhmm(r.starts_at).slice(0, 2)}:00`;
      groups.set(hour, [...(groups.get(hour) ?? []), r]);
    }
    return [...groups.entries()];
  }, [rows]);

  const all = query.data ?? [];
  const count = (pred: (r: Reservation) => boolean) => all.filter(pred).length;
  const covers = all.filter((r) => ACTIVE_STATES.includes(r.state) || r.state === 'completed').reduce((n, r) => n + r.covers, 0);

  return (
    <Page
      width="wide"
      title={t('dnNavBook')}
      subtitle={`${weekdayDayMonth(date, intl)} · ${t('dnGuestsCount', { count: covers })}`}
      actions={
        <>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" aria-label="←" onClick={() => shift(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" onClick={() => setDate(apiDate(new Date()))}>
              {t('dnToday')}
            </Button>
            <Button size="icon" variant="outline" aria-label="→" onClick={() => shift(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            {t('dnNewReservation')}
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('dnFilterAll'), count: all.length },
            { value: 'active', label: t('dnFilterActive'), count: count((r) => ACTIVE_STATES.includes(r.state)) },
            { value: 'request', label: t('dnStateRequest'), count: count((r) => r.state === 'request') },
            { value: 'seated', label: t('dnStateSeated'), count: count((r) => r.state === 'seated') },
            { value: 'completed', label: t('dnStateCompleted') },
            { value: 'closed', label: t('dnStateNoShow') + ' / ' + t('cancel') },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder={t('dnSearchBook')} className="lg:w-72" />
      </div>

      {query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Skeleton className="h-64" />
      ) : byHour.length === 0 ? (
        <Card>
          <EmptyState title={t('dnEmptyBook')} />
        </Card>
      ) : (
        <div className="space-y-4">
          {byHour.map(([hour, list]) => (
            <section key={hour}>
              <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle">
                {hour} · {t('dnGuestsCount', { count: list.reduce((n, r) => n + r.covers, 0) })}
              </h2>
              <Card className="divide-y divide-divider overflow-hidden">
                {list.map((r) => (
                  <ReservationRow key={r.id} reservation={r} onChangeTable={setMoving} />
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

      <NewReservationModal open={adding} onClose={() => setAdding(false)} initialDate={date} />
      <TablePicker reservation={moving} onClose={() => setMoving(null)} />
    </Page>
  );
}
