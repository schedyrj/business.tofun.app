'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { NewReservationModal } from '@/components/dining/new-reservation';
import { ReservationRow } from '@/components/dining/reservation-row';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { hhmm } from '@/components/dining/shared';
import { TablePicker } from '@/components/dining/table-picker';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { Modal } from '@/components/ui/modal';
import { diningApi, type FloorUnit, type FloorUnitState, type Reservation } from '@/lib/api/dining';
import { apiDate } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useT, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const STATE_STYLE: Record<FloorUnitState, { tile: string; label: MessageKey }> = {
  free: { tile: 'border-border bg-card text-strong', label: 'dnFloorFree' },
  upcoming: { tile: 'border-transparent bg-info-soft text-on-info-soft', label: 'dnFloorUpcoming' },
  due: { tile: 'border-transparent bg-notice-soft text-orange', label: 'dnFloorDue' },
  late: { tile: 'border-transparent bg-red-soft text-red', label: 'dnFloorLate' },
  seated: { tile: 'border-transparent bg-success-soft text-on-success-soft', label: 'dnStateSeated' },
};

/**
 * "Zal planı": hər masa indi nə vəziyyətdədir — boş, gələcək (bir saat
 * içində), gəlməlidir, gecikir, oturub. Rezervlərdən hesablanır, 20 saniyədən
 * bir yenilənir. Koordinatı olan zona çəkildiyi kimi, olmayan — səliqəli tor.
 */
export default function DiningFloorPage() {
  return (
    <RestaurantOnly>
      <FloorPlan />
    </RestaurantOnly>
  );
}

function FloorPlan() {
  const t = useT();
  const venueId = useVenueId();
  const [areaId, setAreaId] = useState<number | null>(null);
  const [picked, setPicked] = useState<FloorUnit | null>(null);
  const [moving, setMoving] = useState<Reservation | null>(null);
  const [adding, setAdding] = useState(false);

  const floor = useQuery({
    queryKey: dqk.floor(venueId),
    queryFn: () => diningApi.floor(venueId),
    enabled: venueId > 0,
    refetchInterval: 20_000,
  });
  const today = apiDate(new Date());
  const book = useQuery({
    queryKey: dqk.book(venueId, today),
    queryFn: () => diningApi.list(venueId, today),
    enabled: venueId > 0,
    refetchInterval: 30_000,
  });

  const areas = floor.data?.areas ?? [];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const byId = useMemo(() => new Map((book.data ?? []).map((r) => [r.id, r])), [book.data]);
  const pickedReservation = picked?.reservation ? byId.get(picked.reservation.id) ?? null : null;

  return (
    <Page
      width="wide"
      title={t('dnNavFloor')}
      actions={
        <>
          <ButtonLink href="/dining/editor" variant="outline">
            {t('dnFloorEditor')}
          </ButtonLink>
          <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            {t('dnNewReservation')}
          </Button>
        </>
      }
    >
      {floor.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => floor.refetch()} />
      ) : floor.isPending ? (
        <Skeleton className="h-96" />
      ) : areas.length === 0 ? (
        <Card>
          <EmptyState
            title={t('dnNoAreas')}
            action={
              <ButtonLink href="/dining/editor" variant="outline">
                {t('dnFloorEditor')}
              </ButtonLink>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Segmented
              value={area?.id ?? 0}
              onChange={(id) => setAreaId(id)}
              options={areas.map((a) => ({ value: a.id, label: `${a.name} ${a.occupied}/${a.total}` }))}
            />
            <div className="flex flex-wrap gap-3 text-[12px] text-muted">
              {(Object.keys(STATE_STYLE) as FloorUnitState[]).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className={cn('size-3 rounded-[4px] border', STATE_STYLE[s].tile)} />
                  {t(STATE_STYLE[s].label)}
                </span>
              ))}
            </div>
          </div>
          {area && <AreaCanvas units={area.units} onPick={setPicked} />}
        </div>
      )}

      <Modal
        open={!!picked}
        onClose={() => setPicked(null)}
        title={picked ? `${picked.label} · ${t(STATE_STYLE[picked.state].label)}` : ''}
        description={picked ? `${picked.min_capacity}–${picked.max_capacity} · ${t('dnTable')}` : undefined}
        size="lg"
      >
        {picked && pickedReservation ? (
          <div className="-mx-5 -my-2">
            <ReservationRow
              reservation={pickedReservation}
              onChangeTable={(r) => {
                setPicked(null);
                setMoving(r);
              }}
            />
          </div>
        ) : picked?.reservation ? (
          <p className="text-[13.5px] text-muted">
            {picked.reservation.customer_name ?? picked.reservation.code} · {hhmm(picked.reservation.starts_at)} ·{' '}
            {t('dnGuestsCount', { count: picked.reservation.covers })}
          </p>
        ) : (
          <div className="flex justify-end">
            <Button
              icon={<Plus className="size-4" />}
              onClick={() => {
                setPicked(null);
                setAdding(true);
              }}
            >
              {t('dnNewReservation')}
            </Button>
          </div>
        )}
      </Modal>

      <NewReservationModal open={adding} onClose={() => setAdding(false)} />
      <TablePicker reservation={moving} onClose={() => setMoving(null)} />
    </Page>
  );
}

