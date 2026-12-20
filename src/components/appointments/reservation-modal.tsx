'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/display';
import { Input, Label, Select } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { PhoneInput } from '@/components/ui/phone-input';
import { ApiError } from '@/lib/api/client';
import { reservationsApi } from '@/lib/api/endpoints';
import { apiDate, minutesToTime, normalizeAzPhone, timeToMinutes, toDate } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { ManualReservation, ManualReservationPayload } from '@/lib/types';

/** Yeni rezervin başlanğıcı — təqvimdə toxunulan yer. */
export type ReservationDraft = {
  date: Date;
  /** Gecəyarısından dəqiqə. */
  start?: number;
  staffId?: number | null;
};

const DEFAULT_LENGTH = 30;
const LAST_MINUTE = 23 * 60 + 59;
const NAME_MAX = 40;
const NOTE_MAX = 80;

/** Server kodları → mətn (mobil `ManualReservationSheet._message`). */
const ERRORS: Record<string, MessageKey> = {
  BLOCK_OVERLAPS_APPOINTMENT: 'manualReservationOverlapsAppointment',
  BLOCK_OVERLAPS_BLOCK: 'manualReservationOverlapsReservation',
  BLOCK_DETAILS_TOO_LONG: 'manualReservationTooLong',
  BLOCK_SERVICE_INVALID: 'manualReservationServiceGone',
  BLOCK_RANGE_INVALID: 'endBeforeStart',
  FEATURE_DISABLED: 'manualReservationFeatureOff',
};

/** "+994501234567" → "501234567"; tanınmayan nömrə `null`. */
function localPhone(phone: string | null | undefined) {
  if (!phone) return null;
  const normalized = normalizeAzPhone(phone);
  return normalized ? normalized.slice(4) : null;
}

function minutesOf(value: string | null | undefined) {
  const d = toDate(value);
  return d ? d.getHours() * 60 + d.getMinutes() : null;
}

/**
 * MANUAL REZERV — telefonla, üzbəüz və ya tanış kimi yazılan müştərinin saatı.
 *
 * Sahib (və `calendar.manage`) istənilən işçi üçün, qalan işçi yalnız özü üçün
 * yazır; kimin seçilə biləcəyini server deyir (`/workforce/blocks/options`).
 * "Kim üçün" tam istəyə görədir — boş qalsa təqvim "Göstərilməyib" yazır, saat
 * isə hər halda müştəri tətbiqində dolu görünür.
 *
 * Valideyn bu komponenti hər açılışda yeni `key` ilə qurur — forma ilkin
 * dəyərlərini propslardan bir dəfə götürür.
 */
