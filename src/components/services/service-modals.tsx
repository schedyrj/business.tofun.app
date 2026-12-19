'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Chips } from '@/components/ui/display';
import { Input, Select, Switch, Textarea } from '@/components/ui/field';
import { ImageUpload } from '@/components/ui/image-upload';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { catalogApi, globalCategoriesApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Service, ServiceCategory, ServiceGender } from '@/lib/types';

const DURATIONS = [15, 30, 45, 60, 90, 120];

export function ServiceModal({
  open,
  onClose,
  service,
  categories,
  defaultCategoryId,
}: {
  open: boolean;
  onClose: () => void;
  service: Service | null;
  categories: ServiceCategory[];
  defaultCategoryId?: number | null;
}) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('30');
  const [gender, setGender] = useState<ServiceGender>(0);
  const [active, setActive] = useState(true);
  const [image, setImage] = useState<{ url: string | null; path: string | null | undefined }>({ url: null, path: undefined });
  const [submitted, setSubmitted] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setName(service?.name ?? '');
    setDescription(service?.description ?? '');
    setCategoryId(String(service?.service_category_id ?? defaultCategoryId ?? categories[0]?.id ?? ''));
    setPrice(service ? String(service.price) : '');
    setDuration(String(service?.duration_minutes ?? 30));
    setGender(service?.gender ?? 0);
    setActive(service?.is_active ?? true);
    setImage({ url: service?.image_url ?? null, path: undefined });
    setSubmitted(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, service, defaultCategoryId, categories]);

  const priceValue = Number(price.replace(',', '.'));
  const durationValue = Number(duration);
  const errors = {
    name: name.trim().length < 2 ? t('serviceNameHint') : null,
    price: !(priceValue >= 0) || price === '' ? t('priceHint') : null,
    duration: !(durationValue >= 5 && durationValue <= 720) ? t('requiredField') : null,
    category: !categoryId ? t('requiredField') : null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        venue_id: venueId,
        name: name.trim(),
        description: description.trim() || null,
        price: Math.round(priceValue * 100) / 100,
        currency: 'AZN',
        duration_minutes: durationValue,
        gender,
        service_category_id: Number(categoryId),
        is_active: active,
        ...(image.path !== undefined ? { image_url: image.path } : {}),
      };
      return service ? catalogApi.updateService(service.id, body) : catalogApi.createService(body);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: qk.services(venueId) });
      client.invalidateQueries({ queryKey: qk.categories(venueId) });
      toast.success(service ? t('serviceUpdated') : t('serviceCreated'));
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (valid) save.mutate();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title={service ? t('editService') : t('createService')}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" form="service-form" loading={save.isPending}>
              {service ? t('saveChanges') : t('createService')}
            </Button>
          </>
        }
      >
        <form id="service-form" onSubmit={submit} className="space-y-4" noValidate>
          <ImageUpload
            value={image.url}
            onChange={(m) => setImage({ url: m.url, path: m.path })}
            collection="service_photo"
            venueId={venueId}
          />
          <Input
            label={t('serviceName')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('serviceNameHint')}
            error={submitted ? errors.name : null}
            maxLength={120}
          />
          <div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  label={t('category')}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  error={submitted ? errors.category : null}
                >
                  <option value="" disabled>
                    {t('category')}
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button variant="outline" className="mb-[1px] h-11" onClick={() => setCategoryOpen(true)}>
                {t('addCategory')}
              </Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('price')}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ''))}
              leading={<span className="text-[14px]">₼</span>}
              placeholder="0.00"
              error={submitted ? errors.price : null}
            />
            <Input
              label={t('duration')}
              type="number"
              min={5}
              max={720}
              step={5}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              trailing={<span className="pr-1 text-[13px] text-subtle">min</span>}
              error={submitted ? errors.duration : null}
            />
          </div>
          <Chips
            value={Number(duration)}
            onChange={(v) => setDuration(String(v))}
            options={DURATIONS.map((d) => ({ value: d, label: t('minutesShort', { count: d }) }))}
          />
          <div>
            <p className="mb-2 text-[13px] font-medium text-strong">{t('serviceAudience')}</p>
            <Chips<ServiceGender>
              value={gender}
              onChange={setGender}
              options={[
                { value: 0, label: t('audienceAll') },
                { value: 1, label: t('audienceMale') },
                { value: 2, label: t('audienceFemale') },
              ]}
            />
          </div>
          <Textarea
            label={t('description')}
            optionalLabel={t('optional')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('descriptionHint')}
            rows={3}
            maxLength={1000}
          />
          <div className="flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
            <span className="text-[14px] font-medium text-strong">{t('statusActive')}</span>
            <Switch checked={active} onChange={setActive} label={t('statusActive')} />
          </div>
        </form>
      </Modal>
      <CategoryModal
        open={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        category={null}
        onSaved={(c) => setCategoryId(String(c.id))}
      />
    </>
  );
}

export function CategoryModal({
  open,
  onClose,
  category,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  category: ServiceCategory | null;
  onSaved?: (category: ServiceCategory) => void;
}) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [name, setName] = useState('');
  const [globalId, setGlobalId] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const globals = useQuery({ queryKey: qk.globalCategories, queryFn: globalCategoriesApi.list, enabled: open, staleTime: 10 * 60_000 });

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setName(category?.name ?? '');
    setGlobalId(category?.global_service_category_id ? String(category.global_service_category_id) : '');
    setSubmitted(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, category]);

  const nameError = name.trim().length < 2 ? t('categoryNameTooShort') : null;
  // ToFun taksonomiyası olmadan kateqoriya yaratmaq olmaz — müştəri axtarışı onunla işləyir.
  const globalError = !globalId ? t('globalCategoryRequiredError') : null;

  const save = useMutation({
    mutationFn: () =>
      category
        ? catalogApi.updateCategory(category.id, { name: name.trim(), global_service_category_id: Number(globalId) })
        : catalogApi.createCategory({ venue_id: venueId, name: name.trim(), global_service_category_id: Number(globalId) }),
    onSuccess: (saved) => {
      client.invalidateQueries({ queryKey: qk.categories(venueId) });
      client.invalidateQueries({ queryKey: qk.services(venueId) });
      toast.success(category ? t('categoryUpdated') : t('categoryCreated'));
      onSaved?.(saved);
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'GLOBAL_CATEGORY_INVALID') {
        toast.error(t('globalCategoryInvalidError'));
        globals.refetch();
        return;
      }
      toast.error(errorMessage(error));
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={category ? t('editCategory') : t('createCategory')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              setSubmitted(true);
              if (!nameError && !globalError) save.mutate();
            }}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label={t('category')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('categoryNameHint')}
          error={submitted ? nameError : null}
          maxLength={80}
        />
        <Select
          label={t('globalCategory')}
          value={globalId}
          onChange={(e) => setGlobalId(e.target.value)}
          error={submitted ? globalError : null}
          disabled={globals.isLoading}
          hint={globals.isError ? t('globalCategoryUnavailableHint') : undefined}
        >
          <option value="" disabled>
            {globals.isLoading ? t('categoriesLoading') : t('globalCategory')}
          </option>
          {globals.data?.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      </div>
    </Modal>
  );
}
