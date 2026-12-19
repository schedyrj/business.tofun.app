'use client';

import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, MessageCircle, MessageSquareText, Send, Share2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { CopyButton, NotAvailable, useMoney, useReferralHub } from '@/components/referral/shared';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { PhoneInput } from '@/components/ui/phone-input';
import { isApiError } from '@/lib/api/client';
import { referralApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useInviteEarn, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

export default function InviteBusinessPage() {
  const { t } = useI18n();
  const fmt = useMoney();
  const venueId = useVenueId();
  const { enabled } = useInviteEarn();
  const hub = useReferralHub();
  const errorMessage = useErrorMessage();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: () => referralApi.sendSms(venueId, `+994${phone.replace(/\D/g, '')}`),
    onSuccess: (res) => {
      toast.success(t('inviteSmsSent', { phone: res.phone || `+994 ${phone}` }));
      setPhone('');
    },
    onError: (error) => {
      if (!isApiError(error)) return toast.error(errorMessage(error));
      switch (error.code) {
        case 'PHONE_INVALID':
          return setPhoneError(t('invitePhoneInvalid'));
        case 'SMS_RECENTLY_SENT': {
          const minutes = Number(error.details?.retry_after_minutes ?? 0);
          const time =
            minutes >= 60
              ? t('inviteHoursShort', { hours: Math.ceil(minutes / 60) })
              : t('inviteMinutesShort', { minutes: Math.max(1, minutes) });
          return setPhoneError(t('inviteSmsRecentlySent', { time }));
        }
        case 'BUSINESS_ALREADY_ON_TOFUN':
          return setPhoneError(t('inviteAlreadyOnTofun'));
        case 'SMS_BUSY':
          return toast.error(t('inviteSmsBusy'));
        case 'SMS_DAILY_LIMIT':
          return toast.error(t('inviteSmsDailyLimit'));
        case 'SMS_NOT_SENT':
          return toast.error(t('inviteSmsNotSent'));
        case 'FEATURE_DISABLED':
          return toast.error(t('inviteUnavailable'));
        default:
          return toast.error(errorMessage(error));
      }
    },
  });

  if (!enabled) {
    return (
      <Page back="/referral" title={t('inviteBusinessTitle')} width="narrow">
        <NotAvailable />
      </Page>
    );
  }

  const data = hub.data;
  const link = data?.links.business ?? '';
  const message = data ? t('inviteBusinessMessage', { link, code: data.code }) : '';
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: t('inviteShareSubject'), text: message });
      } catch {
        /* istifadəçi bağladı */
      }
    } else {
      await navigator.clipboard.writeText(message).catch(() => null);
      toast.success(t('inviteCopied'));
    }
  };

  return (
    <Page back="/referral" title={t('inviteBusinessTitle')} width="narrow">
      {hub.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : hub.isError || !data ? (
        <ErrorState title={t('inviteHubNotLoaded')} onRetry={() => hub.refetch()} />
      ) : (
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="bg-primary-soft px-5 py-6 text-center sm:px-6">
              <p className="text-[34px] leading-none font-bold text-primary">{fmt(data.programs.business.bonus)}</p>
              <p className="mx-auto mt-2 max-w-sm text-[13.5px] text-strong">{t('inviteBusinessHeroBody')}</p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="mb-3 text-[14px] font-semibold text-strong">{t('inviteBusinessActiveTitle')}</p>
              <ol className="space-y-3">
                {[
                  t('inviteBusinessStep1'),
                  t('inviteBusinessStep2'),
                  t('inviteBusinessStep3', {
                    bookings: data.rules.business.required_bookings,
                    clients: data.rules.business.required_clients,
                    days: data.rules.business.days,
                  }),
                ].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tile text-[12px] font-semibold text-strong">
                      {i + 1}
                    </span>
                    <span className="text-[13.5px] text-strong">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 flex gap-2 text-[12.5px] font-medium text-trend-up">
                <CheckCircle2 className="size-4 shrink-0" />
                {t('inviteBusinessPayout', { amount: fmt(data.programs.business.bonus), hours: data.rules.hold_hours })}
              </p>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2 rounded-[10px] border border-border bg-tile px-3.5 py-2.5">
              <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-strong">{link}</span>
              <CopyButton value={link} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[13px] text-muted">{t('inviteCodeLabel', { code: data.code })}</span>
              <CopyButton value={data.code} className="h-8" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <ShareTile
                icon={<MessageCircle className="size-5" />}
                label={t('inviteShareWhatsApp')}
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              />
              <ShareTile icon={<MessageSquareText className="size-5" />} label={t('inviteShareSms')} href={`sms:?&body=${encodeURIComponent(message)}`} />
              <button
                type="button"
                onClick={share}
                className="flex flex-col items-center gap-1.5 rounded-[12px] bg-tile py-3 text-[12.5px] font-medium text-strong transition hover:bg-tile-strong"
              >
                <Share2 className="size-5" />
                {t('inviteShareMore')}
              </button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <p className="text-[14px] font-semibold text-strong">{t('inviteSmsSection')}</p>
            <p className="mt-0.5 mb-4 text-[12.5px] text-subtle">{t('inviteSmsHint', { hours: data.rules.sms_cooldown_hours })}</p>
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-start"
              onSubmit={(e) => {
                e.preventDefault();
                if (phone.replace(/\D/g, '').length !== 9) return setPhoneError(t('invitePhoneInvalid'));
                send.mutate();
              }}
            >
              <div className="flex-1">
                <PhoneInput
                  value={phone}
                  onChange={(v) => {
                    setPhone(v);
                    setPhoneError(null);
                  }}
                  error={phoneError}
                />
              </div>
              <Button type="submit" size="lg" loading={send.isPending} icon={<Send className="size-4" />}>
                {t('inviteSend')}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </Page>
  );
}

function ShareTile({ icon, label, href }: { icon: React.ReactNode; label: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-col items-center gap-1.5 rounded-[12px] bg-tile py-3 text-[12.5px] font-medium text-strong transition hover:bg-tile-strong"
    >
      {icon}
      {label}
    </a>
  );
}
