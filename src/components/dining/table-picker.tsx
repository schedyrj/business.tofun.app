'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/display';
import { Modal } from '@/components/ui/modal';
import { diningApi, floorSetupApi, type Reservation } from '@/lib/api/dining';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { useDiningError, useRefreshDining } from './shared';

/** "Masanı dəyiş": bir və ya bir neçə masa seçilir, server boş olduğunu yoxlayır. */
export function TablePicker({ reservation, onClose }: { reservation: Reservation | null; onClose: () => void }) {
  const t = useT();
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  const [selected, setSelected] = useState<number[]>([]);

  const setup = useQuery({
    queryKey: dqk.floorSetup(venueId),
    queryFn: () => floorSetupApi.get(venueId),
    enabled: !!reservation && venueId > 0,
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(reservation ? reservation.units.map((u) => u.id) : []);
  }, [reservation]);

  const save = useMutation({
    mutationFn: () => diningApi.changeUnits(venueId, reservation!.id, selected),
    onSuccess: () => {
      refresh();
      onClose();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const seats = (setup.data?.areas ?? []).flatMap((a) => a.units).filter((u) => selected.includes(u.id)).reduce((n, u) => n + u.max_capacity, 0);

  return (
    <Modal
      open={!!reservation}
      onClose={onClose}
      title={t('dnChangeTable')}
      description={reservation ? `${reservation.customer_name ?? reservation.code} · ${t('dnGuestsCount', { count: reservation.covers })}` : undefined}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-[12.5px] text-muted">{t('dnSeatsTotal', { count: seats })}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={selected.length === 0}>
              {t('save')}
            </Button>
          </div>
        </div>
      }
    >
      {setup.isPending ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-5">
          {(setup.data?.areas ?? []).map((area) => (
            <div key={area.id}>
              <h3 className="mb-2 text-[13px] font-semibold text-strong">{area.name}</h3>
              <div className="flex flex-wrap gap-2">
                {area.units.map((u) => {
                  const on = selected.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggle(u.id)}
                      aria-pressed={on}
                      className={cn(
                        'flex h-14 min-w-16 flex-col items-center justify-center rounded-[12px] border px-3 text-[13px] font-semibold transition',
                        on ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-card text-strong hover:bg-tile',
                      )}
                    >
                      {u.label}
                      <span className="text-[11px] font-normal text-muted">
                        {u.min_capacity}–{u.max_capacity}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
