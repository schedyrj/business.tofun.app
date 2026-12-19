'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/** Hər səhifənin çərçivəsi: başlıq, alt başlıq, sağda əməliyyatlar. */
export function Page({
  title,
  subtitle,
  actions,
  back,
  children,
  width = 'default',
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: string;
  children: ReactNode;
  width?: 'default' | 'narrow' | 'wide';
  className?: string;
}) {
  const t = useT();
  const max = width === 'narrow' ? 'max-w-3xl' : width === 'wide' ? 'max-w-[1400px]' : 'max-w-6xl';
  return (
    <div className={cn('mx-auto w-full px-4 py-5 sm:px-6 lg:px-8 lg:py-8', max, className)}>
      {back && (
        <Link
          href={back}
          className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-strong"
        >
          <ArrowLeft className="size-4" />
          {t('back')}
        </Link>
      )}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-bold tracking-tight text-strong sm:text-[26px]">{title}</h1>
          {subtitle && <div className="mt-1.5 text-[13.5px] text-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="animate-fade-in">{children}</div>
    </div>
  );
}
