import {
  Bell,
  BookOpen,
  Building2,
  ChartColumn,
  Gift,
  Hourglass,
  LifeBuoy,
  MessagesSquare,
  CalendarDays,
  CreditCard,
  LayoutGrid,
  NotebookTabs,
  Scissors,
  Settings,
  Star,
  UserRound,
  Users,
  UtensilsCrossed,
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
  // MƏKAN → FİLİAL (S3): məkanlar, filiallar, filiallar arası işçi və xidmət.
  { href: '/business', label: 'brMyBusiness', icon: Building2, gate: 'owner' },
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

/**
 * Restoran (`platform.venue_vertical = restaurant`): xidmət və gözəllik
 * təqvimi yerinə panel, rezerv dəftəri və zal planı. Gözəllik salonu bunları
 * görmür — `useVertical()` sətir yoxdursa gözəllik deyir.
 */
const DINING_PANEL: NavItem = { href: '/dining', label: 'dnNavPanel', icon: LayoutGrid, exact: true, permission: 'calendar.manage' };
const DINING_BOOK: NavItem = { href: '/dining/book', label: 'dnNavBook', icon: NotebookTabs, permission: 'calendar.manage' };
const DINING_FLOOR: NavItem = { href: '/dining/floor', label: 'dnNavFloor', icon: UtensilsCrossed, permission: 'calendar.manage' };

// Menyu (S6) — məcburi deyil; zaldakı işçi "bitib" qeyd edə bilər.
const DINING_MENU: NavItem = { href: '/dining/menu', label: 'dnMenu', icon: BookOpen, permission: 'calendar.manage' };

// Hesabat (S7) — gün / həftə / ay / il.
const DINING_REPORT: NavItem = { href: '/dining/report', label: 'dnReport', icon: ChartColumn, permission: 'calendar.manage' };

// Rəylər (S8) — masadan sonra qonaq yazır, restoran cavab verir.
// Gözləmə siyahısı (S9) — qapıdakı növbə və tətbiqdən yazılanlar.
const DINING_WAITLIST: NavItem = { href: '/dining/waitlist', label: 'dnWaitlist', icon: Hourglass, permission: 'calendar.manage' };

const DINING_REVIEWS: NavItem = { href: '/dining/reviews', label: 'reviews', icon: Star, permission: 'calendar.manage' };

export const RESTAURANT_PRIMARY_NAV: NavItem[] = [
  DINING_PANEL,
  DINING_BOOK,
  DINING_FLOOR,
  DINING_WAITLIST,
  DINING_MENU,
  DINING_REPORT,
  DINING_REVIEWS,
  MESSAGES_NAV,
  { href: '/staff', label: 'navStaff', icon: Users, permission: 'staff.manage' },
];

/** Telefonda alt panel — mobil tətbiqin restoran tabları ilə eyni sıra. */
export const RESTAURANT_MOBILE_NAV: NavItem[] = [DINING_PANEL, DINING_BOOK, DINING_FLOOR];

export function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
