'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { LocationField, type GeoPoint } from '@/components/brand/map-picker';
import { BranchPicker, CategoryPicker, KindPicker } from '@/components/brand/pickers';
import { useBrandError, useBrandRefresh } from '@/components/brand/shared';
import { Button } from '@/components/ui/button';
import { Segmented, Skeleton } from '@/components/ui/display';
import { Input, Select, Switch, Textarea } from '@/components/ui/field';
import { ImageUpload } from '@/components/ui/image-upload';
import { Modal } from '@/components/ui/modal';
import {
  brandApi,
  type Brand,
  type BrandKind,
  type BrandPerson,
  type BrandService,
  type ServiceMode,
} from '@/lib/api/brands';
import { useKinds } from '@/lib/hooks/brands';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

// ── Yeni məkan ──────────────────────────────────────────────

export function NewBrandModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (b: Brand) => void }) {
  const { t } = useI18n();
  const kinds = useKinds();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  // Susmaqla gözəllik salonu (İlkin).
  const [kind, setKind] = useState<BrandKind | null>('beauty');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const info = (kinds.data ?? []).find((k) => k.code === kind) ?? null;
  // Restoranın mətbəxi sonra — "Restoran parametrləri → Profil".
  const valid = !!kind && name.trim().length >= 2 && (kind === 'restaurant' || codes.length > 0) && address.trim().length >= 3 && !!point;

  const save = useMutation({
    mutationFn: () =>
      brandApi.create({
        vertical: kind!,
        name: name.trim(),
        description: description.trim() || null,
        categories: codes,
        branch: {
          label: label.trim() || null,
          address: address.trim(),
          latitude: point!.lat,
          longitude: point!.lng,
          phone: phone.trim() || null,
        },
      }),
    onSuccess: (brand) => {
      toast.success(t('brCreated'));
      refresh(brand.id);
      onCreated?.(brand);
      onClose();
    },
    onError: (e) => toast.error(brandError(e)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={t('brNewBusiness')}
      description={t('brNewBusinessHint')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (valid) save.mutate();
            }}
          >
            {t('brCreate')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <section>
          <p className="mb-2 text-[13px] font-semibold text-strong">{t('brWhatKind')}</p>
          {kinds.isLoading ? (
            <Skeleton className="h-20" />
          ) : (
            <KindPicker
              kinds={kinds.data ?? []}
              value={kind}
              onChange={(k) => {
                if (k !== kind) setCodes([]);
                setKind(k);
              }}
            />
          )}
          {tried && !kind && <p className="mt-1.5 text-[12px] text-red">{t('brPickKind')}</p>}
        </section>
        <Input
          label={t('businessName')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={tried && name.trim().length < 2 ? t('authNameTooShort') : null}
          maxLength={120}
        />
        <Textarea
          label={t('shortDescription')}
          optionalLabel={t('optional')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          maxLength={2000}
        />
        {info?.code === 'restaurant' && (
          <p className="rounded-[10px] bg-tile px-3.5 py-3 text-[13px] text-muted">{t('brRestaurantLaterHint')}</p>
        )}
        {info && info.code !== 'restaurant' && (
          <section>
            <p className="mb-2 text-[13px] font-semibold text-strong">{t('webTofunCategories')}</p>
            <CategoryPicker kind={info.code} catalogue={info.categories} value={codes} onChange={setCodes} max={info.max_categories} />
            {tried && codes.length === 0 && <p className="mt-1.5 text-[12px] text-red">{t('brPickCategory')}</p>}
          </section>
        )}
        <section className="space-y-4 rounded-[14px] border border-divider p-4">
          <div>
            <p className="text-[13px] font-semibold text-strong">{t('brFirstBranch')}</p>
            <p className="text-[12px] text-subtle">{t('brFirstBranchHint')}</p>
          </div>
          <Input
            label={t('brBranchLabel')}
            optionalLabel={t('optional')}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('brBranchLabelHint')}
            maxLength={80}
          />
          <LocationField
            address={address}
            onAddress={setAddress}
            point={point}
            onPoint={setPoint}
            error={tried && address.trim().length < 3 ? t('requiredField') : null}
            pointError={tried && !point ? t('brPickPoint') : null}
          />
          <Input label={t('phone')} optionalLabel={t('optional')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </section>
        <p className="rounded-[12px] bg-tile px-4 py-3 text-[12.5px] text-muted">{t('brApprovalNote')}</p>
      </div>
    </Modal>
  );
}

// ── Yeni filial ─────────────────────────────────────────────

export function AddBranchModal({ brand, open, onClose }: { brand: Brand; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [phone, setPhone] = useState('');
  const [copyFrom, setCopyFrom] = useState<number | ''>(brand.branches[0]?.venue_id ?? '');
  const [tried, setTried] = useState(false);
  const valid = label.trim().length >= 2 && address.trim().length >= 3 && !!point;

  const save = useMutation({
    mutationFn: () =>
      brandApi.addBranch(brand.id, {
        label: label.trim(),
        address: address.trim(),
        latitude: point!.lat,
        longitude: point!.lng,
        phone: phone.trim() || null,
        copy_from_venue_id: copyFrom === '' ? null : copyFrom,
      }),
    onSuccess: () => {
      toast.success(t('brBranchAdded'));
      refresh(brand.id);
      onClose();
    },
    onError: (e) => toast.error(brandError(e)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={t('brAddBranch')}
      description={t('brAddBranchHint', { name: brand.name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (valid) save.mutate();
            }}
          >
            {t('brAddBranch')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label={t('brBranchLabel')}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t('brBranchLabelHint')}
          error={tried && label.trim().length < 2 ? t('requiredField') : null}
          maxLength={80}
        />
        <LocationField
          address={address}
          onAddress={setAddress}
          point={point}
          onPoint={setPoint}
          error={tried && address.trim().length < 3 ? t('requiredField') : null}
          pointError={tried && !point ? t('brPickPoint') : null}
        />
        <Input label={t('phone')} optionalLabel={t('optional')} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        {brand.branches.length > 0 && (
          <Select
            label={t('brCopyFrom')}
            hint={t('brCopyFromHint')}
            value={copyFrom}
            onChange={(e) => setCopyFrom(e.target.value === '' ? '' : Number(e.target.value))}
          >
            <option value="">{t('brCopyNothing')}</option>
            {brand.branches.map((b) => (
              <option key={b.venue_id} value={b.venue_id}>
                {b.label || b.name || b.address}
              </option>
            ))}
          </Select>
        )}
      </div>
    </Modal>
  );
}

// ── İşçinin filialları ──────────────────────────────────────

export function PersonBranchesModal({
  brand,
  person,
  open,
  onClose,
}: {
  brand: Brand;
  person: BrandPerson;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const [ids, setIds] = useState<number[]>(person.branches.map((b) => b.venue_id));

  const save = useMutation({
    mutationFn: () => brandApi.setPersonBranches(brand.id, person.person_id!, ids),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      refresh(brand.id);
      onClose();
    },
    onError: (e) => toast.error(brandError(e), { duration: 8000 }),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('brStaffBranches')}
      description={t('brStaffBranchesHint', { name: `${person.first_name} ${person.last_name}`.trim() })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={save.isPending} disabled={ids.length === 0} onClick={() => save.mutate()}>
            {t('saveChanges')}
          </Button>
        </>
      }
    >
      <BranchPicker branches={brand.branches} value={ids} onChange={setIds} />
      <p className="mt-4 rounded-[12px] bg-tile px-4 py-3 text-[12.5px] text-muted">{t('brStaffBranchesNote')}</p>
    </Modal>
  );
}

// ── Xidmət: bir neçə filialda ───────────────────────────────

type Row = { venue_id: number; on: boolean; price: string; minutes: string; active: boolean };

export function BrandServiceModal({
  brand,
  service,
  open,
  onClose,
}: {
  brand: Brand;
  service: BrandService | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const kinds = useKinds();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const globals = (kinds.data ?? []).find((k) => k.code === 'beauty')?.categories ?? [];

  const [name, setName] = useState(service?.name ?? '');
  const [description, setDescription] = useState(service?.description ?? '');
  const [globalId, setGlobalId] = useState<string>(service?.global_service_category_id ? String(service.global_service_category_id) : '');
  const [categoryName, setCategoryName] = useState(service?.category_name ?? '');
  const [gender, setGender] = useState<number>(service?.gender ?? 0);
  const [mode, setMode] = useState<ServiceMode>(service?.mode ?? 'same');
  const [price, setPrice] = useState(service?.price != null ? String(service.price) : service?.branches[0] ? String(service.branches[0].price) : '');
  const [minutes, setMinutes] = useState(
    service?.duration_minutes != null ? String(service.duration_minutes) : service?.branches[0] ? String(service.branches[0].duration_minutes) : '30',
  );
  const [photo, setPhoto] = useState<{ url: string | null; path: string | null | undefined }>({ url: service?.image_url ?? null, path: undefined });
  const [rows, setRows] = useState<Row[]>(() =>
    brand.branches.map((b) => {
      const has = service?.branches.find((x) => x.venue_id === b.venue_id);
      return {
        venue_id: b.venue_id,
        on: service ? !!has : true,
        price: has ? String(has.price) : '',
        minutes: has ? String(has.duration_minutes) : '',
        active: has ? has.is_active : true,
      };
    }),
  );
  const [tried, setTried] = useState(false);
  const chosen = rows.filter((r) => r.on);
  const uploadVenue = chosen[0]?.venue_id ?? brand.branches[0]?.venue_id;

  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
  const validSame = mode === 'per_branch' || (num(price) != null && num(minutes) != null);
  const validRows = mode === 'same' || chosen.every((r) => num(r.price || price) != null && num(r.minutes || minutes) != null);
  const valid = name.trim().length >= 2 && chosen.length > 0 && validSame && validRows && (!!service || !!globalId);

  const save = useMutation({
    mutationFn: () => {
      const category = categoryName.trim() || globals.find((g) => g.code === globalId)?.name || null;
      const body = {
        mode,
        name: name.trim(),
        description: description.trim() || null,
        gender,
        ...(globalId ? { global_service_category_id: Number(globalId), category_name: category } : {}),
        ...(photo.path !== undefined ? { image_url: photo.path } : {}),
        ...(mode === 'same' ? { price: num(price), duration_minutes: num(minutes) } : {}),
        branches: chosen.map((r) => ({
          venue_id: r.venue_id,
          is_active: r.active,
          ...(mode === 'per_branch'
            ? { price: num(r.price) ?? num(price), duration_minutes: num(r.minutes) ?? num(minutes) }
            : {}),
        })),
      };
      return service ? brandApi.updateService(brand.id, service.id, body) : brandApi.createService(brand.id, body);
    },
    onSuccess: () => {
      toast.success(t('changesSaved'));
      refresh(brand.id);
      onClose();
    },
    onError: (e) => toast.error(brandError(e), { duration: 8000 }),
  });

  const setRow = (venueId: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.venue_id === venueId ? { ...r, ...patch } : r)));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={service ? t('editService') : t('brNewService')}
      description={t('brServiceHint')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              setTried(true);
              if (valid) save.mutate();
            }}
          >
            {t('saveChanges')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <ImageUpload
            value={photo.url}
            onChange={(m) => setPhoto({ url: m.url, path: m.path })}
            collection="service_photo"
            venueId={uploadVenue}
          />
          <div className="min-w-0 flex-1 space-y-4">
            <Input
              label={t('serviceName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={tried && name.trim().length < 2 ? t('requiredField') : null}
              maxLength={255}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t('brToFunCategory')}
            value={globalId}
            onChange={(e) => setGlobalId(e.target.value)}
            error={tried && !service && !globalId ? t('brErrToFunCategory') : null}
          >
            <option value="">—</option>
            {globals.map((g) => (
              <option key={g.code} value={g.code}>
                {g.name}
              </option>
            ))}
          </Select>
          <Input
            label={t('brOwnCategory')}
            optionalLabel={t('optional')}
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder={globals.find((g) => g.code === globalId)?.name ?? ''}
            maxLength={120}
          />
        </div>
        <Textarea
          label={t('description')}
          optionalLabel={t('optional')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          maxLength={2000}
        />
        <div>
          <p className="mb-2 text-[13px] font-medium text-strong">{t('brServiceFor')}</p>
          <Segmented
            value={gender}
            onChange={setGender}
            options={[
              { value: 0, label: t('brForEveryone') },
              { value: 2, label: t('brForWomen') },
              { value: 1, label: t('brForMen') },
            ]}
          />
        </div>

        <section className="space-y-3 rounded-[14px] border border-divider p-4">
          <div>
            <p className="text-[13px] font-semibold text-strong">{t('brWhereOffered')}</p>
            <p className="text-[12px] text-subtle">{t('brWhereOfferedHint')}</p>
          </div>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'same' as ServiceMode, label: t('brModeSame') },
              { value: 'per_branch' as ServiceMode, label: t('brModePerBranch') },
            ]}
          />
          {mode === 'same' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t('price')}
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                trailing={<span className="text-[12.5px] text-subtle">₼</span>}
                error={tried && num(price) == null ? t('requiredField') : null}
              />
              <Input
                label={t('brDurationMinutes')}
                inputMode="numeric"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                error={tried && num(minutes) == null ? t('requiredField') : null}
              />
            </div>
          )}
          <ul className="divide-y divide-divider rounded-[12px] border border-divider">
            {rows.map((r) => {
              const b = brand.branches.find((x) => x.venue_id === r.venue_id)!;
              return (
                <li key={r.venue_id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={r.on}
                      onChange={(e) => setRow(r.venue_id, { on: e.target.checked })}
                      className="size-[18px] accent-primary"
                    />
                    <span className="truncate text-[13.5px] font-medium text-strong">{b.label || b.name || b.address}</span>
                  </label>
                  {r.on && mode === 'per_branch' && (
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={t('price')}
                        inputMode="decimal"
                        value={r.price}
                        placeholder={price || t('price')}
                        onChange={(e) => setRow(r.venue_id, { price: e.target.value })}
                        containerClassName="w-24"
                        className={cn('h-9', tried && num(r.price || price) == null && 'border-red')}
                        trailing={<span className="text-[12px] text-subtle">₼</span>}
                      />
                      <Input
                        aria-label={t('brDurationMinutes')}
                        inputMode="numeric"
                        value={r.minutes}
                        placeholder={minutes || t('brMinutesShort')}
                        onChange={(e) => setRow(r.venue_id, { minutes: e.target.value })}
                        containerClassName="w-20"
                        className="h-9"
                      />
                    </div>
                  )}
                  {r.on && (
                    <span className="flex items-center gap-2 text-[12px] text-subtle">
                      {t('brOn')}
                      <Switch checked={r.active} onChange={(v) => setRow(r.venue_id, { active: v })} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {tried && chosen.length === 0 && <p className="text-[12px] text-red">{t('brErrPickBranch')}</p>}
        </section>
      </div>
    </Modal>
  );
}
