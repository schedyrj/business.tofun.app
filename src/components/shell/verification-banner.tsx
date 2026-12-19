'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PartyPopper, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { verificationApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';

/**
 * Təsdiqlənməmiş məkan müştəriyə görünmür. Mobil tətbiq bu müddətdə ayrıca
 * ekran göstərir; vebdə iş davam etsin deyə (saatlar, xidmətlər, komanda)
 * yuxarıda zolaq və təsdiqdən sonra bir dəfə "Təbriklər" pəncərəsi var.
 */
export function VerificationBanner() {
  const { t } = useI18n();
  const venueId = useVenueId();
  const pathname = usePathname();
  const { isOwner } = useAccess();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const query = useQuery({
    queryKey: qk.verification(venueId),
    queryFn: () => verificationApi.get(venueId),
    enabled: isOwner && venueId > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const accept = useMutation({
    mutationFn: () => verificationApi.acceptContract(venueId),
    onSuccess: () => client.invalidateQueries({ queryKey: qk.verification(venueId) }),
    onError: (e) => toast.error(errorMessage(e, t('welcomeStartFailed'))),
  });

  const v = query.data;
  if (!v || !v.available) return null;

  if (v.status === 'approved') {
    if (!v.needs_contract_ack) return null;
    return (
      <Modal open onClose={() => undefined} dismissible={false} size="sm">
        <div className="pt-2 text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-verified-soft text-on-success-soft">
            <PartyPopper className="size-8" />
          </div>
          <h2 className="text-[20px] font-bold text-strong">{t('welcomeApprovedTitle')}</h2>
          <p className="mt-2 text-[14px] text-muted">{t('welcomeApprovedBody')}</p>
          {v.contract?.download_path && (
            <a
              href={verificationApi.contractUrl(venueId)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex items-center justify-between rounded-[12px] bg-tile px-4 py-3 text-left"
            >
              <span>
                <span className="block text-[14px] font-medium text-strong">{t('welcomeContractTitle')}</span>
                <span className="block text-[12px] text-subtle">{t('welcomeContractHint')}</span>
              </span>
              <span className="text-[13px] font-semibold text-primary">{t('read')}</span>
            </a>
          )}
          <Button className="mt-6" block size="lg" loading={accept.isPending} onClick={() => accept.mutate()}>
            {t('welcomeStart')}
          </Button>
        </div>
      </Modal>
    );
  }

  // Söhbət ekranı tam hündürlükdədir — zolaq yazma sahəsini aşağı itələyərdi.
  if (pathname.startsWith('/verification') || pathname.startsWith('/messages')) return null;

  return (
    <div className="border-b border-notice-soft bg-notice-soft">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <ShieldAlert className="size-4 shrink-0 text-orange" />
        <p className="min-w-0 flex-1 text-[13px] font-medium text-strong">
          {v.status === 'submitted' ? t('webVerificationBanner') : t('webVerificationBannerDraft')}
          {v.status === 'rejected' && ` · ${t('verificationRejectedHint')}`}
        </p>
        <Link href="/verification" className="text-[13px] font-semibold text-orange hover:underline">
          {t('webOpenVerification')}
        </Link>
      </div>
    </div>
  );
}
