'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { NavBadge, useVisible } from '@/components/shell/app-shell';
import { DownloadApp } from '@/components/shell/download-app';
import { ACCOUNT_NAV, MESSAGES_NAV, SECONDARY_NAV } from '@/components/shell/nav';
import { Page } from '@/components/shell/page';
import { Avatar, Card } from '@/components/ui/display';
import { useProfile, useUnreadCount } from '@/lib/hooks/session';
import { useI18n } from '@/lib/i18n/provider';

/** Telefonda "Daha çox" — mobil tətbiqin `ProfilePage` menyusu. */
export default function MorePage() {
  const { t } = useI18n();
  const profile = useProfile();
  const unread = useUnreadCount();
  const items = useVisible([MESSAGES_NAV, ...SECONDARY_NAV]);

  return (
    <Page title={t('navMore')} width="narrow">
      <Link href={ACCOUNT_NAV[0].href}>
        <Card className="mb-4 flex items-center gap-3 p-4 transition hover:bg-tile">
          <Avatar src={profile.photo} name={profile.name} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-strong">{profile.name || t('myProfile')}</p>
            <p className="text-[12.5px] text-subtle">{t('myProfile')}</p>
          </div>
          <ChevronRight className="size-4 text-faint" />
        </Card>
      </Link>
      <Card className="divide-y divide-divider overflow-hidden">
        {items.map((item) => (
          <Link key={item.href} href={item.href} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile">
            <span className="flex size-10 items-center justify-center rounded-full bg-tile text-strong">
              <item.icon className="size-[18px]" />
            </span>
            <span className="flex-1 text-[14.5px] font-medium text-strong">{t(item.label)}</span>
            <NavBadge item={item} unread={unread} />
            <ChevronRight className="size-4 text-faint" />
          </Link>
        ))}
      </Card>
      <DownloadApp className="mt-4" />
    </Page>
  );
}
