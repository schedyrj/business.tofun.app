'use client';

import { ArrowRight, BookOpenText, ChevronRight, Store, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { NotAvailable, RulesModal, useMoney, useReferralHub } from '@/components/referral/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { isApiError } from '@/lib/api/client';
import { useInviteEarn } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

export default function InviteEarnPage() {
  const { t } = useI18n();
  const fmt = useMoney();
  const { enabled } = useInviteEarn();
  const hub = useReferralHub();
  const [rules, setRules] = useState(false);

  const title = t('inviteEarnTitle');
  if (!enabled || isApiError(hub.error, 'FEATURE_DISABLED')) {
    return (
      <Page title={title} width="narrow">
        <NotAvailable />
      </Page>
    );
  }

  return (
    <Page
      title={title}
      width="narrow"
      actions={
        <Button variant="outline" size="sm" icon={<BookOpenText className="size-4" />} onClick={() => setRules(true)}>
          {t('inviteRules')}
        </Button>
      }
    >
      {hub.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : hub.isError || !hub.data ? (
        <ErrorState title={t('inviteHubNotLoaded')} onRetry={() => hub.refetch()} />
      ) : (
        <div className="space-y-5">
          {/* Bonus balansı */}
          <Link
            href="/referral/wallet"
            className="group block overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[#2a3fb0] p-5 text-white shadow-card transition hover:brightness-105 sm:p-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[13px] font-medium text-white/75">{t('inviteBonusBalance')}</p>
                <p className="mt-1 text-[32px] leading-none font-bold tracking-tight">
                  {fmt(hub.data.wallet.available, 2)}
                  <span className="ml-2 text-[14px] font-medium text-white/70">{t('inviteAvailableWord')}</span>
                </p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-[12.5px] font-semibold">
                <Wallet className="size-3.5" />
                {t('inviteWallet')}
                <ChevronRight className="size-3.5 transition group-hover:translate-x-0.5" />
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4">
              <div>
                <p className="text-[12px] text-white/70">{t('invitePendingLabel')}</p>
                <p className="text-[16px] font-semibold">{fmt(hub.data.wallet.pending, 2)}</p>
              </div>
              <div>
                <p className="text-[12px] text-white/70">{t('inviteEarnedTotal')}</p>
                <p className="text-[16px] font-semibold">{fmt(hub.data.wallet.earned, 2)}</p>
              </div>
            </div>
          </Link>

          {/* Biznes dəvəti */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <Store className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold text-strong">{t('inviteBusinessTitle')}</p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {t('inviteGet', { amount: fmt(hub.data.programs.business.bonus) })} ·{' '}
                  {t('inviteBusinessTerms', { days: hub.data.programs.business.days })}
                </p>
                <p className="mt-2 text-[12.5px] text-subtle">
                  {t('inviteStats', {
                    invited: hub.data.programs.business.invited,
                    active: hub.data.programs.business.active,
                  })}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/referral/business"
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-[14px] font-semibold text-white shadow-button transition hover:bg-primary-hover dark:text-[#0f1115]"
              >
                {t('inviteAction')}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </Card>

          <Card className="divide-y divide-divider overflow-hidden">
            <Row href="/referral/referrals" icon={<Users className="size-[18px]" />} title={t('inviteMyReferrals')} subtitle={t('inviteMyReferralsSubtitle')} />
            <Row href="/referral/wallet" icon={<Wallet className="size-[18px]" />} title={t('inviteWallet')} subtitle={t('inviteRowSubtitle', { amount: fmt(hub.data.wallet.available, 2) })} />
          </Card>

          <Card className="p-5 sm:p-6">
            <p className="mb-4 text-[14px] font-semibold text-strong">{t('inviteHowItWorks')}</p>
            <ol className="space-y-3.5">
              {[t('inviteHowStep1'), t('inviteHowStep2'), t('inviteHowStep3')].map((step, i) => (
                <li key={step} className="flex items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tile text-[12.5px] font-semibold text-strong">
                    {i + 1}
                  </span>
                  <span className="text-[13.5px] text-strong">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 rounded-[10px] bg-notice-soft px-3.5 py-2.5 text-[12.5px] font-medium text-orange">
              {t('inviteActiveOnlyNote')}
            </p>
          </Card>
        </div>
      )}
      <RulesModal open={rules} onClose={() => setRules(false)} rules={hub.data?.rules} />
    </Page>
  );
}

function Row({ href, icon, title, subtitle }: { href: string; icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <Link href={href} className="flex items-center gap-3.5 px-4 py-3.5 transition hover:bg-tile sm:px-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tile text-strong">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-medium text-strong">{title}</span>
        <span className="block truncate text-[12.5px] text-subtle">{subtitle}</span>
      </span>
      <ChevronRight className="size-4 text-faint" />
    </Link>
  );
}
