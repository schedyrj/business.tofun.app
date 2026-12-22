'use client';

import { Check, Scissors, UtensilsCrossed } from 'lucide-react';

import type { BrandKind, BrandKindInfo } from '@/lib/api/brands';
import { type MessageKey, useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const KIND_ICON = { beauty: Scissors, restaurant: UtensilsCrossed } as const;

export function useKindLabel() {
  const t = useT();
  return (kind: BrandKind | string) => (kind === 'restaurant' ? t('brKindRestaurant') : t('brKindBeauty'));
}

/** Növ seçimi — iki böyük kart. Bağlı növ "Tezliklə" yazısı ilə görünür. */
export function KindPicker({
  kinds,
  value,
  onChange,
}: {
  kinds: BrandKindInfo[];
  value: BrandKind | null;
  onChange: (kind: BrandKind) => void;
}) {
  const t = useT();
  const label = useKindLabel();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {kinds.map((k) => {
        const Icon = KIND_ICON[k.code];
        const on = value === k.code;
        return (
          <button
            key={k.code}
            type="button"
            disabled={!k.is_open}
            onClick={() => onChange(k.code)}
            className={cn(
              'relative flex items-center gap-3.5 rounded-[16px] border-2 p-4 text-left transition',
              on ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:border-subtle',
              !k.is_open && 'cursor-not-allowed opacity-55',
            )}
          >
            <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-[14px]', on ? 'bg-primary text-white' : 'bg-tile text-strong')}>
              <Icon className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-strong">{label(k.code)}</span>
              <span className="block text-[12.5px] text-subtle">
                {k.is_open ? (k.code === 'restaurant' ? t('brKindRestaurantHint') : t('brKindBeautyHint')) : t('brKindSoon')}
              </span>
            </span>
            {on && <Check className="size-5 shrink-0 text-primary" />}
          </button>
        );
      })}
    </div>
  );
}

/** Kateqoriyanın adı: gözəllik — serverdən, restoran — mətbəx kodunun tərcüməsi. */
export function useCategoryLabel() {
  const t = useT();
  return (kind: BrandKind | string, code: string, name?: string | null) => {
    if (kind === 'restaurant') {
      const key = `dnCuisine_${code}`;
      const text = t(key as MessageKey);
      return text === key ? code : text;
    }
    return name || code;
  };
}

export function CategoryPicker({
  kind,
  catalogue,
  value,
  onChange,
  max,
}: {
  kind: BrandKind;
  catalogue: { code: string; name: string | null }[];
  value: string[];
  onChange: (codes: string[]) => void;
  max?: number | null;
}) {
  const label = useCategoryLabel();
  const full = max != null && value.length >= max;
  return (
    <div className="flex flex-wrap gap-2">
      {catalogue.map((c) => {
        const on = value.includes(c.code);
        return (
          <button
            key={c.code}
            type="button"
            disabled={!on && full}
            onClick={() => onChange(on ? value.filter((x) => x !== c.code) : [...value, c.code])}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition disabled:opacity-40',
              on ? 'border-inverse bg-inverse text-on-inverse' : 'border-border bg-card text-muted hover:text-strong',
            )}
          >
            {on && <Check className="size-3.5" />}
            {label(kind, c.code, c.name)}
          </button>
        );
      })}
    </div>
  );
}

/** Filial seçimi — bir neçəsi birdən. */
export function BranchPicker({
  branches,
  value,
  onChange,
  locked = [],
}: {
  branches: { venue_id: number; label: string | null; name?: string | null; address?: string | null }[];
  value: number[];
  onChange: (ids: number[]) => void;
  /** Çıxarıla bilməyən (məs. hazırkı filial yeni işçidə). */
  locked?: number[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {branches.map((b) => {
        const on = value.includes(b.venue_id);
        const fixed = locked.includes(b.venue_id);
        return (
          <button
            key={b.venue_id}
            type="button"
            disabled={fixed}
            onClick={() => onChange(on ? value.filter((x) => x !== b.venue_id) : [...value, b.venue_id])}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1 text-left text-[13px] font-medium transition',
              on ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-card text-muted hover:text-strong',
              fixed && 'cursor-default',
            )}
          >
            <span className={cn('flex size-4 items-center justify-center rounded-[5px] border', on ? 'border-primary bg-primary text-white' : 'border-border')}>
              {on && <Check className="size-3" />}
            </span>
            {b.label || b.name || b.address || `#${b.venue_id}`}
          </button>
        );
      })}
    </div>
  );
}
