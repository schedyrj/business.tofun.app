'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { useDiningError, useRefreshDining } from '@/components/dining/shared';
import { SaveButton, SettingRow } from '@/components/settings/settings-form';
import { Page } from '@/components/shell/page';
import { Button, IconButton } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Segmented, Skeleton } from '@/components/ui/display';
import { Checkbox, Input, Select, Switch } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { floorSetupApi, type DiningArea, type FloorSetup, type UnitInput, type UnitShape } from '@/lib/api/dining';
import { dqk } from '@/lib/hooks/dining';
import { useVenueId } from '@/lib/hooks/venue';
import { useT, type MessageKey } from '@/lib/i18n/provider';

const SHAPES: { value: UnitShape; label: MessageKey }[] = [
  { value: 'square', label: 'dnShapeSquare' },
  { value: 'round', label: 'dnShapeRound' },
  { value: 'rect', label: 'dnShapeRect' },
  { value: 'bar', label: 'dnShapeBar' },
];

type Row = UnitInput & { key: string };

/**
 * Zalın qurulması: zonalar (kabinet / tətbiqdə satılır), hər zonanın masaları
 * və böyük qruplar üçün birləşən masalar. Masa siyahısı bir dəfəyə saxlanılır
 * (`PUT …/areas/{id}/layout`): göndərilməyən masa silinir — gələcək rezervi
 * olan masanı server silməyə qoymur.
 */
export default function DiningEditorPage() {
  return (
    <RestaurantOnly>
      <Editor />
    </RestaurantOnly>
  );
}

function Editor() {
  const t = useT();
  const venueId = useVenueId();
  const [areaId, setAreaId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  const query = useQuery({
    queryKey: dqk.floorSetup(venueId),
    queryFn: () => floorSetupApi.get(venueId),
    enabled: venueId > 0,
  });

  const areas = query.data?.areas ?? [];
  const area = areas.find((a) => a.id === areaId) ?? areas[0];

  return (
    <Page back="/dining/floor" title={t('dnFloorEditor')} subtitle={t('dnFloorEditorSubtitle')}>
      {query.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            {areas.length > 0 && (
              <Segmented
                value={area?.id ?? 0}
                onChange={(id) => setAreaId(id)}
                options={areas.map((a) => ({ value: a.id, label: a.name, count: a.units.length }))}
              />
            )}
            <Button variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
              {t('dnAddArea')}
            </Button>
          </div>

          {area ? (
            <>
              <AreaCard key={`area-${area.id}`} area={area} />
              <TablesCard key={`units-${area.id}-${JSON.stringify(area.units)}`} area={area} />
              <GroupsCard setup={query.data} area={area} />
            </>
          ) : (
            <Card>
              <EmptyState title={t('dnNoAreas')} />
            </Card>
          )}
        </div>
      )}

      <NewAreaModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(a) => {
          setAdding(false);
          setAreaId(a.id);
        }}
      />
    </Page>
  );
}

function useSetupMutation<V>(fn: (v: V) => Promise<unknown>) {
  const t = useT();
  const venueId = useVenueId();
  const client = useQueryClient();
  const refresh = useRefreshDining();
  const errorText = useDiningError();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      if (data && typeof data === 'object' && 'areas' in data) client.setQueryData(dqk.floorSetup(venueId), data);
      else client.invalidateQueries({ queryKey: dqk.floorSetup(venueId) });
      client.invalidateQueries({ queryKey: dqk.floor(venueId) });
      refresh();
      toast.success(t('changesSaved'));
    },
    onError: (error) => toast.error(errorText(error)),
  });
}

function AreaCard({ area }: { area: DiningArea }) {
  const t = useT();
  const venueId = useVenueId();
  const confirm = useConfirm();
  const [name, setName] = useState(area.name);

  const update = useSetupMutation((patch: Partial<Pick<DiningArea, 'name' | 'is_private' | 'online_bookable'>>) =>
    floorSetupApi.updateArea(venueId, area.id, patch),
  );
  const remove = useSetupMutation(() => floorSetupApi.deleteArea(venueId, area.id));

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Input
          label={t('dnAreaName')}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          containerClassName="flex-1"
        />
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!name.trim() || name.trim() === area.name}
            loading={update.isPending}
            onClick={() => update.mutate({ name: name.trim() })}
          >
            {t('save')}
          </Button>
          <Button
            variant="outline"
            icon={<Trash2 className="size-4" />}
            loading={remove.isPending}
            onClick={async () => {
              const ok = await confirm({
                title: t('dnDeleteArea'),
                message: t('dnDeleteAreaBody'),
                confirmLabel: t('delete'),
              });
              if (ok) remove.mutate(undefined);
            }}
          >
            {t('delete')}
          </Button>
        </div>
      </div>
      <div className="mt-4 divide-y divide-divider">
        <SettingRow
          title={t('dnPrivateArea')}
          control={<Switch checked={area.is_private} onChange={(v) => update.mutate({ is_private: v })} label={t('dnPrivateArea')} />}
        />
        <SettingRow
          title={t('dnOnlineBookable')}
          control={
            <Switch checked={area.online_bookable} onChange={(v) => update.mutate({ online_bookable: v })} label={t('dnOnlineBookable')} />
          }
        />
      </div>
    </Card>
  );
}

