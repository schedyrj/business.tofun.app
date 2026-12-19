'use client';

import { useQuery } from '@tanstack/react-query';
import { MessagesSquare } from 'lucide-react';
import Link from 'next/link';

import { Avatar, EmptyState, ErrorState, Skeleton } from '@/components/ui/display';
import { messengerApi } from '@/lib/api/endpoints';
import { useI18n } from '@/lib/i18n/provider';
import type { Conversation } from '@/lib/types';
import { cn } from '@/lib/utils';

export const CONVERSATIONS_KEY = ['conversations'] as const;

/**
 * Brauzerdə soketə `Authorization` başlığı qoymaq olmur, token isə httpOnly
 * cookie-dədir — ona görə canlı hadisələr əvəzinə siyahı qısa aralıqla
 * yenidən oxunur (BFF üzərindən).
 */
export function useConversations() {
  return useQuery({
    queryKey: CONVERSATIONS_KEY,
    queryFn: messengerApi.conversations,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    staleTime: 5_000,
  });
}

export function useMessagesUnread() {
  const q = useConversations();
  return (q.data ?? []).reduce((sum, c) => sum + (c.unread > 0 ? 1 : 0), 0);
}

export function chatTime(value: string | null | undefined, locale: string, t: (k: 'chatYesterday') => string) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === yesterday.toDateString()) return t('chatYesterday');
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(d);
}

export function ConversationList({ activeId, className }: { activeId?: number; className?: string }) {
  const { t } = useI18n();
  const q = useConversations();
  const list = [...(q.data ?? [])].sort(
    (a, b) => new Date(b.last_message_at ?? 0).getTime() - new Date(a.last_message_at ?? 0).getTime(),
  );

  if (q.isLoading) {
    return (
      <div className={cn('space-y-2 p-3', className)}>
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    );
  }
  if (q.isError) return <ErrorState title={t('messagesNotLoaded')} onRetry={() => q.refetch()} className={className} />;
  if (!list.length) {
    return <EmptyState icon={MessagesSquare} title={t('messagesEmptyTitle')} subtitle={t('messagesEmptySubtitle')} className={className} />;
  }

  return (
    <ul className={cn('divide-y divide-divider', className)}>
      {list.map((c) => (
        <li key={c.id}>
          <Row c={c} active={c.id === activeId} />
        </li>
      ))}
    </ul>
  );
}

function Row({ c, active }: { c: Conversation; active: boolean }) {
  const { t, intl } = useI18n();
  const preview = c.last_type === 2 ? t('chatPhotoMessage') : c.last_preview || t('chatNoMessagesYet');
  const mine = c.last_side === 2;
  return (
    <Link
      href={`/messages/${c.id}`}
      className={cn('flex items-center gap-3 px-4 py-3 transition hover:bg-tile', active && 'bg-primary-soft hover:bg-primary-soft')}
    >
      <Avatar src={c.avatar_url || null} name={c.title} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={cn('truncate text-[14.5px] text-strong', c.unread > 0 ? 'font-semibold' : 'font-medium')}>{c.title}</p>
          <span className={cn('shrink-0 text-[11.5px]', c.unread > 0 ? 'font-semibold text-primary' : 'text-subtle')}>
            {chatTime(c.last_message_at, intl, t)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className={cn('truncate text-[13px]', c.unread > 0 ? 'text-strong' : 'text-muted')}>
            {mine && <span className="text-subtle">{t('chatYouPrefix')} </span>}
            {preview}
          </p>
          {c.unread > 0 && (
            <span className="min-w-5 shrink-0 rounded-full bg-primary px-1.5 text-center text-[11px] leading-5 font-semibold text-white dark:text-[#0f1115]">
              {c.unread}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
