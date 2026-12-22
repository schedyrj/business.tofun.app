'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Scissors, Trash2, Users } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { AddBranchModal, BrandServiceModal, PersonBranchesModal } from '@/components/brand/brand-forms';
import { CategoryPicker, useCategoryLabel, useKindLabel } from '@/components/brand/pickers';
import { BranchStatus, useBrandError, useBrandRefresh } from '@/components/brand/shared';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Avatar, Card, EmptyState, ErrorState, Pill, Segmented, Skeleton } from '@/components/ui/display';
import { Input, Switch, Textarea } from '@/components/ui/field';
import { ImageUpload } from '@/components/ui/image-upload';
import { useConfirm } from '@/components/ui/modal';
import { brandApi, type Brand, type BrandPerson, type BrandService } from '@/lib/api/brands';
import { money } from '@/lib/format';
import { bk, useBrands, useKinds } from '@/lib/hooks/brands';
import { useI18n } from '@/lib/i18n/provider';

type Tab = 'general' | 'branches' | 'people' | 'services';

export default function BrandPage() {
  const { t } = useI18n();
  const id = Number(useParams<{ id: string }>().id);
  const brands = useBrands();
  const brand = (brands.data ?? []).find((b) => b.id === id) ?? null;
  const [tab, setTab] = useState<Tab>('general');
  const kindLabel = useKindLabel();

  if (brands.isLoading) {
    return (
      <Page back="/business" title="…">
        <Skeleton className="h-96 rounded-2xl" />
      </Page>
    );
  }
  if (brands.isError || !brand) {
    return (
      <Page back="/business" title={t('brMyBusiness')}>
        <ErrorState title={t('somethingWentWrong')} onRetry={() => brands.refetch()} />
      </Page>
    );
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'general', label: t('brTabGeneral') },
    { value: 'branches', label: t('brTabBranches') },
    { value: 'people', label: t('brTabStaff') },
    ...(brand.vertical === 'beauty' ? [{ value: 'services' as Tab, label: t('brTabServices') }] : []),
  ];

  return (
    <Page
      back="/business"
      title={
        <span className="flex items-center gap-3">
          <Avatar src={brand.logo_url} name={brand.name} size={40} rounded="xl" />
          {brand.name}
        </span>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <Pill tone="primary">{kindLabel(brand.vertical)}</Pill>
          {t('brBranchCount', { count: brand.branches.length })}
        </span>
      }
      width="narrow"
    >
      <Segmented className="mb-5" value={tab} onChange={setTab} options={tabs} />
      {tab === 'general' && <GeneralTab brand={brand} />}
      {tab === 'branches' && <BranchesTab brand={brand} />}
      {tab === 'people' && <PeopleTab brand={brand} />}
      {tab === 'services' && <ServicesTab brand={brand} />}
    </Page>
  );
}

// ── Ümumi: ad, təsvir, loqo, açar, kateqoriyalar ────────────

function GeneralTab({ brand }: { brand: Brand }) {
  const { t } = useI18n();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const [name, setName] = useState(brand.name);
  const [description, setDescription] = useState(brand.description ?? '');
  const [active, setActive] = useState(brand.is_active);
  const [logo, setLogo] = useState<{ url: string | null; path: string | null | undefined }>({ url: brand.logo_url, path: undefined });
  const dirty = name !== brand.name || description !== (brand.description ?? '') || active !== brand.is_active || logo.path !== undefined;

  const save = useMutation({
    mutationFn: () =>
      brandApi.update(brand.id, {
        name: name.trim(),
        description: description.trim() || null,
        is_active: active,
        ...(logo.path !== undefined ? { logo_url: logo.path } : {}),
      }),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      setLogo((l) => ({ ...l, path: undefined }));
      refresh(brand.id);
    },
    onError: (e) => toast.error(brandError(e)),
  });

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <p className="mb-1 text-[13px] font-medium text-strong">{t('logo')}</p>
            <p className="mb-3 text-[12.5px] text-subtle">{t('brLogoHint')}</p>
            <ImageUpload
              value={logo.url}
              onChange={(m) => setLogo({ url: m.url, path: m.path })}
              collection="venue_logo"
              venueId={brand.branches[0]?.venue_id}
            />
          </div>
          <Input label={t('businessName')} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} hint={t('brNameHint')} />
          <Textarea label={t('aboutBusiness')} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={2000} />
          <div className="flex items-center justify-between gap-4 rounded-[12px] bg-tile px-4 py-3">
            <div>
              <p className="text-[14px] font-medium text-strong">{t('brBusinessActive')}</p>
              <p className="text-[12.5px] text-subtle">{t('brBusinessActiveHint')}</p>
            </div>
            <Switch checked={active} onChange={setActive} />
          </div>
        </div>
        <div className="flex justify-end border-t border-divider bg-tile/50 px-5 py-4 sm:px-6">
          <Button loading={save.isPending} disabled={!dirty || name.trim().length < 2} onClick={() => save.mutate()}>
            {t('saveChanges')}
          </Button>
        </div>
      </Card>
      <CategoriesCard brand={brand} />
    </div>
  );
}

