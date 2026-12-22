'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, ChevronRight, MapPin, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { NewBrandModal } from '@/components/brand/brand-forms';
import { useKindLabel } from '@/components/brand/pickers';
import { BranchStatus } from '@/components/brand/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Avatar, Card, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui/display';
import { useBrands } from '@/lib/hooks/brands';
import { useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { useVenueStore } from '@/stores/venue';

/**
 * BİZNESİM — hesabın bütün məkanları (gözəllik salonu, restoran…) və
 * filialları. Yeni məkan, yeni filial buradan; hər filialın gündəlik işi
 * (rezervlər, cədvəl) filial seçiləndə öz səhifələrindədir.
 */
export default function BusinessPage() {
  const { t } = useI18n();
  const { isOwner } = useAccess();
  const brands = useBrands();
  const [creating, setCreating] = useState(false);
  const kindLabel = useKindLabel();
  const activeVenue = useVenueId();
  const setActive = useVenueStore((s) => s.setActiveVenueId);
  const client = useQueryClient();

  if (!isOwner) {
    return (
      <Page title={t('brMyBusiness')}>
        <EmptyState icon={Building2} title={t('brOwnerOnly')} />
      </Page>
    );
  }

  const switchTo = (venueId: number) => {
    if (venueId === activeVenue) return;
    setActive(venueId);
    client.removeQueries({ predicate: (q) => !['venues', 'profile', 'brands', 'brand-kinds'].includes(String(q.queryKey[0])) });
  };

  return (
    <Page
      title={t('brMyBusiness')}
      subtitle={t('brMyBusinessHint')}
      actions={
        <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
          {t('brNewBusiness')}
        </Button>
      }
    >
      {brands.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      ) : brands.isError ? (
        <ErrorState title={t('somethingWentWrong')} onRetry={() => brands.refetch()} />
      ) : (brands.data ?? []).length === 0 ? (
        <EmptyState icon={Building2} title={t('brNoBusiness')} action={<Button onClick={() => setCreating(true)}>{t('brNewBusiness')}</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {brands.data!.map((brand) => (
            <Card key={brand.id} className="overflow-hidden">
              <Link href={`/business/${brand.id}`} className="flex items-center gap-3.5 p-5 transition hover:bg-tile/60">
                <Avatar src={brand.logo_url} name={brand.name} size={52} rounded="xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold text-strong">{brand.name}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Pill tone="primary">{kindLabel(brand.vertical)}</Pill>
                    {!brand.is_active && <Pill tone="neutral">{t('brBusinessOff')}</Pill>}
                    <span className="text-[12.5px] text-subtle">{t('brBranchCount', { count: brand.branches.length })}</span>
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-subtle" />
              </Link>
              <ul className="divide-y divide-divider border-t border-divider">
                {brand.branches.map((b) => (
                  <li key={b.venue_id} className="flex items-center gap-3 px-5 py-3">
                    <MapPin className="size-4 shrink-0 text-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-strong">{b.label || b.name}</span>
                      {b.address && <span className="block truncate text-[12px] text-subtle">{b.address}</span>}
                    </span>
                    <BranchStatus branch={b} />
                    {b.venue_id === activeVenue ? (
                      <Pill tone="info">{t('brCurrent')}</Pill>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => switchTo(b.venue_id)}>
                        {t('brOpenBranch')}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      {creating && <NewBrandModal open onClose={() => setCreating(false)} />}
    </Page>
  );
}
