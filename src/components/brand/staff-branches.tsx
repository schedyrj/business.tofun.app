'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { BranchPicker } from '@/components/brand/pickers';
import { useBrandError, useBrandRefresh } from '@/components/brand/shared';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { brandApi } from '@/lib/api/brands';
import { useActiveBrand } from '@/lib/hooks/brands';
import { useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { Staff } from '@/lib/types';

/**
 * İşçinin filialları (S2) — yalnız sahib və məkanın birdən çox filialı varsa.
 * Hazırkı filial kilidlidir: onu buradan çıxarmaq bu səhifəni bağlamaq olardı
 * (o, "Biznesim → İşçilər"-dən edilir).
 */
export function StaffBranchesCard({ staff }: { staff: Staff }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const { brand, branches, several } = useActiveBrand();
  const brandError = useBrandError();
  const refresh = useBrandRefresh();
  const initial = staff.branch_venue_ids?.length ? staff.branch_venue_ids : [venueId];
  const [ids, setIds] = useState<number[]>(initial);
  const dirty = [...ids].sort().join(',') !== [...initial].sort().join(',');

  const save = useMutation({
    mutationFn: () => brandApi.setPersonBranches(brand!.id, staff.person_id!, Array.from(new Set([venueId, ...ids]))),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      refresh(brand?.id);
    },
    onError: (e) => toast.error(brandError(e), { duration: 8000 }),
  });

  if (!several || !brand || staff.person_id == null) return null;

  return (
    <Card className="p-5 sm:p-6">
      <p className="text-[15px] font-semibold text-strong">{t('brStaffBranches')}</p>
      <p className="mt-0.5 mb-3 text-[12.5px] text-subtle">{t('brStaffBranchesNote')}</p>
      <BranchPicker branches={branches} value={Array.from(new Set([venueId, ...ids]))} onChange={setIds} locked={[venueId]} />
      <div className="mt-5 flex justify-end">
        <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
  );
}
