'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Avatar } from '@/components/ui/display';
import { useAccess, useActiveVenue } from '@/lib/hooks/venue';
import type { Venue } from '@/lib/types';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';
import { useVenueStore } from '@/stores/venue';

export function VenueSwitcher({ compact }: { compact?: boolean }) {
  const t = useT();
  const client = useQueryClient();
  const { venue, venues } = useActiveVenue();
  const setActive = useVenueStore((s) => s.setActiveVenueId);
  const { isOwner } = useAccess();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Sahib bir filialla da açır — "Biznesim" oradadır.
  const several = venues.length > 1 || isOwner;

  // MƏKAN → FİLİAL: eyni məkanın filialları bir başlıq altında.
  const groups = useMemo(() => {
    const out: { key: string; title: string | null; items: Venue[] }[] = [];
    for (const v of venues) {
      const key = v.brand ? `b${v.brand.id}` : `v${v.id}`;
      let g = out.find((x) => x.key === key);
      if (!g) {
        g = { key, title: v.brand && v.brand.branch_count > 1 ? v.brand.name : null, items: [] };
        out.push(g);
      }
      g.items.push(v);
    }
    return out;
  }, [venues]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!venue) return null;

  const role = venue.access_level === 'staff' ? t('webStaffMember') : t('webOwner');

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => several && setOpen((v) => !v)}
        className={cn(
          'flex w-full items-center gap-3 rounded-[12px] text-left transition',
          compact ? 'p-1' : 'border border-border bg-card p-2.5 shadow-button',
          several && 'hover:bg-tile',
          !several && 'cursor-default',
        )}
        aria-haspopup={several ? 'listbox' : undefined}
        aria-expanded={several ? open : undefined}
      >
        <Avatar src={venue.logo_url} name={venue.name} size={compact ? 32 : 38} rounded="xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-strong">{venue.name}</span>
          {!compact && <span className="block truncate text-[12px] text-subtle">{role}</span>}
        </span>
        {several && <ChevronsUpDown className="size-4 shrink-0 text-subtle" />}
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 min-w-[240px] animate-pop-in overflow-hidden rounded-[14px] border border-border bg-card p-1.5 shadow-pop"
        >
          <p className="px-2.5 pt-1.5 pb-2 text-[11.5px] font-medium tracking-wide text-subtle uppercase">
            {t('switchVenue')}
          </p>
          <div className="scrollbar-thin max-h-[60dvh] overflow-y-auto">
          {groups.map((group) => (
            <div key={group.key}>
              {group.title && (
                <p className="truncate px-2.5 pt-2 pb-1 text-[12px] font-semibold text-strong">{group.title}</p>
              )}
          {group.items.map((item) => {
            const active = item.id === venue.id;
            const label = group.title && item.brand?.branch_label ? item.brand.branch_label : item.name;
            const off = item.brand && (!item.brand.branch_active || !item.brand.is_active);
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  if (active) return;
                  setActive(item.id);
                  // Məkan dəyişdi — köhnə məkanın keşi yeni ekranda görünməsin.
                  client.removeQueries({ predicate: (q) => !['venues', 'profile'].includes(String(q.queryKey[0])) });
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2 text-left transition hover:bg-tile',
                  active && 'bg-tile',
                )}
              >
                <Avatar src={item.logo_url} name={item.name} size={32} rounded="xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-strong">{label}</span>
                  <span className="block truncate text-[12px] text-subtle">
                    {off ? t('brBranchOff') : item.access_level === 'staff' ? t('webStaffMember') : t('webOwner')}
                  </span>
                </span>
                {active && <Check className="size-4 text-primary" />}
              </button>
            );
          })}
            </div>
          ))}
          </div>
          {isOwner && (
            <Link
              href="/business"
              onClick={() => setOpen(false)}
              className="mt-1 flex items-center gap-2.5 rounded-[10px] border-t border-divider px-2.5 pt-2.5 pb-2 text-[13px] font-semibold text-primary hover:bg-tile"
            >
              <Building2 className="size-4" />
              {t('brMyBusiness')}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
