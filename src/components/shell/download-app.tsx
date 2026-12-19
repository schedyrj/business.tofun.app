'use client';

import { useQuery } from '@tanstack/react-query';
import { Smartphone } from 'lucide-react';

import { api } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/** Mağaza linkləri admin paneldən gəlir (`GET /common/app-config`, açıq uc). */
const FALLBACK = {
  ios: 'https://tofun.app',
  android: 'https://play.google.com/store/apps/details?id=com.tofun.tofun_business',
};

async function storeUrl(platform: 'ios' | 'android') {
  try {
    const config = await api.get<{ store_url?: string | null }>('/common/app-config', { platform });
    const url = config?.store_url;
    return url && /^https:\/\//.test(url) ? url : FALLBACK[platform];
  } catch {
    return FALLBACK[platform];
  }
}

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.15-2.76.83-3.47.83-.72 0-1.82-.81-2.99-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.24-.02 2.02-1.12 2.77-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.39-.92-2.41-3.66ZM14.1 5.86c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.27Z" />
    </svg>
  );
}

function PlayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="#34A853" d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1Z" />
      <path fill="#FBBC04" d="m16.6 15.2-3.2-3.2 3.2-3.2 3.7 2.1c1 .6 1 1.6 0 2.2l-3.7 2.1Z" />
      <path fill="#EA4335" d="M16.6 15.2 13.4 12l-9.8 9.7c.4.2.9.2 1.4-.1l11.6-6.4Z" />
      <path fill="#4285F4" d="M16.6 8.8 5 2.4c-.5-.3-1-.3-1.4-.1L13.4 12l3.2-3.2Z" />
    </svg>
  );
}

export function DownloadApp({ className }: { className?: string }) {
  const t = useT();
  const ios = useQuery({ queryKey: ['store-url', 'ios'], queryFn: () => storeUrl('ios'), staleTime: Infinity });
  const android = useQuery({ queryKey: ['store-url', 'android'], queryFn: () => storeUrl('android'), staleTime: Infinity });

  return (
    <div className={cn('rounded-[14px] border border-divider bg-tile p-3', className)}>
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
          <Smartphone className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-strong">{t('webGetTheApp')}</p>
          <p className="truncate text-[11.5px] text-subtle">{t('webGetTheAppHint')}</p>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <a
          href={ios.data ?? FALLBACK.ios}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-inverse px-2 text-[12px] font-semibold text-on-inverse transition hover:opacity-90"
        >
          <AppleLogo className="size-4" />
          App Store
        </a>
        <a
          href={android.data ?? FALLBACK.android}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-inverse px-2 text-[12px] font-semibold text-on-inverse transition hover:opacity-90"
        >
          <PlayLogo className="size-4" />
          Google Play
        </a>
      </div>
    </div>
  );
}
