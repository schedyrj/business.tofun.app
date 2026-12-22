'use client';

import { useQuery } from '@tanstack/react-query';
import { BellRing, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { notificationsApi } from '@/lib/api/endpoints';
import { useOpenNotification } from '@/lib/hooks/notifications';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import { barDismissed, chime, dismissBar, permission, requestPermission, systemNotify } from '@/lib/notify';

/** Panel açıq olanda bildiriş lenti bu qədər tez-tez yoxlanır. */
const POLL_MS = 15_000;

/**
 * YENİ XƏBƏRLƏR CANLI GƏLİR — yeni rezerv, ləğv, ödəniş. Lent hər 15
 * saniyədə yoxlanır (zəngdəki nöqtə ilə eyni sorğu); əvvəl görülməmiş hər
 * bildiriş üçün səs, ekranda kart ("Aç") və — icazə verilibsə — sistem
 * bildirişi (panel arxa planda olanda da). Səhifənin başlığında oxunmamışların
 * sayı: "(2) ToFun Business".
 *
 * İlk yükləmə və məkan dəyişəndə köhnə bildirişlər elan olunmur — yalnız
 * bundan sonra gələnlər.
 */
export function NotificationWatcher() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const pathname = usePathname();
  const open = useOpenNotification();
  const seen = useRef<{ venue: number; maxId: number } | null>(null);

  const query = useQuery({
    queryKey: qk.notifications(venueId, 'badge'),
    queryFn: () => notificationsApi.list(venueId, { per_page: 50 }),
    enabled: venueId > 0,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
    staleTime: 10_000,
  });
  const items = query.data?.items;

  useEffect(() => {
    if (!items) return;
    const maxId = items.reduce((m, n) => Math.max(m, n.id), 0);

    if (!seen.current || seen.current.venue !== venueId) {
      seen.current = { venue: venueId, maxId };
      return;
    }

    const after = seen.current.maxId;
    const fresh = items.filter((n) => n.id > after && !n.is_read).sort((a, b) => a.id - b.id);
    seen.current.maxId = Math.max(after, maxId);
    if (fresh.length === 0) return;

    chime();
    for (const n of fresh.slice(-3)) {
      const title = n.title || t('notifNewBooking');
      toast(title, {
        description: n.body,
        icon: <BellRing className="size-4 text-primary" />,
        duration: 12_000,
        action: { label: t('webNotifOpen'), onClick: () => open(n) },
      });
      systemNotify(title, n.body ?? '', `tofun-${n.id}`, () => open(n));
    }
  }, [items, venueId, open, t]);

  const unread = items?.filter((n) => !n.is_read).length ?? 0;
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
  }, [unread, pathname]);

  return null;
}

/**
 * "Yeni rezervləri qaçırmayın" — brauzer bildirişlərinə icazə hələ
 * soruşulmayıbsa, bir dəfə; bağlananda bir daha çıxmır (bildirişlər
 * səhifəsində yenə açmaq olur).
 */
export function NotificationPermissionBar() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(permission() === 'default' && !barDismissed());
  }, []);

  if (!show) return null;

  const close = () => {
    dismissBar();
    setShow(false);
  };

  return (
    <div className="border-b border-info-soft bg-info-soft">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <BellRing className="size-4 shrink-0 text-on-info-soft" />
        <p className="min-w-0 flex-1 text-[13px] font-medium text-strong">{t('webNotifBarTitle')}</p>
        <button
          type="button"
          className="text-[13px] font-semibold text-on-info-soft hover:underline"
          onClick={async () => {
            await requestPermission();
            close();
          }}
        >
          {t('webNotifEnable')}
        </button>
        <button type="button" aria-label={t('webNotifLater')} className="rounded-full p-1 text-subtle hover:bg-card" onClick={close}>
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
