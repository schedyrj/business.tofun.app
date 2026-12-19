'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * Ayar formu: oxunmayan ayar heç vaxt "default" kimi göstərilmir — yoxsa
 * istifadəçi onu yadda saxlayıb əsl dəyəri silərdi (mobil KÖK-1 qaydası).
 */
export function SettingsCard({
  loading,
  error,
  errorTitle,
  onRetry,
  children,
  footer,
}: {
  loading: boolean;
  error: boolean;
  errorTitle: string;
  onRetry: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  if (loading) return <Skeleton className="h-80 rounded-2xl" />;
  if (error) {
    return (
      <Card>
        <ErrorState title={errorTitle} onRetry={onRetry} />
        <p className="-mt-8 pb-8 text-center text-[12.5px] text-subtle">{t('settingsNotLoadedHint')}</p>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <div className="p-5 sm:p-6">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-divider bg-tile/50 px-5 py-4 sm:px-6">{footer}</div>}
    </Card>
  );
}

export function SettingRow({
  title,
  hint,
  control,
  className,
}: {
  title: ReactNode;
  hint?: ReactNode;
  control: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-strong">{title}</p>
        {hint && <p className="mt-0.5 text-[12.5px] leading-relaxed text-subtle">{hint}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export function SaveButton({ dirty, loading, onClick }: { dirty: boolean; loading: boolean; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <Button loading={loading} disabled={!dirty} onClick={onClick}>
      {t('saveChanges')}
    </Button>
  );
}

export function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="inline-flex h-10 items-center overflow-hidden rounded-[10px] border border-border bg-card shadow-button">
      <button type="button" className="h-full w-10 text-[18px] text-muted hover:bg-tile disabled:opacity-40" disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
        −
      </button>
      <label className="flex h-full items-center gap-1 border-x border-border px-2">
        <input
          type="number"
          value={Number.isFinite(value) ? value : ''}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="w-14 bg-transparent text-center text-[14px] font-semibold text-strong tabular outline-none"
        />
        {suffix && <span className="pr-1 text-[12.5px] text-subtle">{suffix}</span>}
      </label>
      <button type="button" className="h-full w-10 text-[18px] text-muted hover:bg-tile disabled:opacity-40" disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
        +
      </button>
    </div>
  );
}
