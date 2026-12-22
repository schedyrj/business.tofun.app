'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, BookOpen, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { BranchPicker } from '@/components/brand/pickers';
import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { useDiningError } from '@/components/dining/shared';
import { Page } from '@/components/shell/page';
import { Button, IconButton } from '@/components/ui/button';
import { Avatar, Card, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui/display';
import { Input, Select, Switch, Textarea } from '@/components/ui/field';
import { ImageUpload } from '@/components/ui/image-upload';
import { Modal, useConfirm } from '@/components/ui/modal';
import { menuApi, type DiningMenu, type MenuItem, type MenuSection } from '@/lib/api/dining';
import { money } from '@/lib/format';
import { useActiveBrand } from '@/lib/hooks/brands';
import { dqk } from '@/lib/hooks/dining';
import { useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * MENYU (S6) — məcburi deyil. Restoran açarı yandırana qədər müştəri heç nə
 * görmür. Bölmələr, yeməklər (şəkil, qiymət, nişanlar), "bitib".
 */
export default function MenuPage() {
  return (
    <RestaurantOnly>
      <MenuEditor />
    </RestaurantOnly>
  );
}

function useTagLabel() {
  const { t } = useI18n();
  return (tag: string) => {
    const key = `dnMenuTag_${tag}`;
    const text = t(key as MessageKey);
    return text === key ? tag : text;
  };
}

function MenuEditor() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorText = useDiningError();
  const { can } = useAccess();
  const canEdit = can('settings.manage');
  const query = useQuery({ queryKey: dqk.menu(venueId), queryFn: () => menuApi.get(venueId), enabled: venueId > 0 });
  const [sectionEdit, setSectionEdit] = useState<MenuSection | 'new' | null>(null);
  const [itemEdit, setItemEdit] = useState<{ item: MenuItem | null; sectionId: number } | null>(null);
  const [copying, setCopying] = useState(false);
  const { brand, branches, several } = useActiveBrand();
  const tagLabel = useTagLabel();

  const apply = (data: DiningMenu) => client.setQueryData(dqk.menu(venueId), data);
  const run = useMutation({
    mutationFn: (fn: () => Promise<DiningMenu>) => fn(),
    onSuccess: apply,
    onError: (e) => toast.error(errorText(e)),
  });

  const move = <T extends { id: number }>(list: T[], index: number, dir: -1 | 1) => {
    const ids = list.map((x) => x.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return null;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    return ids;
  };

  const menu = query.data;

  return (
    <Page
      title={t('dnMenu')}
      subtitle={t('dnMenuHint')}
      width="narrow"
      actions={
        canEdit && menu ? (
          <>
            {several && brand && (
              <Button variant="outline" icon={<Copy className="size-4" />} onClick={() => setCopying(true)}>
                {t('dnMenuCopy')}
              </Button>
            )}
            <Button icon={<Plus className="size-4" />} onClick={() => setSectionEdit('new')}>
              {t('dnMenuAddSection')}
            </Button>
          </>
        ) : null
      }
    >
      {query.isLoading ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : query.isError || !menu ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : (
        <div className="space-y-4">
          <Card className="flex items-center justify-between gap-4 p-4 sm:p-5">
            <div>
              <p className="text-[14px] font-semibold text-strong">{t('dnMenuEnabled')}</p>
              <p className="text-[12.5px] text-subtle">{t('dnMenuEnabledHint')}</p>
            </div>
            <Switch
              checked={menu.enabled}
              disabled={!canEdit || run.isPending}
              onChange={(v) => run.mutate(() => menuApi.setEnabled(venueId, v))}
            />
          </Card>

          {menu.sections.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t('dnMenuEmpty')}
              action={canEdit ? <Button onClick={() => setSectionEdit('new')}>{t('dnMenuAddSection')}</Button> : undefined}
            />
          ) : (
            menu.sections.map((section, si) => (
              <Card key={section.id} className="overflow-hidden">
                <div className="flex items-center gap-2 border-b border-divider px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-strong">
                      {section.name}
                      {!section.is_active && (
                        <Pill tone="neutral" className="ml-2">
                          {t('dnMenuHidden')}
                        </Pill>
                      )}
                    </p>
                    {section.description && <p className="truncate text-[12.5px] text-subtle">{section.description}</p>}
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <IconButton
                        label="↑"
                        disabled={si === 0}
                        onClick={() => {
                          const ids = move(menu.sections, si, -1);
                          if (ids) run.mutate(() => menuApi.orderSections(venueId, ids));
                        }}
                      >
                        <ArrowUp className="size-4" />
                      </IconButton>
                      <IconButton
                        label="↓"
                        disabled={si === menu.sections.length - 1}
                        onClick={() => {
                          const ids = move(menu.sections, si, 1);
                          if (ids) run.mutate(() => menuApi.orderSections(venueId, ids));
                        }}
                      >
                        <ArrowDown className="size-4" />
                      </IconButton>
                      <IconButton label={t('edit')} onClick={() => setSectionEdit(section)}>
                        <Pencil className="size-4" />
                      </IconButton>
                      <IconButton
                        label={t('delete')}
                        onClick={async () => {
                          const ok = await confirm({
                            title: t('dnMenuDeleteSection'),
                            message: t('dnMenuDeleteSectionBody', { count: section.items.length }),
                            confirmLabel: t('delete'),
                            tone: 'danger',
                          });
                          if (ok) run.mutate(() => menuApi.deleteSection(venueId, section.id));
                        }}
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                    </div>
                  )}
                </div>
                <ul className="divide-y divide-divider">
                  {section.items.map((item, ii) => (
                    <li key={item.id} className={cn('flex items-start gap-3 px-4 py-3 sm:px-5', !item.is_active && 'opacity-60')}>
                      <Avatar src={item.photo_url} name={item.name} size={52} rounded="xl" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold text-strong">{item.name}</p>
                        {item.description && <p className="line-clamp-2 text-[12.5px] text-subtle">{item.description}</p>}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {item.price != null && <span className="text-[13.5px] font-semibold text-strong tabular">{money(item.price)}</span>}
                          {item.tags.map((tag) => (
                            <Pill key={tag} tone="info">
                              {tagLabel(tag)}
                            </Pill>
                          ))}
                          {!item.is_available && <Pill tone="danger">{t('dnMenuSoldOut')}</Pill>}
                          {!item.is_active && <Pill tone="neutral">{t('dnMenuHidden')}</Pill>}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <label className="flex items-center gap-2 text-[12px] text-subtle">
                          {item.is_available ? t('dnMenuAvailable') : t('dnMenuSoldOut')}
                          <Switch
                            checked={item.is_available}
                            disabled={run.isPending}
                            onChange={(v) => run.mutate(() => menuApi.setAvailable(venueId, item.id, v))}
                          />
                        </label>
                        {canEdit && (
                          <div className="flex items-center gap-0.5">
                            <IconButton
                              label="↑"
                              disabled={ii === 0}
                              onClick={() => {
                                const ids = move(section.items, ii, -1);
                                if (ids) run.mutate(() => menuApi.orderItems(venueId, section.id, ids));
                              }}
                            >
                              <ArrowUp className="size-3.5" />
                            </IconButton>
                            <IconButton
                              label="↓"
                              disabled={ii === section.items.length - 1}
                              onClick={() => {
                                const ids = move(section.items, ii, 1);
                                if (ids) run.mutate(() => menuApi.orderItems(venueId, section.id, ids));
                              }}
                            >
                              <ArrowDown className="size-3.5" />
                            </IconButton>
                            <IconButton label={t('edit')} onClick={() => setItemEdit({ item, sectionId: section.id })}>
                              <Pencil className="size-3.5" />
                            </IconButton>
                            <IconButton
                              label={t('delete')}
                              onClick={async () => {
                                const ok = await confirm({
                                  title: t('dnMenuDeleteItem'),
                                  confirmLabel: t('delete'),
                                  tone: 'danger',
                                });
                                if (ok) run.mutate(() => menuApi.deleteItem(venueId, item.id));
                              }}
                            >
                              <Trash2 className="size-3.5" />
                            </IconButton>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <div className="border-t border-divider px-4 py-3 sm:px-5">
                    <Button size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setItemEdit({ item: null, sectionId: section.id })}>
                      {t('dnMenuAddItem')}
                    </Button>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {sectionEdit && (
        <SectionModal
          venueId={venueId}
          section={sectionEdit === 'new' ? null : sectionEdit}
          onClose={() => setSectionEdit(null)}
          onSaved={apply}
        />
      )}
      {itemEdit && menu && (
        <ItemModal
          venueId={venueId}
          menu={menu}
          item={itemEdit.item}
          sectionId={itemEdit.sectionId}
          onClose={() => setItemEdit(null)}
          onSaved={apply}
        />
      )}
      {copying && brand && (
        <CopyModal venueId={venueId} branches={branches.filter((b) => b.venue_id !== venueId)} onClose={() => setCopying(false)} />
      )}
    </Page>
  );
}

function SectionModal({
  venueId,
  section,
  onClose,
  onSaved,
}: {
  venueId: number;
  section: MenuSection | null;
  onClose: () => void;
  onSaved: (m: DiningMenu) => void;
}) {
  const { t } = useI18n();
  const errorText = useDiningError();
  const [name, setName] = useState(section?.name ?? '');
  const [description, setDescription] = useState(section?.description ?? '');
  const [active, setActive] = useState(section?.is_active ?? true);

  const save = useMutation({
    mutationFn: () =>
      section
        ? menuApi.updateSection(venueId, section.id, { name: name.trim(), description: description.trim() || null, is_active: active })
        : menuApi.addSection(venueId, { name: name.trim(), description: description.trim() || null }),
    onSuccess: (m) => {
      onSaved(m);
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={section ? t('edit') : t('dnMenuAddSection')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={save.isPending} disabled={name.trim().length < 1} onClick={() => save.mutate()}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label={t('dnMenuSectionName')} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('dnMenuSectionNameHint')} maxLength={120} />
        <Textarea label={t('description')} optionalLabel={t('optional')} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={500} />
        {section && (
          <div className="flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
            <span className="text-[14px] text-strong">{t('dnMenuVisible')}</span>
            <Switch checked={active} onChange={setActive} />
          </div>
        )}
      </div>
    </Modal>
  );
}

function ItemModal({
  venueId,
  menu,
  item,
  sectionId,
  onClose,
  onSaved,
}: {
  venueId: number;
  menu: DiningMenu;
  item: MenuItem | null;
  sectionId: number;
  onClose: () => void;
  onSaved: (m: DiningMenu) => void;
}) {
  const { t } = useI18n();
  const errorText = useDiningError();
  const tagLabel = useTagLabel();
  const [section, setSection] = useState(item?.section_id ?? sectionId);
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : '');
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [available, setAvailable] = useState(item?.is_available ?? true);
  const [active, setActive] = useState(item?.is_active ?? true);
  const [photo, setPhoto] = useState<{ url: string | null; path: string | null | undefined }>({ url: item?.photo_url ?? null, path: undefined });
  const parsed = price.trim() === '' ? null : Number(price.replace(',', '.'));

  const save = useMutation({
    mutationFn: () => {
      const body = {
        section_id: section,
        name: name.trim(),
        description: description.trim() || null,
        price: parsed,
        tags,
        is_available: available,
        is_active: active,
        ...(photo.path !== undefined ? { photo_url: photo.path } : {}),
      };
      return item ? menuApi.updateItem(venueId, item.id, body) : menuApi.addItem(venueId, body);
    },
    onSuccess: (m) => {
      onSaved(m);
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={item ? t('edit') : t('dnMenuAddItem')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            loading={save.isPending}
            disabled={name.trim().length < 1 || (parsed != null && Number.isNaN(parsed))}
            onClick={() => save.mutate()}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <ImageUpload value={photo.url} onChange={(m) => setPhoto({ url: m.url, path: m.path })} collection="menu_photo" venueId={venueId} />
          <div className="min-w-0 flex-1 space-y-4">
            <Input label={t('dnMenuItemName')} value={name} onChange={(e) => setName(e.target.value)} maxLength={160} />
            <Input
              label={t('price')}
              optionalLabel={t('optional')}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              trailing={<span className="text-[12.5px] text-subtle">₼</span>}
            />
          </div>
        </div>
        <Select label={t('dnMenuSection')} value={section} onChange={(e) => setSection(Number(e.target.value))}>
          {menu.sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Textarea label={t('description')} optionalLabel={t('optional')} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} />
        <div>
          <p className="mb-2 text-[13px] font-medium text-strong">{t('dnMenuTags')}</p>
          <div className="flex flex-wrap gap-2">
            {menu.tags.map((tag) => {
              const on = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])}
                  className={cn(
                    'h-8 rounded-full border px-3 text-[12.5px] font-medium transition',
                    on ? 'border-inverse bg-inverse text-on-inverse' : 'border-border bg-card text-muted hover:text-strong',
                  )}
                >
                  {tagLabel(tag)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
            <span className="text-[13.5px] text-strong">{t('dnMenuAvailable')}</span>
            <Switch checked={available} onChange={setAvailable} />
          </div>
          <div className="flex items-center justify-between rounded-[12px] bg-tile px-4 py-3">
            <span className="text-[13.5px] text-strong">{t('dnMenuVisible')}</span>
            <Switch checked={active} onChange={setActive} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CopyModal({
  venueId,
  branches,
  onClose,
}: {
  venueId: number;
  branches: { venue_id: number; label: string | null; name?: string | null; address?: string | null }[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  const errorText = useDiningError();
  const [ids, setIds] = useState<number[]>([]);

  const save = useMutation({
    mutationFn: () => menuApi.copy(venueId, ids),
    onSuccess: () => {
      toast.success(t('dnMenuCopied'));
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('dnMenuCopy')}
      description={t('dnMenuCopyHint')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={save.isPending} disabled={ids.length === 0} onClick={() => save.mutate()}>
            {t('dnMenuCopy')}
          </Button>
        </>
      }
    >
      <BranchPicker branches={branches} value={ids} onChange={setIds} />
    </Modal>
  );
}
