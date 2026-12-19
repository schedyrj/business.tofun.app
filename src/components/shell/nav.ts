import {
  Bell,
  Gift,
  LifeBuoy,
  MessagesSquare,
  CalendarDays,
  CreditCard,
  LayoutGrid,
  Scissors,
  Settings,
  Star,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

import type { MessageKey } from '@/lib/i18n/provider';
import type { VenuePermission } from '@/lib/types';

export type NavItem = {
  href: string;
  label: MessageKey;
  icon: LucideIcon;
  /** Yoxdursa hər kəs görür. */
  permission?: VenuePermission;
  exact?: boolean;
  badge?: 'unread' | 'messages';
  /** Əlavə şərt: `invite` — Dəvət et və qazan açıqdır; `owner` — yalnız sahib. */
  gate?: 'invite' | 'owner';
};

export const MESSAGES_NAV: NavItem = { href: '/messages', label: 'messages', icon: MessagesSquare, badge: 'messages' };

export const PRIMARY_NAV: NavItem[] = [
  { href: '/', label: 'webDashboard', icon: LayoutGrid, exact: true },
  { href: '/appointments', label: 'navBookings', icon: CalendarDays },
  MESSAGES_NAV,
  { href: '/staff', label: 'navStaff', icon: Users, permission: 'staff.manage' },
  { href: '/services', label: 'navServices', icon: Scissors, permission: 'services.manage' },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: '/notifications', label: 'notifications', icon: Bell, badge: 'unread' },
  { href: '/reviews', label: 'reviews', icon: Star, permission: 'settings.manage' },
  { href: '/payments', label: 'payments', icon: CreditCard, permission: 'payments.manage' },
  { href: '/referral', label: 'inviteEarnTitle', icon: Gift, gate: 'invite' },
  { href: '/settings', label: 'businessSettings', icon: Settings, permission: 'settings.manage' },
  { href: '/help', label: 'helpSupport', icon: LifeBuoy },
];

export const ACCOUNT_NAV: NavItem[] = [{ href: '/account', label: 'myProfile', icon: UserRound }];

/** Telefonda alt panel — mobil tətbiqin `IndexPage` sırası. */
export const MOBILE_NAV: NavItem[] = [
  { href: '/appointments', label: 'navBookings', icon: CalendarDays },
  { href: '/', label: 'navHome', icon: LayoutGrid, exact: true },
  { href: '/staff', label: 'navStaff', icon: Users, permission: 'staff.manage' },
  { href: '/services', label: 'navServices', icon: Scissors, permission: 'services.manage' },
];

export function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
