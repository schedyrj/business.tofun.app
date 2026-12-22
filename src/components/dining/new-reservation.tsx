'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Segmented, Skeleton } from '@/components/ui/display';
import { Input, Label, Select, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { PhoneInput } from '@/components/ui/phone-input';
import { diningApi, floorSetupApi } from '@/lib/api/dining';
import { apiDate } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { DayRuleNote, OCCASION_LABEL, REASON_KEYS, hhmm, useDiningError, useRefreshDining } from './shared';

/**
 * "+ Rezerv": telefonla gələn (tarix + boş vaxt və ya əl ilə yazılan saat) və
 * ya gəldi-oturdu (indi, dərhal oturdulur). Host tətbiqdə satılmayan masaları
 * da görür; masa seçilməsə ən uyğunu server verir. Boş vaxt yoxdursa SƏBƏBİ
 * yazılır (iş saatı yoxdur, masa yoxdur, dolu…), xüsusi gündə depozit və
 * menyu qeydi görünür.
 *
 * Ad, soyad və mobil nömrə məcburidir (gəldi-oturduda da): rezerv nömrənin
 * Tofun hesabına, yoxdursa server o nömrə üçün açdığı "yarı qonaq" hesaba
 * yazılır — qonaq sonra bu nömrə ilə tətbiqə girəndə rezervi görür.
 */

/** Müştəri tətbiqinin qəbul etdiyi mobil prefikslər (`PhoneUtils.isValid`). */
const MOBILE = /^(10|40|50|51|55|60|70|77|99)\d{7}$/;
export function NewReservationModal({
  open,
  onClose,
  initialDate,
}: {
  open: boolean;
  onClose: () => void;
  initialDate?: string;
}) {
  const t = useT();
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();

  const [source, setSource] = useState<'phone' | 'walk_in'>('phone');
  const [date, setDate] = useState(initialDate ?? apiDate(new Date()));
  const [covers, setCovers] = useState(2);
  const [areaId, setAreaId] = useState<number | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [unitId, setUnitId] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [occasion, setOccasion] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSource('phone');
    setDate(initialDate ?? apiDate(new Date()));
    setCovers(2);
    setAreaId(null);
    setStartsAt(null);
    setUnitId(null);
    setFirstName('');
    setLastName('');
    setPhone('');
    setShowErrors(false);
    setOccasion('');
    setNote('');
  }, [open, initialDate]);

  const setup = useQuery({
    queryKey: dqk.floorSetup(venueId),
    queryFn: () => floorSetupApi.get(venueId),
    enabled: open && venueId > 0,
  });

  const availability = useQuery({
    queryKey: dqk.availability(venueId, `${date}|${covers}|${areaId ?? ''}`),
    queryFn: () => diningApi.availability(venueId, date, covers, areaId),
    enabled: open && source === 'phone' && venueId > 0 && covers > 0,
  });

  // Tarix dəyişəndə seçilmiş saat qalır — yeni tarixə köçür (əvvəl saatı,
  // sonra tarixi yazan da itirmir). Masa olub-olmadığını server deyir.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStartsAt((prev) => (prev ? `${date}T${hhmm(prev)}:00` : null));
  }, [date]);

  const units = useMemo(
    () => (setup.data?.areas ?? []).filter((a) => areaId == null || a.id === areaId).flatMap((a) => a.units),
    [setup.data, areaId],
  );

  const create = useMutation({
    mutationFn: () =>
      diningApi.create(venueId, {
        source,
        starts_at: source === 'phone' ? startsAt ?? undefined : undefined,
        covers,
        area_id: areaId,
        unit_ids: unitId ? [unitId] : null,
        guest_first_name: firstName.trim(),
        guest_last_name: lastName.trim(),
        guest_phone: `+994${phone}`,
        occasion: occasion || null,
        note: note.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t('dnReservationCreated'));
      refresh();
      onClose();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const canSave = covers > 0 && (source === 'walk_in' || !!startsAt);
  const errors = {
    firstName: firstName.trim() ? null : t('requiredField'),
    lastName: lastName.trim() ? null : t('requiredField'),
    phone: !phone ? t('requiredField') : MOBILE.test(phone) ? null : t('authEnterValidPhone'),
  };
  const guestValid = !errors.firstName && !errors.lastName && !errors.phone;
  const save = () => {
    if (!guestValid) {
      setShowErrors(true);
      return;
    }
    create.mutate();
  };
  const slots = (availability.data?.shifts ?? []).flatMap((s) => s.slots.map((slot) => ({ ...slot, shift: s.name })));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('dnNewReservation')}
      size="xl"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={save} loading={create.isPending} disabled={!canSave}>
            {t('save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Segmented
          value={source}
          onChange={setSource}
          options={[
            { value: 'phone', label: t('dnSourcePhone') },
            { value: 'walk_in', label: t('dnSourceWalkIn') },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label>{t('dnPartySize')}</Label>
            <div className="flex h-11 items-center justify-between rounded-[10px] border border-border bg-card px-1.5 shadow-button">
              <Button size="icon-sm" variant="ghost" aria-label="-" onClick={() => setCovers((c) => Math.max(1, c - 1))}>
                <Minus className="size-4" />
              </Button>
              <span className="text-[15px] font-semibold text-strong tabular">{covers}</span>
              <Button size="icon-sm" variant="ghost" aria-label="+" onClick={() => setCovers((c) => Math.min(200, c + 1))}>
                <Plus className="size-4" />
              </Button>
            </div>
          </div>
          <Select
            label={t('dnArea')}
            value={areaId ?? ''}
            onChange={(e) => {
              setAreaId(e.target.value ? Number(e.target.value) : null);
              setUnitId(null);
            }}
          >
            <option value="">{t('dnAnyArea')}</option>
            {(setup.data?.areas ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select label={t('dnTable')} value={unitId ?? ''} onChange={(e) => setUnitId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('dnAutoTable')}</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label} · {u.min_capacity}–{u.max_capacity}
              </option>
            ))}
          </Select>
        </div>

        {source === 'phone' && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[14rem_10rem]">
              <Input type="date" label={t('date')} value={date} onChange={(e) => setDate(e.target.value)} />
              <Input
                type="time"
                label={t('dnManualTime')}
                value={startsAt ? hhmm(startsAt) : ''}
                step={300}
                onChange={(e) => setStartsAt(e.target.value ? `${date}T${e.target.value}:00` : null)}
              />
            </div>
            {availability.data?.day_rule && <DayRuleNote rule={availability.data.day_rule} />}
            <div>
              <Label>{t('time')}</Label>
              {availability.isPending ? (
                <Skeleton className="h-24" />
              ) : slots.length === 0 ? (
                <p className="rounded-[10px] bg-tile px-3.5 py-3 text-[13px] text-muted">
                  {t(availability.data?.reason ? REASON_KEYS[availability.data.reason] : 'dnNoSlots')}
                  {availability.data?.reason === 'no_hours' && (
                    <Link href="/dining/settings" className="ml-1.5 font-medium text-primary hover:underline">
                      {t('dnOpenShifts')}
                    </Link>
                  )}
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {slots.map((slot) => (
                    <button
                      key={slot.starts_at}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setStartsAt(slot.starts_at)}
                      title={slot.shift}
                      className={cn(
                        'h-10 rounded-[10px] border text-[13px] font-medium tabular transition',
                        startsAt === slot.starts_at
                          ? 'border-primary bg-primary text-white'
                          : slot.available
                            ? 'border-border bg-card text-strong hover:bg-tile'
                            : 'cursor-not-allowed border-transparent bg-tile text-faint line-through',
                      )}
                    >
                      {hhmm(slot.starts_at)}
                    </button>
                  ))}
                </div>
              )}
              {slots.length > 0 && availability.data?.reason && (
                <p className="mt-2 text-[12.5px] text-muted">{t(REASON_KEYS[availability.data.reason])}</p>
              )}
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t('authFirstName')}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            maxLength={40}
            autoComplete="off"
            error={showErrors ? errors.firstName : null}
          />
          <Input
            label={t('authLastName')}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            maxLength={40}
            autoComplete="off"
            error={showErrors ? errors.lastName : null}
          />
          <PhoneInput
            label={t('phone')}
            value={phone}
            onChange={setPhone}
            id="dn-phone"
            error={showErrors ? errors.phone : null}
            hint={t('dnGuestPhoneHint')}
          />
          <Select label={t('dnOccasion')} value={occasion} onChange={(e) => setOccasion(e.target.value)}>
            <option value="">—</option>
            {Object.entries(OCCASION_LABEL).map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </Select>
          <Textarea label={t('dnNote')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
        </div>
      </div>
    </Modal>
  );
}
