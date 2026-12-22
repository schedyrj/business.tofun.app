'use client';

import { Clock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useAccess, useActiveVenue } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

const HOURS_PATH = '/settings/business-hours';

/**
 * İŞ SAATI QURULMAYIB — sahib onu tapmırdı (Parametrlər → İş saatları). Məkan
 * hələ heç bir gün açıq deyilsə yuxarıda solda (menyunun başında) kart, mobil
 * ekranda isə üstdə zolaq onu birbaşa ora aparır. Saat yazılan kimi itir.
 */
function useNeedsHours() {
  const { venue } = useActiveVenue();
  const { can } = useAccess();
  const pathname = usePathname();
  const hours = venue?.working_hours;

  return (
    !!venue &&
    can('settings.manage') &&
    // Köhnə server saatı göndərmirsə susulur — "yoxdur" demək olmaz.
    Array.isArray(hours) &&
    hours.length > 0 &&
    hours.every((d) => d.is_closed) &&
    !pathname.startsWith(HOURS_PATH)
  );
}

/** Masaüstü: menyunun başında, məkan seçicisinin altında. */
export function HoursPromptCard({ className }: { className?: string }) {
  const { t } = useI18n();
  if (!useNeedsHours()) return null;

  return (
    <Link
      href={HOURS_PATH}
      className={cn(
        'group block rounded-[12px] border border-notice-soft bg-notice-soft p-3 transition hover:border-orange/40',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-orange">
          <Clock className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-strong">{t('bhSetupTitle')}</span>
          <span className="mt-0.5 block text-[12px] leading-snug text-muted">{t('bhSetupBody')}</span>
          <span className="mt-1.5 block text-[12.5px] font-semibold text-orange group-hover:underline">{t('bhSetupAction')} →</span>
        </span>
      </div>
    </Link>
  );
}

/** Mobil: səhifənin üstündə zolaq (menyu gizlidir). */
export function HoursPromptBanner() {
  const { t } = useI18n();
  if (!useNeedsHours()) return null;

  return (
    <div className="border-b border-notice-soft bg-notice-soft lg:hidden">
      <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2.5 sm:px-6">
        <Clock className="size-4 shrink-0 text-orange" />
        <p className="min-w-0 flex-1 text-[13px] font-medium text-strong">{t('bhSetupTitle')}</p>
        <Link href={HOURS_PATH} className="text-[13px] font-semibold text-orange hover:underline">
          {t('bhSetupAction')}
        </Link>
      </div>
    </div>
  );
}
