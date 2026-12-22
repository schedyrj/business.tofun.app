'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { BellRing, Hourglass, Minus, Phone, Plus, Smartphone, UserX, Utensils } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { hhmm, useDiningError, useRefreshDining } from '@/components/dining/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Pill, Segmented, Skeleton, StatTile } from '@/components/ui/display';
import { Input, Label, Select, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { PhoneInput } from '@/components/ui/phone-input';
import { floorSetupApi, waitlistApi, type WaitlistEntry } from '@/lib/api/dining';
import { apiDate, formatPhone } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const MOBILE = /^(10|40|50|51|55|60|70|77|99)\d{7}$/;

/**
 * GÖZLƏMƏ SİYAHISI (S9) — host üçün: qapıdakı növbə (ad, nömrə, nəfər,
 * deyilən gözləmə; "Masa hazırdır", "Oturt", "Çıxar") və tətbiqdən
 * yazılanlar (pəncərə, təklif). Tətbiqdəki təklifləri `dining:tick` özü
 * göndərir; host əllə də təklif edə bilər.
 */
export default function DiningWaitlistPage() {
  return (
    <RestaurantOnly>
      <Waitlist />
    </RestaurantOnly>
  );
}

function Waitlist() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'door' | 'online'>('door');
  const today = apiDate(new Date());

  const query = useQuery({
    queryKey: dqk.waitlist(venueId, today),
    queryFn: () => waitlistApi.day(venueId, today),
    enabled: venueId > 0,
    refetchInterval: 30_000,
  });
  const d = query.data;

  return (
    <Page
      width="wide"
      title={t('dnWaitlist')}
      subtitle={t('dnWlSubtitle')}
      actions={
        <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          {t('dnWlAdd')}
        </Button>
      }
    >
      {query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3">
            {!d ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)
            ) : (
              <>
                <StatTile label={t('dnWlWaitingNow')} value={d.stats.waiting} />
                <StatTile label={t('dnWlSeatedToday')} value={d.stats.seated_today} />
                <StatTile
                  label={t('dnWlAvgWait')}
                  value={d.stats.avg_wait_minutes == null ? '—' : t('dnRepMinutes', { value: String(d.stats.avg_wait_minutes) })}
                />
              </>
            )}
          </div>

          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'door', label: t('dnWlDoor'), count: d?.door.length },
              { value: 'online', label: t('dnWlOnline'), count: d?.online.length },
            ]}
          />

          {!d ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : tab === 'door' ? (
            d.door.length === 0 ? (
              <EmptyState icon={Hourglass} title={t('dnWlEmptyDoor')} />
            ) : (
              <div className="space-y-3">
                {d.door.map((e, i) => (
                  <EntryCard key={e.id} entry={e} position={i + 1} />
                ))}
              </div>
            )
          ) : d.online.length === 0 ? (
            <EmptyState icon={Smartphone} title={t('dnWlEmptyOnline')} />
          ) : (
            <div className="space-y-3">
              {d.online.map((e, i) => (
                <EntryCard key={e.id} entry={e} position={i + 1} />
              ))}
            </div>
          )}
        </div>
      )}
      <AddDoorModal open={adding} onClose={() => setAdding(false)} />
    </Page>
  );
}

