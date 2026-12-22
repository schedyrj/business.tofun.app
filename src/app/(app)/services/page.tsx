'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eye, EyeOff, FolderOpen, MoreHorizontal, Pencil, Plus, Scissors, Trash2, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { CategoryModal, ServiceModal } from '@/components/services/service-modals';
import { Page } from '@/components/shell/page';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Pill, Segmented, Skeleton } from '@/components/ui/display';
import { SearchInput } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/modal';
import { catalogApi } from '@/lib/api/endpoints';
import { money } from '@/lib/format';
import { useActiveBrand } from '@/lib/hooks/brands';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Service, ServiceCategory } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function ServicesPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'inactive'>('active');
  const [categoryId, setCategoryId] = useState<number | 'all'>('all');
  const [editing, setEditing] = useState<Service | null>(null);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [categoryEdit, setCategoryEdit] = useState<ServiceCategory | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);

  const services = useQuery({ queryKey: qk.services(venueId), queryFn: () => catalogApi.services(venueId) });
  const categories = useQuery({ queryKey: qk.categories(venueId), queryFn: () => catalogApi.categories(venueId) });

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (services.data ?? []).filter(
      (s) =>
        s.is_active === (tab === 'active') &&
        (categoryId === 'all' || s.service_category_id === categoryId) &&
        (!q || s.name.toLowerCase().includes(q) || s.category_name?.toLowerCase().includes(q)),
    );
  }, [services.data, search, tab, categoryId]);

  const counts = useMemo(() => {
    const all = services.data ?? [];
    return { active: all.filter((s) => s.is_active).length, inactive: all.filter((s) => !s.is_active).length };
  }, [services.data]);

  const filtering = !!search.trim() || categoryId !== 'all' || tab === 'inactive';
  // Bir neçə filial varsa (S2): xidməti hamısına birdən vermək "Biznesim"-dədir.
  const { brand, several } = useActiveBrand();

  const openService = (service: Service | null) => {
    setEditing(service);
    setServiceOpen(true);
  };

  return (
    <Page
      width="wide"
      title={t('services')}
      subtitle={services.data ? t('servicesCountShort', { count: services.data.length }) : undefined}
      actions={
        <>
          <Button
            variant="outline"
            icon={<FolderOpen className="size-4" />}
            onClick={() => {
              setCategoryEdit(null);
              setCategoryOpen(true);
            }}
          >
            {t('addCategory')}
          </Button>
          <Button icon={<Plus className="size-4" />} onClick={() => openService(null)} disabled={!categories.data}>
            {t('addService')}
          </Button>
        </>
      }
    >
      {several && brand && (
        <div className="mb-5 flex flex-col gap-3 rounded-[14px] bg-info-soft px-4 py-3 text-on-info-soft sm:flex-row sm:items-center">
          <p className="flex-1 text-[13px]">{t('brServicesBranchNote')}</p>
          <ButtonLink href={`/business/${brand.id}`} size="sm" variant="outline">
            {t('brAllBranchesServices')}
          </ButtonLink>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside>
          <Card className="p-2 lg:sticky lg:top-6">
            <p className="px-3 pt-2 pb-2 text-[11.5px] font-medium tracking-wide text-subtle uppercase">{t('categories')}</p>
            {categories.isLoading ? (
              <div className="space-y-1.5 p-1">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-9" />
                ))}
              </div>
            ) : categories.isError ? (
              <ErrorState className="py-6" title={t('categoriesNotLoaded')} onRetry={() => categories.refetch()} />
            ) : (
              <ul className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col">
                <CategoryRow
                  label={t('filterAll')}
                  count={services.data?.length}
                  active={categoryId === 'all'}
                  onClick={() => setCategoryId('all')}
                />
                {categories.data!.map((c) => (
                  <CategoryRow
                    key={c.id}
                    label={c.name}
                    count={c.service_count}
                    active={categoryId === c.id}
                    warn={c.needs_global_category}
                    onClick={() => setCategoryId(c.id)}
                    onEdit={() => {
                      setCategoryEdit(c);
                      setCategoryOpen(true);
                    }}
                  />
                ))}
                {categories.data!.length === 0 && (
                  <li className="px-3 py-4 text-[13px] text-subtle">{t('noCategoriesYet')}</li>
                )}
              </ul>
            )}
          </Card>
        </aside>

        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder={t('searchServices')} className="flex-1" />
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'active', label: t('tabActive'), count: counts.active },
                { value: 'inactive', label: t('tabInactive'), count: counts.inactive },
              ]}
            />
          </div>

          {services.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[112px] rounded-2xl" />
              ))}
            </div>
          ) : services.isError ? (
            <ErrorState title={t('servicesNotLoaded')} onRetry={() => services.refetch()} />
          ) : list.length === 0 ? (
            filtering ? (
              <EmptyState icon={Scissors} title={t('noServicesFound')} subtitle={t('noMatchesHint')} />
            ) : (
              <EmptyState
                icon={Scissors}
                title={t('noServicesYet')}
                action={
                  <Button icon={<Plus className="size-4" />} onClick={() => openService(null)}>
                    {t('addService')}
                  </Button>
                }
              />
            )
          ) : (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {list.map((s) => (
                <ServiceCard key={s.id} service={s} onEdit={() => openService(s)} />
              ))}
            </div>
          )}
        </section>
      </div>

      <ServiceModal
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        service={editing}
        categories={categories.data ?? []}
        defaultCategoryId={categoryId === 'all' ? null : categoryId}
      />
      <CategoryModal open={categoryOpen} onClose={() => setCategoryOpen(false)} category={categoryEdit} />
    </Page>
  );
}

