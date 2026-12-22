'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { brandApi, type Brand } from '@/lib/api/brands';
import { useAccess, useActiveVenue } from '@/lib/hooks/venue';

export const bk = {
  kinds: ['brand-kinds'] as const,
  brands: ['brands'] as const,
  categories: (id: number) => ['brand-categories', id] as const,
  people: (id: number) => ['brand-people', id] as const,
  services: (id: number) => ['brand-services', id] as const,
};

export function useKinds() {
  return useQuery({ queryKey: bk.kinds, queryFn: brandApi.kinds, staleTime: 10 * 60_000 });
}

/** Hesabın bütün məkanları — yalnız sahib (işçi üçün sorğu getmir). */
export function useBrands() {
  const { isOwner } = useAccess();
  return useQuery({ queryKey: bk.brands, queryFn: brandApi.list, staleTime: 60_000, enabled: isOwner });
}

/**
 * Aktiv filialın məkanı. Sahib deyilsə və ya server köhnədirsə `null` —
 * ekranlar o zaman köhnə kimi bir məkanla işləyir.
 */
export function useActiveBrand(): { brand: Brand | null; branches: Brand['branches']; several: boolean } {
  const { venue } = useActiveVenue();
  const brands = useBrands();
  return useMemo(() => {
    const id = venue?.brand?.id;
    const brand = (brands.data ?? []).find((b) => b.id === id) ?? null;
    const branches = brand?.branches ?? [];
    return { brand, branches, several: branches.length > 1 };
  }, [venue?.brand?.id, brands.data]);
}

/** Filialın göstərilən adı: "Nərimanov", yoxdursa məkanın öz adı. */
export function branchName(b: { label: string | null; name?: string | null; address?: string | null }, fallback = '—') {
  return b.label || b.name || b.address || fallback;
}
