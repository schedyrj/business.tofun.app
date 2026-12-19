'use client';

import { AlertCircle, ArrowDownRight, ArrowUpRight, Inbox, Loader2, RotateCw } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';

import { initials, signedPercent } from '@/lib/format';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { Button } from './button';

// ── Kart və bölmələr ────────────────────────────────────────

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-divider bg-card shadow-button', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <h2 className="text-[15px] font-semibold text-strong">{children}</h2>
      {action}
    </div>
  );
}

export function Tile({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-[12px] bg-tile p-4', className)} {...rest}>
      {children}
    </div>
  );
}

// ── Avatar ──────────────────────────────────────────────────

const avatarTones = [
  'bg-primary-soft text-primary',
  'bg-verified-soft text-on-success-soft',
  'bg-notice-soft text-orange',
  'bg-info-soft text-on-info-soft',
  'bg-red-soft text-red',
];

export function Avatar({
  src,
  name,
  size = 40,
  className,
  rounded = 'full',
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
  rounded?: 'full' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const tone = avatarTones[(name?.length ?? 0) % avatarTones.length];
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  const shape = rounded === 'full' ? 'rounded-full' : 'rounded-xl';

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name ?? ''}
        style={style}
        onError={() => setFailed(true)}
        className={cn('shrink-0 bg-tile object-cover', shape, className)}
        loading="lazy"
      />
    );
  }
  return (
    <span
      style={style}
      className={cn('inline-flex shrink-0 items-center justify-center font-semibold', shape, tone, className)}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

// ── Status nişanları ────────────────────────────────────────

type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'teal' | 'purple';

const pillTones: Record<Tone, string> = {
  neutral: 'bg-neutral-soft text-muted',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-on-success-soft',
  warning: 'bg-notice-soft text-orange',
  danger: 'bg-red-soft text-red',
  info: 'bg-info-soft text-on-info-soft',
  teal: 'bg-verified-soft text-on-success-soft',
  purple: 'bg-[color-mix(in_srgb,var(--c-purple)_14%,transparent)] text-purple',
};

export function Pill({
  tone = 'neutral',
  children,
  dot,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium whitespace-nowrap',
        pillTones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function DeltaBadge({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value == null) return null;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[12px] font-semibold tabular',
        up ? 'text-trend-up' : 'text-trend-down',
        className,
      )}
    >
      <Icon className="size-3.5" />
      {signedPercent(value)}
    </span>
  );
}

// ── Boş / xəta / yükləmə vəziyyətləri ───────────────────────

export function EmptyState({
  icon: Icon = Inbox,
  title,
  subtitle,
  action,
  className,
  tone = 'neutral',
}: {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  tone?: 'neutral' | 'danger';
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      <div
        className={cn(
          'mb-4 flex size-14 items-center justify-center rounded-2xl',
          tone === 'danger' ? 'bg-red-soft text-red' : 'bg-tile text-subtle',
        )}
      >
        <Icon className="size-6" />
      </div>
      <p className="text-[15px] font-semibold text-strong">{title}</p>
      {subtitle && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted">{subtitle}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Xəta həmişə "qaçılabilən" olmalıdır — mobil `RetryButton` qaydası. */
export function ErrorState({
  title,
  onRetry,
  className,
}: {
  title: string;
  onRetry?: () => unknown;
  className?: string;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <EmptyState
      icon={AlertCircle}
      tone="danger"
      title={title}
      subtitle={t('couldNotLoadHint')}
      className={className}
      action={
        onRetry && (
          <Button
            variant="outline"
            size="sm"
            loading={busy}
            icon={<RotateCw className="size-4" />}
            onClick={async () => {
              setBusy(true);
              try {
                await onRetry();
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('retry')}
          </Button>
        )
      }
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-shimmer rounded-[10px] bg-tile-strong', className)} aria-hidden />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-subtle', className)} />;
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <Spinner className="size-6" />
    </div>
  );
}

// ── Seçim idarələri ─────────────────────────────────────────

export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  className,
  size = 'md',
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      className={cn('inline-flex max-w-full gap-1 overflow-x-auto rounded-[12px] bg-tile p-1 no-scrollbar', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[9px] font-medium whitespace-nowrap transition-all duration-150',
              size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-9 px-3.5 text-[13px]',
              active ? 'bg-card text-strong shadow-button' : 'text-subtle hover:text-strong',
            )}
          >
            {option.label}
            {option.count != null && (
              <span
                className={cn(
                  'min-w-5 rounded-full px-1.5 text-[11px] leading-5 tabular',
                  active ? 'bg-primary-soft text-primary' : 'bg-border/60 text-muted',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Chips<T extends string | number>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn('flex gap-2 overflow-x-auto no-scrollbar', className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              'h-8 shrink-0 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition',
              active
                ? 'border-inverse bg-inverse text-on-inverse'
                : 'border-border bg-card text-muted hover:border-subtle hover:text-strong',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Sətirlər ────────────────────────────────────────────────

export function InfoRow({ label, value, className }: { label: ReactNode; value: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-2.5', className)}>
      <span className="text-[13px] text-muted">{label}</span>
      <span className="text-right text-[13.5px] font-medium text-strong">{value}</span>
    </div>
  );
}

export function StatTile({
  label,
  value,
  footer,
  onClick,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  footer?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex flex-col items-start rounded-[12px] bg-tile p-4 text-left',
        onClick && 'transition hover:bg-tile-strong active:scale-[0.99]',
        className,
      )}
    >
      <span className="text-[12.5px] text-muted">{label}</span>
      <span className="mt-2 text-[22px] leading-none font-semibold text-strong tabular">{value}</span>
      {footer && <span className="mt-2 text-[12px] text-subtle">{footer}</span>}
    </Comp>
  );
}