function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-strong">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[12.5px] text-subtle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

let seq = 0;
const newKey = () => `new-${++seq}`;

function toRows(area: DiningArea): Row[] {
  return area.units.map((u) => ({
    key: `u-${u.id}`,
    id: u.id,
    label: u.label,
    shape: u.shape,
    min_capacity: u.min_capacity,
    max_capacity: u.max_capacity,
    x: u.x,
    y: u.y,
    w: u.w,
    h: u.h,
    rotation: u.rotation,
    online_bookable: u.online_bookable,
    priority: u.priority,
  }));
}

/** Sətirdən ekran açarını atır — serverə yalnız masa gedir. */
function unitOf(row: Row): UnitInput {
  const unit: Partial<Row> = { ...row };
  delete unit.key;
  return unit as UnitInput;
}

function nextLabel(rows: Row[]) {
  const numbers = rows.map((r) => Number(r.label.replace(/\D/g, ''))).filter((n) => Number.isFinite(n));
  return `T${(numbers.length ? Math.max(...numbers) : 0) + 1}`;
}

function TablesCard({ area }: { area: DiningArea }) {
  const t = useT();
  const venueId = useVenueId();
  const initial = useMemo(() => toRows(area), [area]);
  const [rows, setRows] = useState<Row[]>(initial);

  const save = useSetupMutation(() =>
    floorSetupApi.saveLayout(
      venueId,
      area.id,
      rows.map((r) => ({ ...unitOf(r), label: r.label.trim() })),
    ),
  );

  const set = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const seats = rows.reduce((sum, r) => sum + (r.max_capacity || 0), 0);
  const invalid = rows.some((r) => !r.label.trim() || (r.min_capacity ?? 1) > r.max_capacity);
  const dirty = JSON.stringify(rows.map(unitOf)) !== JSON.stringify(initial.map(unitOf));

  return (
    <Card className="overflow-hidden">
      <div className="p-5 sm:p-6">
        <CardHeader
          title={`${t('dnTables')} · ${rows.length}`}
          subtitle={t('dnSeatsTotal', { count: seats })}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={<Plus className="size-4" />}
              onClick={() =>
                setRows((all) => [
                  ...all,
                  { key: newKey(), label: nextLabel(all), shape: 'square', min_capacity: 1, max_capacity: 4, online_bookable: true, priority: 0 },
                ])
              }
            >
              {t('dnAddTable')}
            </Button>
          }
        />
        {rows.length === 0 ? (
          <p className="py-6 text-center text-[13.5px] text-subtle">{t('dnNoAreas')}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead>
                <tr className="text-left text-[12px] text-subtle">
                  <th className="pb-2 font-medium">{t('dnTableLabel')}</th>
                  <th className="pb-2 font-medium">{t('dnShape')}</th>
                  <th className="pb-2 font-medium">{t('dnMinCovers')}</th>
                  <th className="pb-2 font-medium">{t('dnMaxCovers')}</th>
                  <th className="pb-2 font-medium" title={t('dnPriorityHint')}>
                    {t('dnPriority')}
                  </th>
                  <th className="pb-2 font-medium">{t('dnOnlineBookable')}</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {rows.map((r) => {
                  const capacityError = (r.min_capacity ?? 1) > r.max_capacity;
                  return (
                    <tr key={r.key}>
                      <td className="py-2 pr-2">
                        <Input value={r.label} maxLength={20} onChange={(e) => set(r.key, { label: e.target.value })} className="w-24" />
                      </td>
                      <td className="py-2 pr-2">
                        <Select value={r.shape ?? 'square'} onChange={(e) => set(r.key, { shape: e.target.value as UnitShape })}>
                          {SHAPES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {t(s.label)}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="py-2 pr-2">
                        <NumberBox value={r.min_capacity ?? 1} onChange={(v) => set(r.key, { min_capacity: v })} min={1} max={100} invalid={capacityError} />
                      </td>
                      <td className="py-2 pr-2">
                        <NumberBox value={r.max_capacity} onChange={(v) => set(r.key, { max_capacity: v })} min={1} max={100} invalid={capacityError} />
                      </td>
                      <td className="py-2 pr-2">
                        <NumberBox value={r.priority ?? 0} onChange={(v) => set(r.key, { priority: v })} min={-100} max={100} />
                      </td>
                      <td className="py-2 pr-2">
                        <Switch checked={r.online_bookable ?? true} onChange={(v) => set(r.key, { online_bookable: v })} label={t('dnOnlineBookable')} />
                      </td>
                      <td className="py-2 text-right">
                        <IconButton label={t('delete')} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>
                          <X className="size-4" />
                        </IconButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-divider bg-tile/50 px-5 py-4 sm:px-6">
        {dirty && (
          <Button variant="ghost" onClick={() => setRows(initial)}>
            {t('cancel')}
          </Button>
        )}
        <SaveButton dirty={dirty && !invalid} loading={save.isPending} onClick={() => save.mutate(undefined)} />
      </div>
    </Card>
  );
}

function NumberBox({
  value,
  onChange,
  min,
  max,
  invalid,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  invalid?: boolean;
}) {
  return (
    <Input
      type="number"
      inputMode="numeric"
      value={Number.isFinite(value) ? value : ''}
      min={min}
      max={max}
      onChange={(e) => onChange(Math.min(max, Math.max(min, Math.round(Number(e.target.value) || 0))))}
      error={invalid ? ' ' : undefined}
      className="w-20 tabular"
    />
  );
}

function GroupsCard({ setup, area }: { setup: FloorSetup; area: DiningArea }) {
  const t = useT();
  const venueId = useVenueId();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);

  const ids = new Set(area.units.map((u) => u.id));
  const groups = setup.groups.filter((g) => g.unit_ids.every((id) => ids.has(id)));

  const create = useSetupMutation((unitIds: number[]) => floorSetupApi.createGroup(venueId, unitIds));
  const remove = useSetupMutation((id: number) => floorSetupApi.deleteGroup(venueId, id));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setPicked([]);
  }, [open]);

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        title={t('dnJoinedTables')}
        subtitle={t('dnJoinHint')}
        action={
          area.units.length >= 2 && (
            <Button variant="outline" size="sm" icon={<Link2 className="size-4" />} onClick={() => setOpen(true)}>
              {t('dnJoinTables')}
            </Button>
          )
        }
      />
      {groups.length > 0 && (
        <ul className="mt-4 divide-y divide-divider">
          {groups.map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-[14px] font-semibold text-strong">{g.labels.filter(Boolean).join(' + ')}</p>
                <p className="text-[12.5px] text-subtle">
                  {t('dnGuestsCount', { count: `${g.min_capacity}–${g.max_capacity}` })}
                </p>
              </div>
              <IconButton label={t('delete')} onClick={() => remove.mutate(g.id)}>
                <Trash2 className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('dnJoinTables')}
        description={t('dnJoinHint')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              disabled={picked.length < 2 || picked.length > 6}
              loading={create.isPending}
              onClick={() => create.mutate(picked, { onSuccess: () => setOpen(false) })}
            >
              {t('save')}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          {area.units.map((u) => (
            <Checkbox
              key={u.id}
              checked={picked.includes(u.id)}
              onChange={(on) => setPicked((all) => (on ? [...all, u.id] : all.filter((x) => x !== u.id)))}
              label={`${u.label} · ${u.min_capacity}–${u.max_capacity}`}
            />
          ))}
        </div>
      </Modal>
    </Card>
  );
}

function NewAreaModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (a: DiningArea) => void }) {
  const t = useT();
  const venueId = useVenueId();
  const [name, setName] = useState('');
  const [isPrivate, setPrivate] = useState(false);
  const create = useSetupMutation(() => floorSetupApi.createArea(venueId, { name: name.trim(), is_private: isPrivate, online_bookable: true }));

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName('');
    setPrivate(false);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('dnAddArea')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            disabled={!name.trim()}
            loading={create.isPending}
            onClick={() => create.mutate(undefined, { onSuccess: (a) => onCreated(a as DiningArea) })}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input label={t('dnAreaName')} value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} />
        <SettingRow
          title={t('dnPrivateArea')}
          control={<Switch checked={isPrivate} onChange={setPrivate} label={t('dnPrivateArea')} />}
        />
      </div>
    </Modal>
  );
}