function CategoryRow({
  label,
  count,
  active,
  warn,
  onClick,
  onEdit,
}: {
  label: string;
  count?: number;
  active: boolean;
  warn?: boolean;
  onClick: () => void;
  onEdit?: () => void;
}) {
  return (
    <li className="group relative shrink-0">
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'flex h-9 w-full items-center gap-2 rounded-[10px] px-3 text-left text-[13.5px] font-medium whitespace-nowrap transition',
          active ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-tile hover:text-strong',
          onEdit && 'lg:pr-9',
        )}
      >
        {warn && <AlertTriangle className="size-3.5 shrink-0 text-orange" />}
        <span className="flex-1 truncate">{label}</span>
        {count != null && <span className="text-[12px] tabular opacity-70">{count}</span>}
      </button>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="absolute top-1/2 right-1.5 hidden size-7 -translate-y-1/2 items-center justify-center rounded-lg text-subtle opacity-0 transition group-hover:opacity-100 hover:bg-card hover:text-strong lg:flex"
          aria-label="Edit"
        >
          <Pencil className="size-3.5" />
        </button>
      )}
    </li>
  );
}

function ServiceCard({ service: s, onEdit }: { service: Service; onEdit: () => void }) {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);

  const refresh = () => {
    client.invalidateQueries({ queryKey: qk.services(venueId) });
    client.invalidateQueries({ queryKey: qk.categories(venueId) });
  };

  const toggle = useMutation({
    mutationFn: () => catalogApi.updateService(s.id, { is_active: !s.is_active }),
    onSuccess: () => {
      refresh();
      toast.success(s.is_active ? t('serviceHidden') : t('serviceShown'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: () => catalogApi.deleteService(s.id),
    onSuccess: (r) => {
      refresh();
      toast.success(r?.archived ? t('serviceArchived') : t('serviceDeleted'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const askDelete = async () => {
    setMenu(false);
    const ok = await confirm({
      title: t('deleteServiceTitle'),
      message: t('deleteServiceBody', { name: s.name }),
      note: t('deleteServiceArchiveNote'),
      confirmLabel: t('delete'),
    });
    if (ok) remove.mutate();
  };

  return (
    <div
      className={cn(
        'group relative flex gap-3.5 rounded-2xl border border-divider bg-card p-3.5 shadow-button transition hover:shadow-pop',
        (toggle.isPending || remove.isPending) && 'opacity-60',
      )}
    >
      <button type="button" onClick={onEdit} className="absolute inset-0 rounded-2xl" aria-label={t('edit')} />
      <div className="relative size-[84px] shrink-0 overflow-hidden rounded-[12px] bg-tile">
        {s.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.image_url} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className="flex size-full items-center justify-center text-faint">
            <Scissors className="size-6" />
          </span>
        )}
      </div>
      <div className="pointer-events-none relative min-w-0 flex-1 py-0.5">
        <p className="truncate text-[14.5px] font-semibold text-strong">{s.name}</p>
        {s.category_name && <p className="truncate text-[12.5px] text-subtle">{s.category_name}</p>}
        <p className="mt-2 text-[13px] text-muted">
          {t('serviceMetaLine', { minutes: s.duration_minutes, price: money(s.price, intl) })}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {s.gender !== 0 && <Pill tone="info">{s.gender === 1 ? t('audienceMale') : t('audienceFemale')}</Pill>}
          {s.staff_count != null && (
            <Pill tone="neutral">
              <Users className="size-3" />
              {s.staff_count}
            </Pill>
          )}
        </div>
      </div>
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setMenu((v) => !v)}
          className="flex size-8 items-center justify-center rounded-lg text-subtle transition hover:bg-tile hover:text-strong"
          aria-label="Menu"
        >
          <MoreHorizontal className="size-[18px]" />
        </button>
        {menu && (
          <div className="absolute top-9 right-0 z-30 w-44 animate-pop-in overflow-hidden rounded-[12px] border border-border bg-card p-1 shadow-pop">
            <MenuItem
              icon={<Pencil className="size-4" />}
              label={t('edit')}
              onClick={() => {
                setMenu(false);
                onEdit();
              }}
            />
            <MenuItem
              icon={s.is_active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              label={s.is_active ? t('hide') : t('show')}
              onClick={() => {
                setMenu(false);
                toggle.mutate();
              }}
            />
            <MenuItem icon={<Trash2 className="size-4" />} label={t('delete')} danger onClick={askDelete} />
          </div>
        )}
      </div>
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-[13.5px] font-medium transition',
        danger ? 'text-red hover:bg-red-soft' : 'text-strong hover:bg-tile',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
