'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, FileSignature, Images, ShieldAlert, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';

import { DocumentRow, LegalFormPicker } from '@/components/onboarding/documents';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Card, ErrorState, Skeleton } from '@/components/ui/display';
import { useConfirm } from '@/components/ui/modal';
import { mediaApi, verificationApi } from '@/lib/api/endpoints';
import { dayMonthYear } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n } from '@/lib/i18n/provider';
import type { RequiredDocument, VenueVerification } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function VerificationPage() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const [busyKind, setBusyKind] = useState<string | null>(null);

  const query = useQuery({ queryKey: qk.verification(venueId), queryFn: () => verificationApi.get(venueId) });
  const forms = useQuery({ queryKey: ['legal-forms'], queryFn: verificationApi.legalForms, staleTime: 10 * 60_000 });
  const refresh = () => client.invalidateQueries({ queryKey: qk.verification(venueId) });

  const setForm = useMutation({
    mutationFn: (code: string) => verificationApi.setLegalForm(venueId, code),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = useMutation({
    mutationFn: () => verificationApi.submit(venueId),
    onSuccess: () => {
      toast.success(t('webSubmitted'));
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const upload = async (doc: RequiredDocument, file: File, replacing?: number) => {
    setBusyKind(doc.code);
    try {
      const media = await mediaApi.upload(file, 'business_document', venueId);
      await verificationApi.addDocument(venueId, {
        kind: doc.code,
        file_path: media.path,
        original_name: media.original_name || file.name,
        mime: media.mime,
        size_bytes: media.size,
      });
      if (replacing) await verificationApi.deleteDocument(venueId, replacing).catch(() => null);
      toast.success(replacing ? t('documentReplaced') : t('uploaded'));
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyKind(null);
    }
  };

  const remove = async (id: number) => {
    const ok = await confirm({ title: t('delete'), confirmLabel: t('delete') });
    if (!ok) return;
    try {
      await verificationApi.deleteDocument(venueId, id);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  if (query.isLoading) {
    return (
      <Page back="/settings" title={t('businessVerification')} width="narrow">
        <Skeleton className="h-96 rounded-2xl" />
      </Page>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Page back="/settings" title={t('businessVerification')} width="narrow">
        <ErrorState title={t('somethingWentWrong')} onRetry={() => query.refetch()} />
      </Page>
    );
  }

  const v = query.data;
  const form = forms.data?.find((f) => f.code === v.legal_form);
  const checklist = v.checklist?.length ? v.checklist : (form?.documents ?? []);

  return (
    <Page back="/settings" title={t('businessVerification')} width="narrow">
      <div className="space-y-5">
        <StatusCard v={v} intl={intl} />

        {(forms.data?.length ?? 0) > 0 && (
          <Card className="p-5 sm:p-6">
            <p className="mb-1 text-[14px] font-semibold text-strong">{t('type')}</p>
            <p className="mb-4 text-[12.5px] text-subtle">{t('entityTypeLocked')}</p>
            <LegalFormPicker
              forms={forms.data!.filter((f) => f.is_active)}
              value={v.legal_form ?? null}
              disabled={!v.can_edit || setForm.isPending}
              onChange={(code) => code !== v.legal_form && setForm.mutate(code)}
            />
          </Card>
        )}

        <Card className="p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[14px] font-semibold text-strong">{t('requiredDocuments')}</p>
            <span className="text-[12.5px] text-subtle">
              {t('uploadedCount', { done: checklist.length - (v.missing?.length ?? 0), total: checklist.length })}
            </span>
          </div>
          <ul className="space-y-2.5">
            {checklist.map((doc) => {
              const uploaded = [...v.documents].reverse().find((d) => d.kind === doc.code) ?? null;
              return (
                <DocumentRow
                  key={doc.code}
                  doc={doc}
                  uploaded={uploaded}
                  busy={busyKind === doc.code}
                  disabled={!v.can_edit && uploaded?.status !== 'rejected'}
                  onPick={(file) => upload(doc, file, uploaded?.id)}
                  onRemove={uploaded && v.can_edit ? () => remove(uploaded.id) : undefined}
                  openHref={uploaded ? verificationApi.documentUrl(venueId, uploaded.id) : null}
                />
              );
            })}
          </ul>
        </Card>

        {(v.photos_required ?? 0) > 0 && (
          <Card className={cn('flex items-center gap-3 p-4', (v.photos_missing ?? 0) > 0 ? 'bg-notice-soft' : '')}>
            <Images className={cn('size-5', (v.photos_missing ?? 0) > 0 ? 'text-orange' : 'text-trend-up')} />
            <p className="flex-1 text-[13.5px] text-strong">
              {(v.photos_missing ?? 0) > 0
                ? t('webPhotosNeeded', { count: v.photos_required!, missing: v.photos_missing! })
                : t('photosMinimumHint', { count: v.photos_required! })}
            </p>
            <Link href="/settings/venue" className="text-[13px] font-semibold text-primary hover:underline">
              {t('webGallery')}
            </Link>
          </Card>
        )}

        {v.contract?.download_path && (
          <Card className="flex items-center gap-3 p-4">
            <FileSignature className="size-5 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-strong">{t('contractTitle')}</p>
              <p className="text-[12.5px] text-subtle">{t('contractSubtitle')}</p>
            </div>
            <a
              href={verificationApi.contractUrl(venueId)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-semibold text-primary hover:underline"
            >
              {t('contractDownload')}
            </a>
          </Card>
        )}

        {(v.status === 'draft' || v.status === 'rejected') && (
          <div className="flex justify-end">
            <Button size="lg" loading={submit.isPending} disabled={!v.can_submit} onClick={() => submit.mutate()}>
              {t('webSubmitForReview')}
            </Button>
          </div>
        )}
      </div>
    </Page>
  );
}

function StatusCard({ v, intl }: { v: VenueVerification; intl: string }) {
  const { t } = useI18n();
  const config = {
    draft: { icon: Clock, tone: 'bg-tile text-muted', title: t('verificationDraft'), hint: t('verificationDraftHint') },
    submitted: { icon: Clock, tone: 'bg-info-soft text-on-info-soft', title: t('verificationSubmitted'), hint: t('verificationSubmittedHint') },
    approved: { icon: ShieldCheck, tone: 'bg-verified-soft text-on-success-soft', title: t('verificationApproved'), hint: t('verificationApprovedHint') },
    rejected: { icon: ShieldAlert, tone: 'bg-red-soft text-red', title: t('verificationRejected'), hint: t('verificationRejectedHint') },
  }[v.status] ?? { icon: Clock, tone: 'bg-tile text-muted', title: v.status, hint: '' };
  const Icon = config.icon;

  const steps = [
    { title: t('verificationStepDraft'), done: v.status !== 'draft' },
    { title: t('verificationStepPending'), done: v.status === 'approved' || v.status === 'rejected', current: v.status === 'submitted' },
    { title: t('verificationStepResult'), done: v.status === 'approved', current: v.status === 'rejected' },
  ];

  return (
    <Card className="overflow-hidden">
      <div className={cn('flex items-start gap-3 p-5', config.tone)}>
        <Icon className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="text-[15px] font-semibold">{config.title}</p>
          <p className="mt-0.5 text-[13px] opacity-90">{config.hint}</p>
          {v.rejection_reason && <p className="mt-2 text-[13px] font-medium">{v.rejection_reason}</p>}
          {v.submitted_at && <p className="mt-1 text-[12px] opacity-75">{dayMonthYear(v.submitted_at, intl)}</p>}
        </div>
      </div>
      <ol className="grid grid-cols-3 gap-2 p-4">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                s.done ? 'bg-trend-up text-white' : s.current ? 'bg-orange text-white' : 'bg-tile-strong text-subtle',
              )}
            >
              {s.done ? <CheckCircle2 className="size-4" /> : i + 1}
            </span>
            <span className="truncate text-[12.5px] font-medium text-strong">{s.title}</span>
          </li>
        ))}
      </ol>
      {v.status !== 'approved' && (
        <p className="border-t border-divider px-5 py-3 text-[12.5px] text-subtle">{t('verificationBlocksAppHint')}</p>
      )}
    </Card>
  );
}
