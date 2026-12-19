'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';

import { ErrorState, Skeleton } from '@/components/ui/display';
import { AGREEMENTS, legalApi } from '@/lib/api/endpoints';
import { useI18n } from '@/lib/i18n/provider';

/** Serverdən gələn HTML-dən skript və hadisə atributları çıxarılır. */
function sanitize(html: string) {
  return html
    .replace(/<\s*(script|iframe|object|embed|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}

export default function LegalDocumentPage() {
  const { t, locale } = useI18n();
  const { slug } = useParams<{ slug: string }>();
  const query = useQuery({ queryKey: ['legal', slug, locale], queryFn: () => legalApi.document(slug, locale) });
  const fallback = AGREEMENTS.find((a) => a.slug === slug);
  const html = useMemo(() => (query.data ? sanitize(query.data.body_html) : ''), [query.data]);

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 border-b border-divider bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-5">
          <button type="button" onClick={() => (history.length > 1 ? history.back() : window.close())} className="flex size-9 items-center justify-center rounded-full hover:bg-tile" aria-label={t('back')}>
            <ArrowLeft className="size-5 text-strong" />
          </button>
          <Image src="/images/logo.png" alt="" width={26} height={26} className="rounded-md" />
          <span className="truncate text-[15px] font-semibold text-strong">{query.data?.title ?? (fallback ? t(fallback.label) : '')}</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-8">
        {query.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-4" />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState title={t('documentCouldNotLoad')} onRetry={() => query.refetch()} />
        ) : (
          <>
            {query.data!.version && <p className="mb-4 text-[12px] text-subtle">v{query.data!.version}</p>}
            <article
              className="space-y-3 text-[14.5px] leading-relaxed text-strong [&_a]:text-primary [&_a]:underline [&_h1]:text-[22px] [&_h1]:font-bold [&_h2]:mt-6 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </>
        )}
      </main>
    </div>
  );
}
