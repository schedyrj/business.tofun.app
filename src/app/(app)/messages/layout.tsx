'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';

import { ConversationList } from '@/components/messages/conversation-list';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/** Masaüstündə iki panel (siyahı + söhbət), telefonda biri. */
export default function MessagesLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const params = useParams<{ id?: string }>();
  const activeId = params.id ? Number(params.id) : undefined;

  return (
    <div className="mx-auto flex h-[calc(100dvh-132px-env(safe-area-inset-bottom))] w-full max-w-[1400px] gap-0 lg:h-dvh lg:p-6">
      <aside
        className={cn(
          'w-full shrink-0 flex-col overflow-hidden border-border bg-card lg:flex lg:w-[340px] lg:rounded-l-2xl lg:border',
          activeId ? 'hidden' : 'flex',
        )}
      >
        <div className="border-b border-divider px-4 py-4">
          <h1 className="text-[20px] font-bold text-strong">{t('messages')}</h1>
          <p className="text-[12.5px] text-subtle">{t('messagesSubtitle')}</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          <ConversationList activeId={activeId} />
        </div>
      </aside>
      <section
        className={cn(
          'min-w-0 flex-1 flex-col overflow-hidden bg-card lg:flex lg:rounded-r-2xl lg:border lg:border-l-0 lg:border-border',
          activeId ? 'flex' : 'hidden',
        )}
      >
        {children}
      </section>
    </div>
  );
}