function CategoriesCard({ brand }: { brand: Brand }) {
  const { t } = useI18n();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const label = useCategoryLabel();
  const kinds = useKinds();
  const info = (kinds.data ?? []).find((k) => k.code === brand.vertical);
  const query = useQuery({ queryKey: bk.categories(brand.id), queryFn: () => brandApi.categories(brand.id) });
  const [items, setItems] = useState<{ code: string; is_active: boolean }[] | null>(null);
  const current = items ?? (query.data ?? []).filter((c) => c.selected).map((c) => ({ code: c.code, is_active: c.is_active }));

  const save = useMutation({
    mutationFn: () => brandApi.saveCategories(brand.id, current),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      setItems(null);
      refresh(brand.id);
    },
    onError: (e) => toast.error(brandError(e)),
  });

  return (
    <Card className="overflow-hidden">
      <div className="space-y-4 p-5 sm:p-6">
        <div>
          <p className="text-[14px] font-semibold text-strong">{brand.vertical === 'restaurant' ? t('dnCuisines') : t('webTofunCategories')}</p>
          <p className="mt-0.5 text-[12.5px] text-subtle">{t('brCategoriesHint')}</p>
        </div>
        {query.isLoading || !info ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            <CategoryPicker
              kind={brand.vertical}
              catalogue={info.categories}
              value={current.map((c) => c.code)}
              max={info.max_categories}
              onChange={(codes) =>
                setItems(codes.map((code) => current.find((c) => c.code === code) ?? { code, is_active: true }))
              }
            />
            {current.length > 0 && (
              <ul className="divide-y divide-divider rounded-[12px] border border-divider">
                {current.map((c) => (
                  <li key={c.code} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="text-[13.5px] text-strong">
                      {label(brand.vertical, c.code, info.categories.find((x) => x.code === c.code)?.name)}
                    </span>
                    <Switch
                      checked={c.is_active}
                      onChange={(v) => setItems(current.map((x) => (x.code === c.code ? { ...x, is_active: v } : x)))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      <div className="flex justify-end border-t border-divider bg-tile/50 px-5 py-4 sm:px-6">
        <Button loading={save.isPending} disabled={items === null || !current.some((c) => c.is_active)} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
  );
}

// ── Filiallar ───────────────────────────────────────────────

function BranchesTab({ brand }: { brand: Brand }) {
  const { t } = useI18n();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<{ venueId: number; label: string } | null>(null);

  const update = useMutation({
    mutationFn: (v: { venueId: number; body: { label?: string | null; is_active?: boolean } }) =>
      brandApi.updateBranch(brand.id, v.venueId, v.body),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      setEditing(null);
      refresh(brand.id);
    },
    onError: (e) => toast.error(brandError(e)),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          {t('brAddBranch')}
        </Button>
      </div>
      <Card className="divide-y divide-divider">
        {brand.branches.map((b) => (
          <div key={b.venue_id} className="space-y-3 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-tile text-strong">
                <MapPin className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                {editing?.venueId === b.venue_id ? (
                  <div className="flex items-center gap-2">
                    <Input
                      aria-label={t('brBranchLabel')}
                      value={editing.label}
                      onChange={(e) => setEditing({ venueId: b.venue_id, label: e.target.value })}
                      containerClassName="flex-1"
                      className="h-9"
                      maxLength={80}
                      autoFocus
                    />
                    <Button size="sm" loading={update.isPending} onClick={() => update.mutate({ venueId: b.venue_id, body: { label: editing.label.trim() || null } })}>
                      {t('save')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      {t('cancel')}
                    </Button>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-[14.5px] font-semibold text-strong">
                    {b.label || t('brNoLabel')}
                    <button
                      type="button"
                      onClick={() => setEditing({ venueId: b.venue_id, label: b.label ?? '' })}
                      className="flex size-7 items-center justify-center rounded-lg text-subtle hover:bg-tile hover:text-strong"
                      aria-label={t('edit')}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  </p>
                )}
                {b.address && <p className="mt-0.5 text-[12.5px] text-subtle">{b.address}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <BranchStatus branch={b} />
                  <span className="text-[12px] text-subtle">{t('brStaffCount', { count: b.staff_count })}</span>
                  {b.latitude == null && <Pill tone="warning">{t('brNoPoint')}</Pill>}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[11.5px] text-subtle">{t('brTakesBookings')}</span>
                <Switch
                  checked={b.is_active}
                  disabled={update.isPending}
                  onChange={(v) => update.mutate({ venueId: b.venue_id, body: { is_active: v } })}
                />
              </div>
            </div>
          </div>
        ))}
      </Card>
      <p className="text-[12.5px] text-subtle">{t('brBranchSettingsNote')}</p>
      {adding && <AddBranchModal brand={brand} open onClose={() => setAdding(false)} />}
    </div>
  );
}

// ── İşçilər: hər adam bir dəfə, filialları ilə ──────────────

function PeopleTab({ brand }: { brand: Brand }) {
  const { t } = useI18n();
  const query = useQuery({ queryKey: bk.people(brand.id), queryFn: () => brandApi.people(brand.id) });
  const [editing, setEditing] = useState<BrandPerson | null>(null);

  if (query.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (query.isError) return <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />;
  const people = query.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-subtle">{t('brStaffTabHint')}</p>
        <ButtonLink href="/staff/new" size="sm" variant="outline" icon={<Plus className="size-4" />}>
          {t('addStaff')}
        </ButtonLink>
      </div>
      {people.length === 0 ? (
        <EmptyState icon={Users} title={t('brNoStaff')} />
      ) : (
        <Card className="divide-y divide-divider">
          {people.map((p) => (
            <div key={`${p.person_id}-${p.branches[0]?.staff_id}`} className="flex items-center gap-3 p-4">
              <Avatar src={p.photo_url} name={`${p.first_name} ${p.last_name}`} size={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-strong">{`${p.first_name} ${p.last_name}`.trim()}</p>
                {p.title && <p className="truncate text-[12.5px] text-subtle">{p.title}</p>}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {p.branches.map((b) => (
                    <Pill key={b.venue_id} tone={b.is_active ? 'info' : 'neutral'}>
                      {b.label || brand.branches.find((x) => x.venue_id === b.venue_id)?.name || `#${b.venue_id}`}
                    </Pill>
                  ))}
                </div>
              </div>
              {brand.branches.length > 1 && p.person_id != null && (
                <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
                  {t('brBranchesButton')}
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
      {brand.branches.length < 2 && <p className="text-[12.5px] text-subtle">{t('brOneBranchNote')}</p>}
      {editing && <PersonBranchesModal brand={brand} person={editing} open onClose={() => setEditing(null)} />}
    </div>
  );
}

// ── Xidmətlər: hamısında eyni və ya filial-filial ───────────

function ServicesTab({ brand }: { brand: Brand }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const query = useQuery({ queryKey: bk.services(brand.id), queryFn: () => brandApi.services(brand.id) });
  const [editing, setEditing] = useState<BrandService | 'new' | null>(null);
  const [search, setSearch] = useState('');

  const remove = useMutation({
    mutationFn: (s: BrandService) => brandApi.deleteService(brand.id, s.id),
    onSuccess: () => {
      toast.success(t('brServiceRemoved'));
      refresh(brand.id);
    },
    onError: (e) => toast.error(brandError(e)),
  });

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data ?? []).filter((s) => !q || (s.name ?? '').toLowerCase().includes(q) || (s.category_name ?? '').toLowerCase().includes(q));
  }, [query.data, search]);

  if (query.isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (query.isError) return <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />;

  const priceText = (s: BrandService) =>
    s.price != null
      ? money(s.price)
      : s.price_from != null && s.price_to != null && s.price_from !== s.price_to
        ? `${money(s.price_from)} – ${money(s.price_to)}`
        : s.price_from != null
          ? money(s.price_from)
          : '—';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          aria-label={t('search')}
          placeholder={t('search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          containerClassName="min-w-0 flex-1 sm:max-w-xs"
          className="h-10"
        />
        <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          {t('brNewService')}
        </Button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Scissors} title={t('noServicesYet')} />
      ) : (
        <Card className="divide-y divide-divider">
          {list.map((s) => (
            <div key={s.id} className="flex items-start gap-3 p-4">
              <Avatar src={s.image_url} name={s.name ?? ''} size={44} rounded="xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-strong">{s.name}</p>
                <p className="truncate text-[12.5px] text-subtle">
                  {[s.category_name, s.duration_minutes != null ? t('brMinutes', { count: s.duration_minutes }) : null].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Pill tone={s.mode === 'same' ? 'primary' : 'purple'}>{s.mode === 'same' ? t('brModeSame') : t('brModePerBranch')}</Pill>
                  {s.branches.map((b) => (
                    <Pill key={b.venue_id} tone={b.is_active ? 'info' : 'neutral'}>
                      {(b.label || brand.branches.find((x) => x.venue_id === b.venue_id)?.name || `#${b.venue_id}`) +
                        (s.mode === 'per_branch' ? ` · ${money(b.price)}` : '')}
                    </Pill>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="text-[14px] font-semibold text-strong tabular">{priceText(s)}</span>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={t('edit')} onClick={() => setEditing(s)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t('delete')}
                    onClick={async () => {
                      const ok = await confirm({
                        title: t('brDeleteServiceTitle'),
                        message: t('brDeleteServiceBody', { count: s.branches.length }),
                        confirmLabel: t('delete'),
                        tone: 'danger',
                      });
                      if (ok) remove.mutate(s);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
      {editing && (
        <BrandServiceModal
          brand={brand}
          service={editing === 'new' ? null : editing}
          open
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
