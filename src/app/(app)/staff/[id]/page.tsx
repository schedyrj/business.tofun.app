'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, KeyRound, Mail, Phone, Plus, Trash2, UserMinus } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { StaffBranchesCard } from '@/components/brand/staff-branches';
import { Page } from '@/components/shell/page';
import { AccessPill, LEAVE_TYPES, StaffStatusPill, staffName } from '@/components/staff/shared';
import { ServicePicker, StaffProfileFields, draftErrors, type StaffDraft } from '@/components/staff/staff-form';
import { WeekEditor } from '@/components/staff/week-editor';
import { Button } from '@/components/ui/button';
import { CodeInput } from '@/components/ui/code-input';
import { Avatar, Card, EmptyState, ErrorState, Pill, Segmented, Skeleton } from '@/components/ui/display';
import { Input, Select, Switch, Textarea } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { staffApi } from '@/lib/api/endpoints';
import { apiDate, dayMonthYear, formatPhone, minutesToTime, timeToMinutes } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Staff } from '@/lib/types';

type Tab = 'profile' | 'hours' | 'services' | 'leave';

export default function StaffDetailPage() {
  const { t } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const query = useQuery({ queryKey: qk.staffMember(id), queryFn: () => staffApi.get(id) });
  const [tab, setTab] = useState<Tab>('profile');

  if (query.isLoading) {
    return (
      <Page back="/staff" title={t('staffProfile')}>
        <Skeleton className="h-36 rounded-2xl" />
      </Page>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Page back="/staff" title={t('staffProfile')}>
        <ErrorState title={t('staffNotLoaded')} onRetry={() => query.refetch()} />
      </Page>
    );
  }

  const staff = query.data;
  return (
    <Page back="/staff" title={staffName(staff)} subtitle={staff.title ?? undefined}>
      <Header staff={staff} />
      <Segmented
        className="my-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'profile', label: t('tabProfile') },
          { value: 'hours', label: t('tabHours') },
          { value: 'services', label: t('services'), count: staff.service_ids?.length },
          { value: 'leave', label: t('tabLeave') },
        ]}
      />
      {tab === 'profile' && <ProfileTab staff={staff} />}
      {tab === 'hours' && (
        <Card className="p-5 sm:p-6">
          <WeekEditor staffId={staff.id} />
        </Card>
      )}
      {tab === 'services' && <ServicesTab staff={staff} />}
      {tab === 'leave' && <LeaveTab staff={staff} />}
    </Page>
  );
}

function useRefreshStaff(id: number) {
  const client = useQueryClient();
  const venueId = useVenueId();
  return () => {
    client.invalidateQueries({ queryKey: qk.staffMember(id) });
    client.invalidateQueries({ queryKey: qk.staff(venueId) });
  };
}

function Header({ staff }: { staff: Staff }) {
  const { t, intl } = useI18n();
  const router = useRouter();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshStaff(staff.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: t('deleteStaffTitle'),
      message: t('deleteStaffBody', { name: staffName(staff) }),
      note: t('deleteStaffArchiveNote'),
      confirmLabel: t('delete'),
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await staffApi.remove(staff.id);
      toast.success(t('staffDeleted'));
      refresh();
      router.replace('/staff');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'STAFF_HAS_OPEN_APPOINTMENTS') {
        const count = Number(error.details.total ?? 0);
        const first = error.details.earliest_starts_at as string | null;
        toast.error(
          `${t('staffOpenAppointments', { count })}${first ? ` ${t('staffOpenAppointmentsNext', { date: dayMonthYear(first, intl) })}` : ''}`,
          { duration: 8000 },
        );
      } else toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      <Avatar src={staff.photo_url} name={staffName(staff)} size={72} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap gap-1.5">
          <StaffStatusPill staff={staff} />
          <AccessPill status={staff.access_status} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
          {staff.phone && (
            <a href={`tel:${staff.phone}`} className="inline-flex items-center gap-1.5 hover:text-strong">
              <Phone className="size-3.5" />
              {formatPhone(staff.phone)}
            </a>
          )}
          {staff.email && (
            <a href={`mailto:${staff.email}`} className="inline-flex items-center gap-1.5 hover:text-strong">
              <Mail className="size-3.5" />
              {staff.email}
            </a>
          )}
          {staff.schedule_summary && <span>{staff.schedule_summary}</span>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {staff.has_access ? (
          <Button
            variant="outline"
            size="sm"
            icon={<UserMinus className="size-4" />}
            loading={busy === 'revoke'}
            onClick={async () => {
              const ok = await confirm({
                title: t('webRevokeAccess'),
                message: t('webRevokeAccessBody', { name: staffName(staff) }),
                confirmLabel: t('webRevokeAccess'),
              });
              if (ok) run('revoke', () => staffApi.revokeAccess(staff.id), t('accessRemoved'));
            }}
          >
            {t('webRevokeAccess')}
          </Button>
        ) : staff.access_status === 'verifying' ? (
          <Button variant="outline" size="sm" icon={<KeyRound className="size-4" />} onClick={() => setCodeOpen(true)}>
            {t('enterCode')}
          </Button>
        ) : (
          staff.access_status !== 'invited' && (
            <Button
              variant="outline"
              size="sm"
              icon={<KeyRound className="size-4" />}
              loading={busy === 'invite'}
              onClick={async () => {
                setBusy('invite');
                try {
                  await staffApi.invite(staff.id);
                  toast.success(t('codeSent'));
                  refresh();
                  setCodeOpen(true);
                } catch (error) {
                  toast.error(errorMessage(error));
                } finally {
                  setBusy(null);
                }
              }}
            >
              {t('webGrantAccess')}
            </Button>
          )
        )}
        <Button variant="danger-soft" size="sm" icon={<Trash2 className="size-4" />} loading={busy === 'delete'} onClick={remove}>
          {t('deleteStaff')}
        </Button>
      </div>
      <InviteCodeModal staff={staff} open={codeOpen} onClose={() => setCodeOpen(false)} />
    </Card>
  );
}

