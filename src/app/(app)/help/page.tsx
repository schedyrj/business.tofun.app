'use client';

import { ChevronDown, ExternalLink, FileText, Mail, Phone, Send } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, EmptyState } from '@/components/ui/display';
import { Input, SearchInput, Textarea } from '@/components/ui/field';
import { AGREEMENTS } from '@/lib/api/endpoints';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/** Mobil `ContactSupportPage` ilə eyni ünvanlar. */
const SUPPORT_EMAIL = 'info@tofun.app';
const SUPPORT_PHONE = '+994 50 501 44 84';

const FAQ: { q: MessageKey; a: MessageKey }[] = [
  { q: 'articleApproveBooking', a: 'faqAnswerApproveBooking' },
  { q: 'articleStaffHours', a: 'faqAnswerStaffHours' },
  { q: 'articleAddService', a: 'faqAnswerAddService' },
  { q: 'articleRefund', a: 'faqAnswerRefund' },
  { q: 'articleRoles', a: 'faqAnswerRoles' },
  { q: 'articleBusinessHours', a: 'faqAnswerBusinessHours' },
];

export default function HelpPage() {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return FAQ.map((f, i) => ({ ...f, i, q: t(f.q), a: t(f.a) })).filter(
      (f) => !q || f.q.toLocaleLowerCase().includes(q) || f.a.toLocaleLowerCase().includes(q),
    );
  }, [query, t]);

  // `URLSearchParams` boşluğu `+` edir, bəzi poçt tətbiqləri onu hərfi göstərir.
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <Page title={t('helpSupport')} subtitle={t('helpSupportSubtitle')}>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section>
          <SearchInput value={query} onChange={setQuery} placeholder={t('searchHelpArticles')} className="mb-4" />
          <h2 className="mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t('faq')}</h2>
          {items.length === 0 ? (
            <EmptyState title={t('noData')} />
          ) : (
            <Card className="divide-y divide-divider overflow-hidden">
              {items.map((f) => {
                const expanded = open === f.i || !!query;
                return (
                  <div key={f.i}>
                    <button
                      type="button"
                      onClick={() => setOpen(open === f.i ? null : f.i)}
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-tile sm:px-5"
                    >
                      <span className="flex-1 text-[14.5px] font-medium text-strong">{f.q}</span>
                      <ChevronDown className={cn('size-4 text-subtle transition', expanded && 'rotate-180')} />
                    </button>
                    {expanded && <p className="px-4 pb-4 text-[13.5px] leading-relaxed text-muted sm:px-5">{f.a}</p>}
                  </div>
                );
              })}
            </Card>
          )}

          <h2 className="mt-6 mb-2 px-1 text-[12px] font-medium tracking-wide text-subtle uppercase">{t('sectionLegal')}</h2>
          <Card className="divide-y divide-divider overflow-hidden">
            {AGREEMENTS.map((a) => (
              <a
                key={a.slug}
                href={`/legal/${a.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5"
              >
                <FileText className="size-[18px] text-muted" />
                <span className="flex-1 text-[14.5px] font-medium text-strong">{t(a.label)}</span>
                <ExternalLink className="size-4 text-faint" />
              </a>
            ))}
          </Card>
        </section>

        <aside className="space-y-4">
          <Card className="p-5">
            <p className="text-[15px] font-semibold text-strong">{t('stillNeedHelp')}</p>
            <p className="mt-0.5 text-[12.5px] text-subtle">{t('supportHours')}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex flex-col items-center gap-1.5 rounded-[12px] bg-tile p-3 text-center transition hover:bg-tile-strong">
                <Mail className="size-5 text-primary" />
                <span className="text-[12.5px] font-semibold text-strong">{t('email')}</span>
                <span className="text-[11.5px] text-subtle">{SUPPORT_EMAIL}</span>
              </a>
              <a
                href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`}
                className="flex flex-col items-center gap-1.5 rounded-[12px] bg-tile p-3 text-center transition hover:bg-tile-strong"
              >
                <Phone className="size-5 text-primary" />
                <span className="text-[12.5px] font-semibold text-strong">{t('callUs')}</span>
                <span className="text-[11.5px] text-subtle">{SUPPORT_PHONE}</span>
              </a>
            </div>
          </Card>

          <Card className="p-5">
            <p className="mb-4 text-[15px] font-semibold text-strong">{t('sendAMessage')}</p>
            <div className="space-y-3">
              <Input label={t('subject')} placeholder={t('subjectHint')} value={subject} onChange={(e) => setSubject(e.target.value)} />
              <Textarea label={t('message')} placeholder={t('messageHint')} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
              <Button
                block
                size="lg"
                disabled={!body.trim()}
                icon={<Send className="size-4" />}
                className="mt-1"
                onClick={() => {
                  window.location.href = mailto;
                }}
              >
                {t('openInEmailApp')}
              </Button>
              <p className="text-[12px] text-subtle">{t('supportEmailComposeNote')}</p>
            </div>
          </Card>
        </aside>
      </div>
    </Page>
  );
}
