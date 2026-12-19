'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, CheckCircle2, Copy, Gift, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/display';
import { Modal } from '@/components/ui/modal';
import { isApiError } from '@/lib/api/client';
import { referralApi } from '@/lib/api/endpoints';
import { money } from '@/lib/format';
import { qk, useInviteEarn, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { ReferralItem, ReferralRules } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * Proqramın bütün rəqəmləri serverdəndir (`ReferralRules`). Vebdə heç bir
 * bonus, son tarix və ya balans hesablanmır — yalnız göstərilir.
 *
 * MÜŞTƏRİ DƏVƏTİ BAĞLIDIR: mobil tətbiqdə olduğu kimi burada da yalnız biznes
 * dəvəti (`/b/`) var. Müştəri proqramı açılanda hub-a ikinci kart əlavə olunur.
 */
export function useReferralHub() {
  const venueId = useVenueId();
  const { enabled } = useInviteEarn();
  return useQuery({
    queryKey: qk.referralHub(venueId),
    queryFn: () => referralApi.hub(venueId),
    enabled: enabled && venueId > 0,
    retry: (count, error) => !isApiError(error, 'FEATURE_DISABLED') && count < 2,
  });
}

export function useReferralRules() {
  return useQuery({ queryKey: ['referral-rules'], queryFn: referralApi.rules, staleTime: 30 * 60_000 });
}

export function useMoney() {
  const { intl } = useI18n();
  return (value: number | null | undefined, digits = 0) =>
    money(value, intl, Number.isInteger(Number(value ?? 0)) ? digits : 2);
}

export function NotAvailable() {
  const { t } = useI18n();
  return <EmptyState icon={Gift} title={t('inviteUnavailable')} />;
}

export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      icon={done ? <Check className="size-4 text-trend-up" /> : <Copy className="size-4" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          toast.success(t('inviteCopied'));
          setTimeout(() => setDone(false), 1800);
        } catch {
          toast.error(t('somethingWentWrong'));
        }
      }}
    >
      {label ?? t('inviteCopy')}
    </Button>
  );
}

export function ReferralStatusPill({ item }: { item: ReferralItem }) {
  const { t } = useI18n();
  const map: Record<string, { tone: string; label: string }> = {
    active: { tone: 'bg-success-soft text-on-success-soft', label: t('inviteStatusActive') },
    pending: { tone: 'bg-notice-soft text-orange', label: t('inviteStatusPending') },
    expired: { tone: 'bg-neutral-soft text-muted', label: t('inviteStatusExpired') },
    rejected: { tone: 'bg-red-soft text-red', label: t('inviteStatusRejected') },
    capped: { tone: 'bg-neutral-soft text-muted', label: t('inviteStatusCapped') },
  };
  const s = map[item.ui_status] ?? map.pending;
  return (
    <span className={cn('inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-medium', s.tone)}>{s.label}</span>
  );
}

export function RulesModal({ open, onClose, rules }: { open: boolean; onClose: () => void; rules?: ReferralRules }) {
  const { t } = useI18n();
  const fmt = useMoney();
  const fallback = useReferralRules();
  const r = rules ?? fallback.data;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('inviteRulesTitle')}
      footer={
        <Button block size="lg" onClick={onClose}>
          {t('inviteGotIt')}
        </Button>
      }
    >
      {!r ? (
        <div className="h-48 animate-pulse rounded-xl bg-tile" />
      ) : (
        <div className="space-y-5">
          <section>
            <p className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-strong">
              <span className="flex size-6 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Sparkles className="size-3.5" />
              </span>
              {t('inviteRulesBusiness')} · {fmt(r.business.bonus)}
            </p>
            <ul className="space-y-2">
              {[
                t('inviteRuleBizSignedUp'),
                t('inviteRuleBizVerified'),
                t('inviteBusinessStep3', {
                  bookings: r.business.required_bookings,
                  clients: r.business.required_clients,
                  days: r.business.days,
                }),
                t('inviteRuleBusinessCap', { cap: r.business.monthly_cap }),
              ].map((line) => (
                <li key={line} className="flex gap-2.5 text-[13.5px] text-strong">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-trend-up" />
                  {line}
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-[12px] bg-tile p-4">
            <p className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold text-strong">
              <ShieldCheck className="size-4 text-primary" />
              {t('inviteGoodToKnow')}
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-muted">
              <li>{t('inviteRuleHold', { hours: r.hold_hours })}</li>
              <li>{t('inviteRuleFraud')}</li>
              <li>{t('inviteRuleExpiry', { months: r.bonus_expiry_months })}</li>
              <li>{t('inviteRuleMinWithdrawal', { min: fmt(r.min_withdrawal) })}</li>
            </ul>
          </section>
        </div>
      )}
    </Modal>
  );
}
