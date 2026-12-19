'use client';

import { ErrorState } from '@/components/ui/display';
import { useT } from '@/lib/i18n/provider';

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const t = useT();
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <ErrorState title={t('somethingWentWrong')} onRetry={reset} />
    </div>
  );
}
