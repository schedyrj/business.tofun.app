'use client';

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Hesabatın sadə qrafikləri — kitabxanasız, yalnız div. Bir rəng (primary)
 * əsas ölçü üçün; ikinci ölçü yalnız mətndə. Dəyər həmişə yazılır, rəngə
 * güvənilmir.
 */

export type Column = { key: string; label: string; value: number; hint?: string };

/** Şaquli sütunlar: dinamika, pik saatlar. */
export function Columns({ data, height = 160, empty }: { data: Column[]; height?: number; empty: ReactNode }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (max === 0) {
    return <p className="py-10 text-center text-[13px] text-subtle">{empty}</p>;
  }
  const dense = data.length > 16;

  return (
    <div className="overflow-x-auto no-scrollbar">
      <div className="flex min-w-full items-end gap-1" style={{ height: height + 36, minWidth: dense ? data.length * 18 : undefined }}>
        {data.map((d) => {
          const h = d.value === 0 ? 2 : Math.max(4, Math.round((d.value / max) * height));
          return (
            <div
              key={d.key}
              className="group flex min-w-0 flex-1 flex-col items-center justify-end"
              title={d.hint ?? `${d.label}: ${d.value}`}
              aria-label={d.hint ?? `${d.label}: ${d.value}`}
            >
              <span
                className={cn(
                  'mb-1 text-[10.5px] font-medium text-muted tabular opacity-0 transition group-hover:opacity-100',
                  !dense && d.value > 0 && 'opacity-100',
                )}
              >
                {d.value > 0 ? d.value : ''}
              </span>
              <div
                className={cn('w-full max-w-9 rounded-t-[5px]', d.value === 0 ? 'bg-tile-strong' : 'bg-primary group-hover:bg-primary-hover')}
                style={{ height: h }}
              />
              <span className="mt-1.5 w-full truncate text-center text-[10.5px] text-subtle tabular">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type Bar = { key: string; label: ReactNode; value: number; meta?: ReactNode; strong?: boolean };

/** Üfüqi zolaqlar: mənbə, zona, masa, qrup ölçüsü, həftə günləri. */
export function BarList({ data, empty }: { data: Bar[]; empty: ReactNode }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (data.length === 0 || max === 0) {
    return <p className="py-6 text-center text-[13px] text-subtle">{empty}</p>;
  }

  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className={cn('truncate', d.strong ? 'font-semibold text-strong' : 'text-text')}>{d.label}</span>
            <span className="shrink-0 tabular text-muted">
              <span className="font-semibold text-strong">{d.value}</span>
              {d.meta != null && <span className="ml-1.5 text-subtle">· {d.meta}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-tile">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${d.value === 0 ? 0 : Math.max(2, (d.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export type Part = { key: string; label: ReactNode; value: number; className: string };

/** Bir zolaqda hissələr: rezervlərin nəticəsi. */
export function Stacked({ parts, empty }: { parts: Part[]; empty: ReactNode }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total === 0) {
    return <p className="py-6 text-center text-[13px] text-subtle">{empty}</p>;
  }

  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div key={p.key} className={cn('h-3', p.className)} style={{ width: `${(p.value / total) * 100}%` }} />
          ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-[13px]">
            <span className={cn('size-2.5 shrink-0 rounded-full', p.className)} aria-hidden />
            <span className="truncate text-muted">{p.label}</span>
            <span className="ml-auto font-semibold text-strong tabular">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