function InviteCodeModal({ staff, open, onClose }: { staff: Staff; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshStaff(staff.id);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (value: string) => {
    if (value.length !== 4 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await staffApi.inviteConfirm(staff.id, value);
      toast.success(t('accessGrantedNow'));
      refresh();
      setCode('');
      onClose();
    } catch (err) {
      setError(errorMessage(err, t('authInvalidOtp')));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t('webVerifyStaffPhone')}
      description={t('webVerifyStaffPhoneHint', { phone: formatPhone(staff.phone) })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={busy} disabled={code.length !== 4} onClick={() => submit(code)}>
            {t('confirmCode')}
          </Button>
        </>
      }
    >
      <CodeInput value={code} onChange={setCode} onComplete={submit} error={!!error} disabled={busy} />
      {error && <p className="mt-3 text-[13px] text-red">{error}</p>}
    </Modal>
  );
}

function ProfileTab({ staff }: { staff: Staff }) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshStaff(staff.id);
  const initial = useMemo<StaffDraft>(
    () => ({
      first: staff.fname ?? '',
      last: staff.lname ?? '',
      title: staff.title ?? '',
      email: staff.email ?? '',
      bio: staff.bio ?? '',
      employment: staff.employment_type ?? 'full_time',
      photoUrl: staff.photo_url ?? null,
      photoPath: undefined,
      roleId: staff.venue_role_id ?? null,
    }),
    [staff],
  );
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState(staff.is_active);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(initial);
    setActive(staff.is_active);
  }, [initial, staff.is_active]);

  const save = useMutation({
    mutationFn: () =>
      staffApi.update(staff.id, {
        first_name: draft.first.trim(),
        last_name: draft.last.trim(),
        title: draft.title.trim() || null,
        email: draft.email.trim() || null,
        bio: draft.bio.trim() || null,
        employment_type: draft.employment,
        is_active: active,
        ...(draft.photoPath !== undefined ? { photo_url: draft.photoPath } : {}),
        // Rolu yalnız sahib dəyişir; dəyişməyibsə göndərilmir.
        ...(draft.roleId !== initial.roleId ? { venue_role_id: draft.roleId } : {}),
      }),
    onSuccess: () => {
      toast.success(t('staffUpdated'));
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="space-y-4">
    <Card className="p-5 sm:p-6">
      <StaffProfileFields draft={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} submitted={submitted} />
      <div className="mt-4 flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
        <span className="text-[14px] font-medium text-strong">{t('statusActive')}</span>
        <Switch checked={active} onChange={setActive} label={t('statusActive')} />
      </div>
      <div className="mt-6 flex justify-end">
        <Button
          loading={save.isPending}
          onClick={() => {
            setSubmitted(true);
            if (!Object.values(draftErrors(draft, t)).some(Boolean)) save.mutate();
          }}
        >
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
    <StaffBranchesCard staff={staff} />
    </div>
  );
}

function ServicesTab({ staff }: { staff: Staff }) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const refresh = useRefreshStaff(staff.id);
  const client = useQueryClient();
  const venueId = useVenueId();
  const [ids, setIds] = useState<number[]>(staff.service_ids ?? []);

  const save = useMutation({
    mutationFn: () => staffApi.update(staff.id, { service_ids: ids }),
    onSuccess: () => {
      toast.success(t('servicesSaved'));
      refresh();
      client.invalidateQueries({ queryKey: qk.services(venueId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card className="p-5 sm:p-6">
      <p className="mb-3 text-[15px] font-semibold text-strong">{t('servicesStaffCanPerform', { name: staff.fname })}</p>
      <ServicePicker value={ids} onChange={setIds} />
      <div className="mt-6 flex justify-end">
        <Button loading={save.isPending} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
  );
}

function LeaveTab({ staff }: { staff: Staff }) {
  const { t, intl } = useI18n();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const client = useQueryClient();
  const refresh = useRefreshStaff(staff.id);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [adding, setAdding] = useState(false);
  const query = useQuery({ queryKey: qk.staffLeave(staff.id, scope), queryFn: () => staffApi.leave(staff.id, scope) });

  const remove = async (leaveId: number) => {
    const ok = await confirm({ title: t('deleteLeaveTitle'), message: t('deleteLeaveBody'), confirmLabel: t('delete') });
    if (!ok) return;
    try {
      await staffApi.deleteLeave(staff.id, leaveId);
      toast.success(t('leaveRemoved'));
      client.invalidateQueries({ queryKey: ['staff-leave', staff.id] });
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="sm"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'upcoming', label: t('leaveUpcoming') },
            { value: 'past', label: t('leavePast') },
          ]}
        />
        <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          {t('addLeave')}
        </Button>
      </div>
      {query.isLoading ? (
        <Skeleton className="h-24" />
      ) : query.isError ? (
        <ErrorState title={t('leaveNotLoaded')} onRetry={() => query.refetch()} />
      ) : query.data!.length === 0 ? (
        <EmptyState icon={CalendarOff} title={t('noLeaveYet')} className="py-10" />
      ) : (
        <ul className="divide-y divide-divider">
          {query.data!.map((l) => {
            const type = LEAVE_TYPES.find((x) => x.value === l.leave_type) ?? LEAVE_TYPES[4];
            return (
              <li key={l.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-semibold text-strong">
                      {l.starts_on === l.ends_on
                        ? dayMonthYear(l.starts_on, intl)
                        : `${dayMonthYear(l.starts_on, intl)} – ${dayMonthYear(l.ends_on, intl)}`}
                    </p>
                    <Pill tone="info">{t(type.label)}</Pill>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-subtle">
                    {l.start_minutes != null && l.end_minutes != null
                      ? `${minutesToTime(l.start_minutes)}–${minutesToTime(l.end_minutes)}`
                      : t('allDay')}
                    {l.days ? ` · ${t('leaveDaysCount', { count: l.days })}` : ''}
                    {l.reason ? ` · ${l.reason}` : ''}
                  </p>
                </div>
                {scope === 'upcoming' && (
                  <Button variant="ghost" size="icon-sm" onClick={() => remove(l.id)} aria-label={t('delete')}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <AddLeaveModal staffId={staff.id} open={adding} onClose={() => setAdding(false)} />
    </Card>
  );
}

function AddLeaveModal({ staffId, open, onClose }: { staffId: number; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const client = useQueryClient();
  const refresh = useRefreshStaff(staffId);
  const today = apiDate(new Date());
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [type, setType] = useState('vacation');
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('13:00');
  const [reason, setReason] = useState('');

  const save = useMutation({
    mutationFn: () =>
      staffApi.addLeave(staffId, {
        starts_on: from,
        ends_on: allDay ? to : from,
        leave_type: type,
        reason: reason.trim() || undefined,
        ...(allDay ? {} : { start_minutes: timeToMinutes(start) ?? 0, end_minutes: timeToMinutes(end) ?? 0 }),
      }),
    onSuccess: () => {
      toast.success(t('leaveAdded'));
      client.invalidateQueries({ queryKey: ['staff-leave', staffId] });
      refresh();
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'LEAVE_OVERLAPS') return void toast.error(t('leaveOverlaps'));
      if (error instanceof ApiError && error.code === 'LEAVE_WINDOW_MULTI_DAY') return void toast.error(t('leaveHalfDayMultiDay'));
      toast.error(errorMessage(error));
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t('addLeave')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={save.isPending} disabled={!allDay ? false : to < from} onClick={() => save.mutate()}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label={t('leaveType')} value={type} onChange={(e) => setType(e.target.value)}>
          {LEAVE_TYPES.map((l) => (
            <option key={l.value} value={l.value}>
              {t(l.label)}
            </option>
          ))}
        </Select>
        <div className="flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
          <span className="text-[14px] font-medium text-strong">{t('allDay')}</span>
          <Switch checked={allDay} onChange={setAllDay} />
        </div>
        {allDay ? (
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('webFrom')} type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} />
            <Input label={t('webTo')} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        ) : (
          <>
            <Input label={t('date')} type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label={t('startTime')} type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} />
              <Input label={t('endTime')} type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </>
        )}
        <Textarea label={t('notes')} optionalLabel={t('optional')} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={244} />
      </div>
    </Modal>
  );
}