export function ReservationModal({
  venueId,
  reservation,
  draft,
  onClose,
}: {
  venueId: number;
  /** Redaktə olunan rezerv; `null` — yenisi. */
  reservation: ManualReservation | null;
  draft?: ReservationDraft | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();

  const options = useQuery({
    queryKey: qk.reservationOptions(venueId),
    queryFn: () => reservationsApi.options(venueId),
    staleTime: 60_000,
  });

  const initialStart = reservation ? (minutesOf(reservation.starts_at) ?? 600) : (draft?.start ?? 600);
  const initialEnd = reservation
    ? (minutesOf(reservation.ends_at) ?? initialStart + DEFAULT_LENGTH)
    : Math.min(initialStart + DEFAULT_LENGTH, LAST_MINUTE);

  const [staffId, setStaffId] = useState<number | null>(reservation?.staff_id ?? draft?.staffId ?? null);
  const [date, setDate] = useState(() => apiDate(toDate(reservation?.starts_at) ?? draft?.date ?? new Date()));
  const [start, setStart] = useState(minutesToTime(initialStart));
  const [end, setEnd] = useState(minutesToTime(initialEnd));
  const [endTouched, setEndTouched] = useState(!!reservation);
  const [serviceId, setServiceId] = useState<number | null>(reservation?.service_id ?? null);
  const [firstName, setFirstName] = useState(reservation?.first_name ?? '');
  const [lastName, setLastName] = useState(reservation?.last_name ?? '');
  const [phone, setPhone] = useState(localPhone(reservation?.phone) ?? '');
  const [note, setNote] = useState(reservation?.reason ?? '');
  const [errors, setErrors] = useState<{ staff?: string; time?: string; phone?: string }>({});

  // Serverdəki nömrə Azərbaycan nömrəsi deyilsə sahə boş qalır, amma nömrə
  // itmir: sahəyə yazılmayıbsa olduğu kimi geri gedir.
  const unreadablePhone = reservation?.phone && !localPhone(reservation.phone) ? reservation.phone : null;

  const data = options.data;
  const staffList = useMemo(() => data?.staff ?? [], [data]);
  const showsStaff = !!data?.can_choose_staff && staffList.length > 1;

  /** Formadakı işçi. Seçim yoxdursa (adi işçi) — siyahıdakı yeganə kart. */
  const member =
    staffList.find((s) => s.id === staffId) ??
    (!data?.can_choose_staff || staffList.length === 1 ? staffList[0] : undefined);

  const services = member?.services ?? [];
  const keepsOldService =
    reservation?.service_id != null &&
    serviceId === reservation.service_id &&
    !services.some((s) => s.id === serviceId);

  const startMinutes = timeToMinutes(start) ?? 0;
  const endMinutes = timeToMinutes(end) ?? 0;

  const changeStart = (value: string) => {
    const next = timeToMinutes(value);
    if (next != null && !endTouched) {
      // Bitmə əl ilə dəyişilməyibsə müddət qorunur.
      const length = endMinutes - startMinutes;
      if (length > 0) setEnd(minutesToTime(Math.min(next + length, LAST_MINUTE)));
    }
    setStart(value);
  };

  const changeService = (value: string) => {
    const id = value ? Number(value) : null;
    setServiceId(id);
    // Xidmət bitməni doldurur: "Aysel, saç kəsimi, 14:00".
    const duration = services.find((s) => s.id === id)?.duration_min ?? 0;
    if (duration > 0) {
      setEnd(minutesToTime(Math.min(startMinutes + duration, LAST_MINUTE)));
      setEndTouched(false);
    }
  };

  const changeStaff = (value: string) => {
    const id = value ? Number(value) : null;
    setStaffId(id);
    setErrors((e) => ({ ...e, staff: undefined }));
    // Yeni işçi bu xidməti göstərmirsə seçim silinir.
    const next = staffList.find((s) => s.id === id);
    if (next && serviceId != null && !next.services.some((s) => s.id === serviceId)) setServiceId(null);
  };

  const invalidate = () => {
    client.invalidateQueries({ queryKey: ['reservations'] });
  };

  const save = useMutation({
    mutationFn: (body: ManualReservationPayload) =>
      reservation
        ? reservationsApi.update(reservation.staff_id, reservation.id, body)
        : reservationsApi.create(member!.id, body),
    onSuccess: () => {
      invalidate();
      toast.success(t('manualReservationSaved'));
      onClose();
    },
    onError: (error) => {
      const key = error instanceof ApiError ? ERRORS[error.code] : undefined;
      toast.error(key ? t(key) : errorMessage(error));
    },
  });

  const remove = useMutation({
    mutationFn: () => reservationsApi.remove(reservation!.staff_id, reservation!.id),
    onSuccess: () => {
      invalidate();
      toast.success(t('manualReservationDeleted'));
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const submit = () => {
    const next: typeof errors = {};
    if (!member) next.staff = t('requiredField');
    if (endMinutes <= startMinutes) next.time = t('endBeforeStart');
    const typed = phone.trim();
    const phoneForApi = typed ? normalizeAzPhone(typed) : unreadablePhone;
    if (typed && !phoneForApi) next.phone = t('authEnterValidPhone');
    setErrors(next);
    if (next.staff || next.time || next.phone || !member) return;

    save.mutate({
      starts_at: `${date}T${minutesToTime(startMinutes)}:00`,
      ends_at: `${date}T${minutesToTime(endMinutes)}:00`,
      service_id: serviceId,
      first_name: firstName.trim() || null,
      last_name: lastName.trim() || null,
      phone: phoneForApi || null,
      reason: note.trim() || null,
      ...(reservation && member.id !== reservation.staff_id ? { staff_id: member.id } : {}),
    });
  };

  const askRemove = async () => {
    const ok = await confirm({
      title: t('manualReservationDeleteTitle'),
      message: t('manualReservationDeleteMessage'),
      confirmLabel: t('delete'),
    });
    if (ok) remove.mutate();
  };

  const busy = save.isPending || remove.isPending;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={reservation ? t('manualReservationEdit') : t('manualReservationAdd')}
      description={t('manualReservationHint')}
      footer={
        data && staffList.length > 0 ? (
          <>
            {reservation && (
              <Button
                variant="danger-soft"
                className="sm:mr-auto"
                icon={<Trash2 className="size-4" />}
                loading={remove.isPending}
                disabled={save.isPending}
                onClick={askRemove}
              >
                {t('delete')}
              </Button>
            )}
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('cancel')}
            </Button>
            <Button loading={save.isPending} disabled={remove.isPending} onClick={submit}>
              {reservation ? t('saveChanges') : t('save')}
            </Button>
          </>
        ) : undefined
      }
    >
      {options.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      ) : options.isError || !data ? (
        <div className="py-6 text-center">
          <p className="text-[14px] text-strong">{t('somethingWentWrong')}</p>
          <p className="mt-1 text-[13px] text-muted">{t('couldNotLoadHint')}</p>
          <Button className="mt-4" variant="outline" size="sm" onClick={() => options.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : staffList.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-muted">{t('manualReservationNoStaff')}</p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {showsStaff && (
            <Select
              label={t('staffMember')}
              value={member?.id ?? ''}
              onChange={(e) => changeStaff(e.target.value)}
              error={errors.staff}
            >
              <option value="">{t('selectStaff')}</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label={t('date')} type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <Input
              label={t('startTime')}
              type="time"
              step={300}
              value={start}
              onChange={(e) => {
                if (!e.target.value) return;
                changeStart(e.target.value);
                setErrors((x) => ({ ...x, time: undefined }));
              }}
            />
            <Input
              label={t('endTime')}
              type="time"
              step={300}
              value={end}
              onChange={(e) => {
                if (!e.target.value) return;
                setEnd(e.target.value);
                setEndTouched(true);
                setErrors((x) => ({ ...x, time: undefined }));
              }}
              error={errors.time}
            />
          </div>

          <Select label={t('service')} value={serviceId ?? ''} onChange={(e) => changeService(e.target.value)}>
            <option value="">{t('noServiceSelected')}</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.duration_min > 0 ? `${s.name} · ${t('minuteJob', { minutes: s.duration_min })}` : s.name}
              </option>
            ))}
            {keepsOldService && (
              <option value={reservation!.service_id!}>{reservation!.service_name ?? t('manualReservation')}</option>
            )}
          </Select>

          <div className="border-t border-divider pt-4">
            <Label optional={t('optional')}>{t('manualReservationWho')}</Label>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <Input
                label={t('authFirstName')}
                value={firstName}
                maxLength={NAME_MAX}
                autoComplete="off"
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label={t('authLastName')}
                value={lastName}
                maxLength={NAME_MAX}
                autoComplete="off"
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>

          <PhoneInput
            id="reservation-phone"
            label={t('phoneNumber')}
            value={phone}
            autoComplete="off"
            onChange={(value) => {
              setPhone(value);
              setErrors((x) => ({ ...x, phone: undefined }));
            }}
            error={errors.phone}
            hint={unreadablePhone && !phone ? unreadablePhone : undefined}
          />

          <Input
            label={t('notes')}
            placeholder={t('notesHint')}
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
          />
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      )}
    </Modal>
  );
}
