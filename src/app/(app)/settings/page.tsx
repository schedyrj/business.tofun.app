'use client';

import {
  CalendarClock,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Landmark,
  LayoutPanelTop,
  Percent,
  Receipt,
  ShieldCheck,
  ShieldX,
  Store,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Page } from '@/components/shell/page';
import { Card } from '@/components/ui/display';
import { AGREEMENTS } from '@/lib/api/endpoints';
import { useVertical } from '@/lib/hooks/dining';
import { useAccess, useActiveVenue } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';

type Row = { href: string; icon: LucideIcon; title: MessageKey; subtitle: MessageKey; tone: string };

/** Restoranın masa qaydaları öz səhifəsindədir; gözəllik rezerv qaydaları ona aid deyil. */
const BEAUTY_ONLY = new Set(['/settings/booking-rules', '/settings/cancellation']);

const RESTAURANT_SECTION: { title: MessageKey; rows: Row[] } = {
  title: 'dnSectionRestaurant',
  rows: [
    { href: '/dining/settings', icon: UtensilsCrossed, title: 'dnSettings', subtitle: 'dnSettingsSubtitle', tone: 'bg-notice-soft text-orange' },
    { href: '/dining/editor', icon: LayoutPanelTop, title: 'dnFloorEditor', subtitle: 'dnFloorEditorSubtitle', tone: 'bg-info-soft text-on-info-soft' },
  ],
};

const SECTIONS: { title: MessageKey; rows: Row[] }[] = [
  {
    title: 'sectionBusiness',
    rows: [
      { href: '/settings/venue', icon: Store, title: 'businessProfile', subtitle: 'businessProfileSubtitle', tone: 'bg-primary-soft text-primary' },
      { href: '/settings/business-hours', icon: Clock, title: 'businessHours', subtitle: 'businessHoursSubtitle', tone: 'bg-info-soft text-on-info-soft' },
      { href: '/settings/booking-rules', icon: CalendarClock, title: 'bookingRules', subtitle: 'bookingRulesSubtitle', tone: 'bg-verified-soft text-on-success-soft' },
      { href: '/settings/cancellation', icon: ShieldX, title: 'policyTabCancellation', subtitle: 'cancellationWindowHint', tone: 'bg-red-soft text-red' },
    ],
  },
  {
    title: 'sectionFinance',
    rows: [
      { href: '/payments', icon: Receipt, title: 'payments', subtitle: 'paymentsSubtitle', tone: 'bg-notice-soft text-orange' },
      { href: '/settings/commission', icon: Percent, title: 'paymentSettings', subtitle: 'paymentsSettingsSubtitle', tone: 'bg-info-soft text-on-info-soft' },
      { href: '/settings/tax', icon: Landmark, title: 'taxSettings', subtitle: 'taxSettingsSubtitle', tone: 'bg-tile-strong text-muted' },
    ],
  },
];

export default function SettingsPage() {
  const { t } = useI18n();
  const { venue } = useActiveVenue();
  const { can, isOwner } = useAccess();
  const { isRestaurant } = useVertical();
  const sections = isRestaurant ? [SECTIONS[0], RESTAURANT_SECTION, ...SECTIONS.slice(1)] : SECTIONS;
  // Restoranın linki masa rezervinə açılır (S11).
  const link = venue ? `https://tofun.app/${isRestaurant ? 'r' : 'v'}/${venue.id}` : '';

  return (
    <Page title={t('businessSettings')} subtitle={t('businessSettingsSubtitle')} width="narrow">
      <div className="space-y-6">
        {sections.map((section) => {
          const rows = section.rows.filter(
            (r) => (r.href !== '/payments' || can('payments.manage')) && !(isRestaurant && BEAUTY_ONLY.has(r.href)),
          );
          return (
            <section key={section.title}>
              <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t(section.title)}</h2>
              <Card className="divide-y divide-divider overflow-hidden">
                {rows.map((row) => (
                  <Link key={row.href} href={row.href} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${row.tone}`}>
                      <row.icon className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-medium text-strong">{t(row.title)}</span>
                      <span className="block truncate text-[12.5px] text-subtle">{t(row.subtitle)}</span>
                    </span>
                    <ChevronRight className="size-4 text-faint" />
                  </Link>
                ))}
              </Card>
            </section>
          );
        })}

        {isOwner && (
          <section>
            <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t('sectionTeam')}</h2>
            <Card className="overflow-hidden">
              <Link href="/settings/roles" className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <UsersRound className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-medium text-strong">{t('rolesPermissions')}</span>
                  <span className="block truncate text-[12.5px] text-subtle">{t('rolesPermissionsSubtitle')}</span>
                </span>
                <ChevronRight className="size-4 text-faint" />
              </Link>
            </Card>
          </section>
        )}

        <section>
          <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t('sectionDocuments')}</h2>
          <Card className="divide-y divide-divider overflow-hidden">
            {isOwner && (
              <Link href="/verification" className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-verified-soft text-on-success-soft">
                  <ShieldCheck className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1 text-[14.5px] font-medium text-strong">{t('businessVerification')}</span>
                <ChevronRight className="size-4 text-faint" />
              </Link>
            )}
            {AGREEMENTS.map((a) => (
              <a key={a.slug} href={`/legal/${a.slug}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tile text-muted">
                  <FileText className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1 text-[14.5px] font-medium text-strong">{t(a.label)}</span>
                <ExternalLink className="size-4 text-faint" />
              </a>
            ))}
          </Card>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t('shareLinkTitle')}</h2>
          <Card className="p-5">
            <p className="text-[13px] text-muted">{t('shareLinkVenueDesc')}</p>
            <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-tile p-1.5 pl-3.5">
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-strong">{link}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(link);
                  toast.success(t('shareLinkCopied'));
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-card px-3 text-[13px] font-semibold text-strong shadow-button hover:bg-tile-strong"
              >
                <Copy className="size-4" />
                {t('shareLinkCopy')}
              </button>
            </div>
          </Card>
        </section>
      </div>
    </Page>
  );
}