function EntryCard({ entry: e, position }: { entry: WaitlistEntry; position: number }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  const [removing, setRemoving] = useState(false);

  const act = useMutation({
    mutationFn: async (kind: 'notify' | 'seat'): Promise<unknown> =>
      kind === 'notify' ? waitlistApi.notify(venueId, e.id) : waitlistApi.seat(venueId, e.id),
    onSuccess: (_, kind) => {
      toast.success(kind === 'seat' ? t('dnWlSeated') : e.kind === 'door' ? t('dnWlReadySent') : t('dnWlOfferSent'));
      refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const late = e.kind === 'door' && e.quoted_minutes != null && e.waited_minutes > e.quoted_minutes;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tile text-[14px] font-semibold text-strong tabular">
          {position}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold text-strong">{e.name ?? '—'}</p>
            <Pill tone="neutral">{t('dnGuestsCount', { count: e.covers })}</Pill>
            {e.area && <Pill tone="neutral">{e.area.name}</Pill>}
            {e.status === 'notified' && <Pill tone="info">{t('dnWlCalled')}</Pill>}
            {e.status === 'offered' && (
              <Pill tone="info">{e.offer_starts_at ? t('dnWlOfferAt', { time: hhmm(e.offer_starts_at) }) : t('dnWlOffered')}</Pill>
            )}
          </div>
          <p className={cn('mt-1 text-[13px]', late ? 'font-medium text-red' : 'text-muted')}>
            {e.kind === 'door'
              ? [t('dnWlWaited', { minutes: e.waited_minutes }), e.quoted_minutes != null ? t('dnWlQuotedShort', { minutes: e.quoted_minutes }) : null]
                  .filter(Boolean)
                  .join(' · ')
              : t('dnWlWindow', { from: e.time_from ?? '', to: e.time_to ?? '' })}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-subtle">
            {e.has_app ? <Smartphone className="size-3.5" /> : <Phone className="size-3.5" />}
            {e.has_app ? t('dnWlHasApp') : t('dnWlNoApp')}
            {e.phone && (
              <a href={`tel:${e.phone}`} className="ml-1 font-medium text-primary hover:underline">
                {formatPhone(e.phone)}
              </a>
            )}
          </p>
          {e.note && <p className="mt-1.5 text-[13px] text-strong">{e.note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(e.has_app || e.kind === 'door') && e.status !== 'notified' && (
            <Button
              variant="secondary"
              size="sm"
              icon={<BellRing className="size-3.5" />}
              loading={act.isPending && act.variables === 'notify'}
              onClick={() => act.mutate('notify')}
            >
              {e.kind === 'door' ? t('dnWlReady') : t('dnWlOffer')}
            </Button>
          )}
          {e.kind === 'door' && (
            <Button size="sm" icon={<Utensils className="size-3.5" />} loading={act.isPending && act.variables === 'seat'} onClick={() => act.mutate('seat')}>
              {t('dnWlSeat')}
            </Button>
          )}
          <Button variant="ghost" size="sm" icon={<UserX className="size-3.5" />} onClick={() => setRemoving(true)}>
            {t('dnWlRemove')}
          </Button>
        </div>
      </div>
      <RemoveModal entry={removing ? e : null} onClose={() => setRemoving(false)} />
    </Card>
  );
}

function RemoveModal({ entry, onClose }: { entry: WaitlistEntry | null; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  const [reason, setReason] = useState<'left' | 'no_show' | 'other'>('left');

  const remove = useMutation({
    mutationFn: () => waitlistApi.remove(venueId, entry!.id, reason),
    onSuccess: () => {
      toast.success(t('dnWlRemoved'));
      refresh();
      onClose();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  return (
    <Modal
      open={!!entry}
      onClose={onClose}
      size="sm"
      title={t('dnWlRemoveTitle')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
            {t('dnWlRemove')}
          </Button>
        </>
      }
    >
      <Segmented
        value={reason}
        onChange={setReason}
        options={[
          { value: 'left', label: t('dnWlReasonLeft') },
          { value: 'no_show', label: t('dnWlReasonNoShow') },
          { value: 'other', label: t('dnWlReasonOther') },
        ]}
      />
    </Modal>
  );
}

function AddDoorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  const [covers, setCovers] = useState(2);
  const [areaId, setAreaId] = useState<number | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [quoted, setQuoted] = useState('15');
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const setup = useQuery({
    queryKey: dqk.floorSetup(venueId),
    queryFn: () => floorSetupApi.get(venueId),
    enabled: open && venueId > 0,
  });

  const reset = () => {
    setCovers(2);
    setAreaId(null);
    setFirstName('');
    setLastName('');
    setPhone('');
    setQuoted('15');
    setNote('');
    setShowErrors(false);
  };

  const add = useMutation({
    mutationFn: () =>
      waitlistApi.add(venueId, {
        guest_first_name: firstName.trim(),
        guest_last_name: lastName.trim(),
        guest_phone: `+994${phone}`,
        covers,
        area_id: areaId,
        quoted_minutes: quoted.trim() === '' ? null : Math.max(0, Math.min(600, Number(quoted) || 0)),
        note: note.trim() || null,
      }),
    onSuccess: () => {
      toast.success(t('dnWlAdded'));
      refresh();
      reset();
      onClose();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const errors = {
    firstName: firstName.trim() ? null : t('requiredField'),
    lastName: lastName.trim() ? null : t('requiredField'),
    phone: !phone ? t('requiredField') : MOBILE.test(phone) ? null : t('authEnterValidPhone'),
  };
  const save = () => {
    if (errors.firstName || errors.lastName || errors.phone) {
      setShowErrors(true);
      return;
    }
    add.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('dnWlAdd')}
      size="lg"
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={save} loading={add.isPending}>
            {t('save')}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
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
          <Select label={t('dnArea')} value={areaId ?? ''} onChange={(e) => setAreaId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('dnAnyArea')}</option>
            {(setup.data?.areas ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Input
            label={t('dnWlQuoted')}
            type="number"
            min={0}
            max={600}
            value={quoted}
            onChange={(e) => setQuoted(e.target.value)}
          />
        </div>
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
          <PhoneInput label={t('phone')} value={phone} onChange={setPhone} id="wl-phone" error={showErrors ? errors.phone : null} />
          <Textarea label={t('dnNote')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={240} rows={2} />
        </div>
      </div>
    </Modal>
  );
}
