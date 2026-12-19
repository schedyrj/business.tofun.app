'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, ChevronRight, Crown, Lock, UserSquare2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Page } from '@/components/shell/page';
import { roleTitle } from '@/components/staff/shared';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/display';
import { Checkbox } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { rolesApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { VenuePermission, VenueRole } from '@/lib/types';

const LABEL: Record<VenuePermission, MessageKey> = {
  'calendar.manage': 'permCalendar',
  'staff.manage': 'permStaff',
  'services.manage': 'permServices',
  'payments.manage': 'permPayments',
  'referral.manage': 'permReferral',
  'settings.manage': 'permSettings',
};
const SHORT: Record<VenuePermission, MessageKey> = {
  'calendar.manage': 'permShortCalendar',
  'staff.manage': 'permShortStaff',
  'services.manage': 'permShortServices',
  'payments.manage': 'permShortPayments',
  'referral.manage': 'permShortReferral',
  'settings.manage': 'permShortSettings',
};

/**
 * Rollar yalnız ƏLAVƏ edir: rolu olmayan işçi öz cədvəlini görür, sahib hər
 * açarı saxlayır. Ekran yalnız sahibə açıqdır (server də belədir).
 */
export default function RolesPage() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const { isOwner } = useAccess();
  const [editing, setEditing] = useState<VenueRole | null>(null);
  const query = useQuery({ queryKey: qk.roles(venueId), queryFn: () => rolesApi.list(venueId), enabled: isOwner });

  const summary = (role: VenueRole) => {
    if (role.key === 'owner') return t('roleOwnerAccess');
    if (!role.permissions.length) return t('roleNoPermissions');
    return role.permissions.map((p) => t(SHORT[p] ?? 'noData')).join(', ');
  };

  return (
    <Page back="/settings" title={t('rolesPermissions')} subtitle={t('rolesPermissionsHint')} width="narrow">
      {!isOwner ? (
        <EmptyState icon={Lock} title={t('rolesPermissions')} subtitle={t('inviteBankOwnerOnlyShort')} />
      ) : query.isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : query.isError || !query.data ? (
        <ErrorState title={t('rolesNotLoaded')} onRetry={() => query.refetch()} />
      ) : (
        <Card className="divide-y divide-divider overflow-hidden">
          {query.data.roles.map((role) => {
            const Icon = role.key === 'owner' ? Crown : role.key === 'manager' ? BadgeCheck : UserSquare2;
            return (
              <button
                key={role.id}
                type="button"
                disabled={!role.editable}
                onClick={() => setEditing(role)}
                className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition enabled:hover:bg-tile sm:px-5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14.5px] font-medium text-strong">
                    {roleTitle(t, role.key)}
                    {role.staff_count > 0 && (
                      <span className="rounded-full bg-tile px-2 text-[11.5px] leading-5 font-medium text-muted">{role.staff_count}</span>
                    )}
                  </span>
                  <span className="block truncate text-[12.5px] text-subtle">{summary(role)}</span>
                </span>
                {role.editable ? <ChevronRight className="size-4 text-faint" /> : <Lock className="size-4 text-faint" />}
              </button>
            );
          })}
        </Card>
      )}
      {editing && query.data && (
        <RoleModal role={editing} catalogue={query.data.permissions} onClose={() => setEditing(null)} />
      )}
    </Page>
  );
}

function RoleModal({ role, catalogue, onClose }: { role: VenueRole; catalogue: VenuePermission[]; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [selected, setSelected] = useState(new Set(role.permissions));

  const save = useMutation({
    mutationFn: () => rolesApi.save(venueId, role.id, catalogue.filter((p) => selected.has(p))),
    onSuccess: (data) => {
      client.setQueryData(qk.roles(venueId), data);
      client.invalidateQueries({ queryKey: qk.venues });
      toast.success(t('changesSaved'));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={roleTitle(t, role.key)}
      description={t('rolesPermissionsHint')}
      size="sm"
      footer={
        <Button block size="lg" loading={save.isPending} onClick={() => save.mutate()}>
          {t('save')}
        </Button>
      }
    >
      <div className="space-y-1">
        {catalogue.map((p) => (
          <div key={p} className="rounded-[10px] px-1 py-1.5 transition hover:bg-tile">
            <Checkbox
              label={<span className="text-[14px] text-strong">{t(LABEL[p] ?? 'noData')}</span>}
              checked={selected.has(p)}
              onChange={(on) =>
                setSelected((s) => {
                  const next = new Set(s);
                  if (on) next.add(p);
                  else next.delete(p);
                  return next;
                })
              }
            />
          </div>
        ))}
      </div>
    </Modal>
  );
}