function AreaCanvas({ units, onPick }: { units: FloorUnit[]; onPick: (u: FloorUnit) => void }) {
  const t = useT();
  const placed = units.length > 0 && units.every((u) => u.x != null && u.y != null);

  if (units.length === 0) {
    return (
      <Card>
        <EmptyState
          title={t('dnTables')}
          action={
            <ButtonLink href="/dining/editor" variant="outline">
              {t('dnAddTable')}
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  if (!placed) {
    return (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8">
        {units.map((u) => (
          <UnitTile key={u.id} unit={u} onPick={onPick} className="aspect-square" />
        ))}
      </div>
    );
  }

  const width = Math.max(...units.map((u) => (u.x ?? 0) + (u.w ?? 80))) + 24;
  const height = Math.max(...units.map((u) => (u.y ?? 0) + (u.h ?? 80))) + 24;

  return (
    <Card className="overflow-x-auto p-3">
      <div className="relative" style={{ width, height }}>
        {units.map((u) => (
          <UnitTile
            key={u.id}
            unit={u}
            onPick={onPick}
            className="absolute"
            style={{
              left: u.x ?? 0,
              top: u.y ?? 0,
              width: u.w ?? 80,
              height: u.h ?? 80,
              transform: u.rotation ? `rotate(${u.rotation}deg)` : undefined,
            }}
          />
        ))}
      </div>
    </Card>
  );
}

function UnitTile({
  unit: u,
  onPick,
  className,
  style,
}: {
  unit: FloorUnit;
  onPick: (u: FloorUnit) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const t = useT();
  const r = u.reservation;
  return (
    <button
      type="button"
      onClick={() => onPick(u)}
      style={style}
      className={cn(
        'flex flex-col items-center justify-center gap-0.5 border-2 p-1.5 text-center transition hover:brightness-95',
        u.shape === 'round' ? 'rounded-full' : 'rounded-[14px]',
        STATE_STYLE[u.state].tile,
        className,
      )}
    >
      <span className="text-[14px] font-bold">{u.label}</span>
      {r ? (
        <>
          <span className="max-w-full truncate text-[11px] font-medium">{r.customer_name ?? r.code}</span>
          <span className="text-[11px] opacity-80">
            {u.state === 'seated' && r.seated_minutes != null
              ? t('dnSeatedFor', { minutes: r.seated_minutes })
              : u.state === 'late' && r.late_minutes != null
                ? t('dnLateBy', { minutes: r.late_minutes })
                : `${hhmm(r.starts_at)} · ${r.covers}`}
          </span>
        </>
      ) : (
        <span className="text-[11px] text-muted">
          {u.min_capacity}–{u.max_capacity}
        </span>
      )}
    </button>
  );
}
