'use client';

import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useMemo } from 'react';

import { Chips } from '@/components/ui/display';
import { Input, Select, Textarea } from '@/components/ui/field';
import { ImageUpload } from '@/components/ui/image-upload';
import { catalogApi, rolesApi } from '@/lib/api/endpoints';
import { money } from '@/lib/format';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { EMPLOYMENT, POSITION_KEYS, roleTitle } from './shared';

export type StaffDraft = {
  first: string;
  last: string;
  title: string;
  email: string;
  bio: string;
  employment: string;
  photoUrl: string | null;
  /** `undefined` — dəyişməyib; `null` — silinib; sətir — yeni açar. */
  photoPath: string | null | undefined;
  /** `merchant.venue_role` id-si; `null` — rol yoxdur (yalnız öz cədvəli). */
  roleId: number | null;
};

export const emptyDraft: StaffDraft = {
  first: '',
  last: '',
  title: '',
  email: '',
  bio: '',
  employment: 'full_time',
  photoUrl: null,
  photoPath: undefined,
  roleId: null,
};

export function draftErrors(d: StaffDraft, t: ReturnType<typeof useI18n>['t']) {
  return {
    first: d.first.trim().length < 2 ? t('authNameTooShort') : null,
    last: d.last.trim().length < 2 ? t('authNameTooShort') : null,
    email: d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) ? t('authEnterValidEmail') : null,
  };
}

export function StaffProfileFields({
  draft,
  onChange,
  submitted,
}: {
  draft: StaffDraft;
  onChange: (patch: Partial<StaffDraft>) => void;
  submitted: boolean;
}) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const errors = draftErrors(draft, t);

  return (
    <div className="space-y-4">
      <ImageUpload
        value={draft.photoUrl}
        onChange={(m) => onChange({ photoUrl: m.url, photoPath: m.path })}
        collection="staff_photo"
        venueId={venueId}
        shape="circle"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={t('authFirstName')}
          value={draft.first}
          onChange={(e) => onChange({ first: e.target.value })}
          error={submitted ? errors.first : null}
          autoComplete="off"
        />
        <Input
          label={t('authLastName')}
          value={draft.last}
          onChange={(e) => onChange({ last: e.target.value })}
          error={submitted ? errors.last : null}
          autoComplete="off"
        />
      </div>
      <Input
        label={t('position')}
        value={draft.title}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder={t('positionHint')}
        list="staff-positions"
        maxLength={80}
      />
      <datalist id="staff-positions">
        {POSITION_KEYS.map((key) => (
          <option key={key} value={t(key)} />
        ))}
      </datalist>
      <div>
        <p className="mb-2 text-[13px] font-medium text-strong">{t('employment')}</p>
        <Chips
          value={draft.employment}
          onChange={(v) => onChange({ employment: v })}
          options={EMPLOYMENT.map((e) => ({ value: e.value, label: t(e.label) }))}
        />
      </div>
      <RolePicker value={draft.roleId} onChange={(roleId) => onChange({ roleId })} />
      <Input
        label={t('email')}
        optionalLabel={t('optional')}
        type="email"
        value={draft.email}
        onChange={(e) => onChange({ email: e.target.value })}
        error={submitted ? errors.email : null}
      />
      <Textarea
        label={t('about')}
        optionalLabel={t('optional')}
        value={draft.bio}
        onChange={(e) => onChange({ bio: e.target.value })}
        rows={3}
        maxLength={1000}
      />
    </div>
  );
}

export function ServicePicker({ value, onChange }: { value: number[]; onChange: (ids: number[]) => void }) {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const services = useQuery({ queryKey: qk.services(venueId), queryFn: () => catalogApi.services(venueId) });

  const data = services.data;
  const grouped = useMemo(() => {
    const map = new Map<string, NonNullable<typeof data>>();
    for (const s of data ?? []) {
      if (!s.is_active && !value.includes(s.id)) continue;
      const key = s.category_name ?? '—';
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [data, value]);

  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  if (services.isLoading) return <p className="text-[13px] text-subtle">{t('loading')}</p>;
  if (!grouped.length) return <p className="rounded-[10px] bg-tile px-4 py-3 text-[13px] text-muted">{t('noServicesYet')}</p>;

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] text-subtle">{value.length ? t('staffServicesHint') : t('staffServicesEmptyHint')}</p>
      {grouped.map(([category, items]) => (
        <div key={category}>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-semibold tracking-wide text-subtle uppercase">{category}</p>
            <button
              type="button"
              className="text-[12px] font-medium text-primary"
              onClick={() => {
                const ids = items.map((s) => s.id);
                const all = ids.every((id) => value.includes(id));
                onChange(all ? value.filter((v) => !ids.includes(v)) : [...new Set([...value, ...ids])]);
              }}
            >
              {items.every((s) => value.includes(s.id)) ? '−' : '+'} {t('filterAll')}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {items.map((s) => {
              const on = value.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(s.id)}
                  className={cn(
                    'flex items-center gap-3 rounded-[12px] border p-3 text-left transition',
                    on ? 'border-primary bg-primary-soft/40' : 'border-border hover:border-subtle',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-md border transition',
                      on ? 'border-primary bg-primary text-white' : 'border-border bg-card',
                    )}
                  >
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-strong">{s.name}</span>
                    <span className="block text-[12px] text-subtle">
                      {t('serviceMetaLine', { minutes: s.duration_minutes, price: money(s.price, intl) })}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Rol yalnız ƏLAVƏ edir; təyin etmək sahibindir (server də belədir). */
function RolePicker({ value, onChange }: { value: number | null; onChange: (id: number | null) => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const { isOwner } = useAccess();
  const roles = useQuery({ queryKey: qk.roles(venueId), queryFn: () => rolesApi.list(venueId), enabled: isOwner });
  if (!isOwner) return null;
  const options = (roles.data?.roles ?? []).filter((r) => r.key !== 'owner');

  return (
    <Select
      label={t('roleAndAccess')}
      hint={roles.isError ? t('rolesNotLoaded') : t('roleAssignHint')}
      value={value == null ? '' : String(value)}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      disabled={roles.isLoading || roles.isError}
    >
      <option value="">{t('roleNone')}</option>
      {options.map((r) => (
        <option key={r.id} value={r.id}>
          {roleTitle(t, r.key)}
        </option>
      ))}
    </Select>
  );
}
