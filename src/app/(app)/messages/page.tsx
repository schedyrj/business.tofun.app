'use client';

import { MessagesSquare } from 'lucide-react';

import { EmptyState } from '@/components/ui/display';
import { useI18n } from '@/lib/i18n/provider';

export default function MessagesIndex() {
  const { t } = useI18n();
  return (
    <div className="flex flex-1 items-center justify-center">
      <EmptyState icon={MessagesSquare} title={t('webSelectChat')} subtitle={t('webSelectChatHint')} />
    </div>
  );
}
