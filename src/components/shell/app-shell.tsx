'use client';

import { Bell, LogOut, Menu } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { Avatar, ErrorState } from '@/components/ui/display';
import { LogoutDialog } from '@/components/auth/logout-dialog';
import { ConfirmProvider } from '@/components/ui/modal';
import { onSessionEnded } from '@/lib/api/client';
import { useProfile, useUnreadCount } from '@/lib/hooks/session';
import { useVertical } from '@/lib/hooks/dining';
import { useAccess, useActiveVenue, useInviteEarn } from '@/lib/hooks/venue';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { DownloadApp } from './download-app';
import { HoursPromptBanner, HoursPromptCard } from './hours-prompt';
import { NotificationPermissionBar, NotificationWatcher } from './notification-watcher';
import {
  ACCOUNT_NAV,
  MOBILE_NAV,
  PRIMARY_NAV,
  RESTAURANT_MOBILE_NAV,
  RESTAURANT_PRIMARY_NAV,
  SECONDARY_NAV,
  isActive,
  type NavItem,
} from './nav';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { useMessagesUnread } from '@/components/messages/conversation-list';

import { VenueSwitcher } from './venue-switcher';
import { VerificationBanner } from './verification-banner';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ConfirmProvider>
      <ShellGate>{children}</ShellGate>
    </ConfirmProvider>
  );
}

function ShellGate({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const { venue, isLoading, isError, refetch, data } = useActiveVenue();

  useEffect(
    () =>
      onSessionEnded(() => {
        toast.error(t('webSessionEnded'));
        router.replace('/login');
      }),
    [router, t],
  );

  if (isLoading) return <Splash />;
  if (isError) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <ErrorState title={t('venueNotLoaded')} onRetry={() => refetch()} />
      </div>
    );
  }
  // Boş siyahı QƏRARDIR: məkan yoxdur → ilk qeydiyyat (mobil HomeGate).
  if (data && data.length === 0) return <OnboardingFlow />;
  if (!venue) return <Splash />;

  return <Frame>{children}</Frame>;
}

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6">
      <Image src="/images/logo.png" alt="ToFun" width={72} height={72} className="animate-shimmer rounded-2xl" priority />
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Sidebar />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <MobileTopBar />
        <VerificationBanner />
        <HoursPromptBanner />
        <NotificationPermissionBar />
        <NotificationWatcher />
        <main className="flex-1 pb-[calc(76px+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
        <MobileBottomNav />
      </div>
    </div>
  );
}

export function useVisible(items: NavItem[]) {
  const { can, isOwner } = useAccess();
  const invite = useInviteEarn();
  return items.filter(
    (item) =>
      (!item.permission || can(item.permission)) &&
      (item.gate !== 'invite' || invite.enabled) &&
      (item.gate !== 'owner' || isOwner),
  );
}

function Sidebar() {
  const t = useT();
  const pathname = usePathname();
  const profile = useProfile();
  const unread = useUnreadCount();
  const { isRestaurant } = useVertical();
  const primary = useVisible(isRestaurant ? RESTAURANT_PRIMARY_NAV : PRIMARY_NAV);
  const secondary = useVisible(SECONDARY_NAV);

  const [logoutOpen, setLogoutOpen] = useState(false);
  const askLogout = () => setLogoutOpen(true);

  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-divider bg-card lg:flex">
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-5">
        <Image src="/images/logo.png" alt="" width={32} height={32} className="rounded-lg" priority />
        <span className="text-[15px] font-bold tracking-tight text-strong">ToFun Business</span>
      </div>

      <div className="px-3 pb-3">
        <VenueSwitcher />
        <HoursPromptCard className="mt-2" />
      </div>

      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-2">
        <NavGroup title={t('webMainMenu')} items={primary} pathname={pathname} unread={unread} />
        <NavGroup title={t('webManage')} items={secondary} pathname={pathname} unread={unread} />
      </nav>

      <div className="border-t border-divider p-3">
        <DownloadApp className="mb-2" />
        <div className="flex items-center gap-1">
          <Link
            href={ACCOUNT_NAV[0].href}
            className={cn(
              'flex min-w-0 flex-1 items-center gap-3 rounded-[12px] p-2 transition hover:bg-tile',
              pathname.startsWith('/account') && 'bg-tile',
            )}
          >
            <Avatar src={profile.photo} name={profile.name} size={36} />
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-semibold text-strong">
                {profile.name || t('myProfile')}
              </span>
              <span className="block truncate text-[12px] text-subtle">{t('myProfile')}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={askLogout}
            className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-subtle transition hover:bg-red-soft hover:text-red"
            aria-label={t('logout')}
            title={t('logout')}
          >
            <LogOut className="size-[18px]" />
          </button>
        </div>
      </div>
      <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </aside>
  );
}

function NavGroup({
  title,
  items,
  pathname,
  unread,
}: {
  title: string;
  items: NavItem[];
  pathname: string;
  unread: number;
}) {
  const t = useT();
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 px-3 text-[11.5px] font-medium tracking-wide text-subtle uppercase">{title}</p>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-medium transition',
                  active ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-tile hover:text-strong',
                )}
              >
                <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary' : 'text-subtle group-hover:text-strong')} />
                <span className="flex-1 truncate">{t(item.label)}</span>
                <NavBadge item={item} unread={unread} />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MobileTopBar() {
  const t = useT();
  const unread = useUnreadCount();
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-divider bg-card/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-lg lg:hidden">
      <div className="min-w-0 flex-1">
        <VenueSwitcher compact />
      </div>
      <Link
        href="/notifications"
        className="relative flex size-10 items-center justify-center rounded-full text-strong transition hover:bg-tile"
        aria-label={t('notifications')}
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-unread ring-2 ring-card" />}
      </Link>
    </header>
  );
}

function MobileBottomNav() {
  const t = useT();
  const pathname = usePathname();
  const { isRestaurant } = useVertical();
  const items = useVisible(isRestaurant ? RESTAURANT_MOBILE_NAV : MOBILE_NAV);
  const unread = useUnreadCount();
  const moreActive =
    pathname.startsWith('/more') ||
    [...SECONDARY_NAV, ...ACCOUNT_NAV].some((item) => isActive(pathname, item));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-divider bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_var(--shadow-color)] lg:hidden">
      <ul className="flex h-16">
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition active:scale-95',
                  active ? 'text-primary' : 'text-subtle',
                )}
              >
                <Icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.8} />
                {t(item.label)}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <Link
            href="/more"
            className={cn(
              'relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition active:scale-95',
              moreActive ? 'text-primary' : 'text-subtle',
            )}
          >
            <span className="relative">
              <Menu className="size-[22px]" strokeWidth={moreActive ? 2.3 : 1.8} />
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-unread ring-2 ring-card" />
              )}
            </span>
            {t('navMore')}
          </Link>
        </li>
      </ul>
    </nav>
  );
}

function MessagesBadge() {
  const count = useMessagesUnread();
  if (count <= 0) return null;
  return (
    <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] leading-5 font-semibold text-white tabular dark:text-[#0f1115]">
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function NavBadge({ item, unread }: { item: NavItem; unread: number }) {
  if (item.badge === 'messages') return <MessagesBadge />;
  if (item.badge === 'unread' && unread > 0) {
    return (
      <span className="min-w-5 rounded-full bg-unread px-1.5 text-center text-[11px] leading-5 font-semibold text-white tabular">
        {unread > 99 ? '99+' : unread}
      </span>
    );
  }
  return null;
}
