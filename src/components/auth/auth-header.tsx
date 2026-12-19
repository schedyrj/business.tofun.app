'use client';

import { ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { useT } from '@/lib/i18n/provider';

export function AuthHeader({ title, subtitle, back }: { title: string; subtitle?: ReactNode; back?: string }) {
  const t = useT();
  return (
    <div className="mb-8">
      {back ? (
        <Link
          href={back}
          className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-strong"
        >
          <ArrowLeft className="size-4" />
          {t('back')}
        </Link>
      ) : (
        <div className="mb-10 flex items-center gap-2.5 lg:hidden">
          <Image src="/images/logo.png" alt="" width={36} height={36} className="rounded-lg" priority />
          <span className="text-[16px] font-semibold text-strong">ToFun Business</span>
        </div>
      )}
      <h1 className="text-[26px] leading-tight font-bold tracking-tight text-strong">{title}</h1>
      {subtitle && <p className="mt-2 text-[14px] leading-relaxed text-muted">{subtitle}</p>}
    </div>
  );
}
