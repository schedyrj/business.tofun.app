'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { LocationField, type GeoPoint } from '@/components/brand/map-picker';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { Input, Switch, Textarea } from '@/components/ui/field';
import { ImageUpload, useUpload } from '@/components/ui/image-upload';
import { useConfirm } from '@/components/ui/modal';
import { globalCategoriesApi, venueApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Venue } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function VenueProfilePage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const query = useQuery({ queryKey: qk.venue(venueId), queryFn: () => venueApi.get(venueId) });

  return (
    <Page back="/settings" title={t('businessProfile')} subtitle={t('businessProfileSubtitle')} width="narrow">
      {query.isLoading ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : query.isError || !query.data ? (
        <ErrorState title={t('venueNotLoaded')} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-5">
          <ProfileForm venue={query.data} />
          <Gallery />
          <Categories />
        </div>
      )}
    </Page>
  );
}

function ProfileForm({ venue }: { venue: Venue }) {
  const { t } = useI18n();
  const venueId = venue.id;
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const initial = {
    name: venue.name ?? '',
    legal_name: venue.legal_name ?? '',
    description: venue.description ?? '',
    phone: venue.phone ?? '',
    email: venue.email ?? '',
    address: venue.address ?? '',
    is_active: venue.is_active ?? true,
  };
  const [form, setForm] = useState(initial);
  const [logo, setLogo] = useState<{ url: string | null; path: string | null | undefined }>({ url: venue.logo_url ?? null, path: undefined });
  // XƏRİTƏDƏKİ YER (S1): müştəri filialı xəritədə buradan tapır.
  const initialPoint: GeoPoint | null =
    venue.latitude != null && venue.longitude != null ? { lat: Number(venue.latitude), lng: Number(venue.longitude) } : null;
  const [point, setPoint] = useState<GeoPoint | null>(initialPoint);
  const pointChanged = point !== null && (point.lat !== initialPoint?.lat || point.lng !== initialPoint?.lng);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial) || logo.path !== undefined || pointChanged;

  const save = useMutation({
    mutationFn: () =>
      venueApi.update(venueId, {
        name: form.name.trim(),
        legal_name: form.legal_name.trim() || null,
        description: form.description.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        is_active: form.is_active,
        ...(logo.path !== undefined ? { logo_url: logo.path } : {}),
        ...(pointChanged && point ? { latitude: point.lat, longitude: point.lng } : {}),
      }),
    onSuccess: (data) => {
      toast.success(t('changesSaved'));
      client.setQueryData(qk.venue(venueId), data);
      client.invalidateQueries({ queryKey: qk.venues });
      setLogo((l) => ({ ...l, path: undefined }));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <Card className="overflow-hidden">
      <div className="space-y-4 p-5 sm:p-6">
        <div>
          <p className="mb-1 text-[13px] font-medium text-strong">{t('logo')}</p>
          <p className="mb-3 text-[12.5px] text-subtle">{t('logoHint')}</p>
          <ImageUpload value={logo.url} onChange={(m) => setLogo({ url: m.url, path: m.path })} collection="venue_logo" venueId={venueId} />
        </div>
        <Input label={t('businessName')} value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} />
        <Input label={t('webLegalName')} optionalLabel={t('optional')} value={form.legal_name} onChange={(e) => set({ legal_name: e.target.value })} />
        <Textarea label={t('aboutBusiness')} value={form.description} onChange={(e) => set({ description: e.target.value })} rows={4} maxLength={2000} />
        <div className="pt-2">
          <p className="text-[14px] font-semibold text-strong">{t('webContactInfo')}</p>
          <p className="mt-0.5 mb-3 text-[12.5px] text-subtle">{t('venueContactHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('phone')} type="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
            <Input label={t('email')} type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} />
          </div>
          <div className="mt-4">
            <LocationField
              address={form.address}
              onAddress={(address) => set({ address })}
              point={point}
              onPoint={setPoint}
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-[12px] bg-tile px-4 py-3">
          <div>
            <p className="text-[14px] font-medium text-strong">{t('webVenueVisible')}</p>
            <p className="text-[12.5px] text-subtle">{t('webVenueVisibleHint')}</p>
          </div>
          <Switch checked={form.is_active} onChange={(v) => set({ is_active: v })} />
        </div>
      </div>
      <div className="flex justify-end border-t border-divider bg-tile/50 px-5 py-4 sm:px-6">
        <Button loading={save.isPending} disabled={!dirty || form.name.trim().length < 2} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
  );
}

function Gallery() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const input = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useUpload('venue_photo', venueId);
  const query = useQuery({ queryKey: qk.photos(venueId), queryFn: () => venueApi.photos(venueId) });
  const [busy, setBusy] = useState<number | null>(null);

  const refresh = () => {
    client.invalidateQueries({ queryKey: qk.photos(venueId) });
    client.invalidateQueries({ queryKey: qk.venues });
  };

  // Ardıcıl yükləmə: `/storage/upload` dəqiqədə 60 sorğu ilə məhdudlaşdırılıb.
  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      const media = await upload(file);
      if (!media) continue;
      try {
        await venueApi.addPhoto(venueId, media.path);
      } catch (error) {
        toast.error(errorMessage(error));
      }
    }
    refresh();
  };

  const act = async (id: number, fn: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await fn();
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const photos = query.data?.photos ?? [];

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[14px] font-semibold text-strong">{t('webGallery')}</p>
        <Button size="sm" variant="outline" icon={<ImagePlus className="size-4" />} loading={uploading} onClick={() => input.current?.click()}>
          {t('addPhoto')}
        </Button>
      </div>
      <p className="mb-4 text-[12.5px] text-subtle">{t('webGalleryHint', { count: query.data?.minimum ?? 3 })}</p>
      {query.isLoading ? (
        <Skeleton className="h-32" />
      ) : query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} className="py-6" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <div key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-[12px] bg-tile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={p.caption ?? ''} className="size-full object-cover" loading="lazy" />
              {p.is_cover && (
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-overlay px-2 py-0.5 text-[11px] font-semibold text-white">
                  <Star className="size-3 fill-current" />
                  {t('webCover')}
                </span>
              )}
              <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                {!p.is_cover && (
                  <button
                    type="button"
                    onClick={() => act(p.id, () => venueApi.setCover(venueId, p.id))}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-card/95 px-2.5 text-[12px] font-semibold text-strong shadow"
                  >
                    <Check className="size-3.5" />
                    {t('webMakeCover')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({ title: t('delete'), confirmLabel: t('delete') });
                    if (ok) act(p.id, () => venueApi.deletePhoto(venueId, p.id));
                  }}
                  className="flex size-8 items-center justify-center rounded-lg bg-card/95 text-red shadow"
                  aria-label={t('delete')}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {busy === p.id && (
                <span className="absolute inset-0 flex items-center justify-center bg-overlay text-white">
                  <Loader2 className="size-5 animate-spin" />
                </span>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 border-dashed border-border text-[12.5px] font-medium text-subtle transition hover:border-primary hover:text-primary"
          >
            {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
            {t('addPhoto')}
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </Card>
  );
}

function Categories() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const all = useQuery({ queryKey: qk.globalCategories, queryFn: globalCategoriesApi.list, staleTime: 10 * 60_000 });
  const mine = useQuery({ queryKey: qk.venueCategories(venueId), queryFn: () => venueApi.categories(venueId) });
  const [selected, setSelected] = useState<number[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (mine.data) setSelected(mine.data.map((c) => c.id));
  }, [mine.data]);

  const save = useMutation({
    mutationFn: () => venueApi.setCategories(venueId, selected!),
    onSuccess: (data) => {
      toast.success(t('changesSaved'));
      client.setQueryData(qk.venueCategories(venueId), data);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const dirty =
    !!selected && !!mine.data && JSON.stringify([...selected].sort()) !== JSON.stringify(mine.data.map((c) => c.id).sort());

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[14px] font-semibold text-strong">{t('webTofunCategories')}</p>
      <p className="mt-0.5 mb-4 text-[12.5px] text-subtle">{t('webTofunCategoriesHint')}</p>
      {all.isLoading || mine.isLoading || !selected ? (
        all.isError || mine.isError ? (
          <ErrorState title={t('categoriesNotLoaded')} onRetry={() => (all.refetch(), mine.refetch())} className="py-6" />
        ) : (
          <Skeleton className="h-20" />
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {all.data!.map((c) => {
              const on = selected.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(on ? selected.filter((id) => id !== c.id) : [...selected, c.id])}
                  className={cn(
                    'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition',
                    on ? 'border-inverse bg-inverse text-on-inverse' : 'border-border bg-card text-muted hover:border-subtle hover:text-strong',
                  )}
                >
                  {on && <Check className="size-3.5" />}
                  {c.name}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex justify-end">
            <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
              {t('saveChanges')}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
