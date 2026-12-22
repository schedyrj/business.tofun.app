'use client';

import { UtensilsCrossed } from 'lucide-react';
import type { ReactNode } from 'react';

import { Page } from '@/components/shell/page';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, FullPageSpinner } from '@/components/ui/display';
import { useVertical } from '@/lib/hooks/dining';
import { useT } from '@/lib/i18n/provider';

/**
 * Restoran səhifələrinin qapısı: yalnız restoran olan (və modulu açıq olan)
 * məkan üçün. Gözəllik salonu bura linklə düşsə izah görür — heç bir sorğu
 * getmir.
 */
export function RestaurantOnly({ children }: { children: ReactNode }) {
  const t = useT();
  const { loading, isRestaurant } = useVertical();

  if (loading) return <FullPageSpinner />;
  if (!isRestaurant) {
    return (
      <Page title={t('dnSectionRestaurant')}>
        <EmptyState
          icon={UtensilsCrossed}
          title={t('dnDisabled')}
          action={
            <ButtonLink href="/" variant="outline">
              {t('back')}
            </ButtonLink>
          }
        />
      </Page>
    );
  }
  return <>{children}</>;
}
