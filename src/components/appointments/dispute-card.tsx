'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Scale, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/display';
import { Textarea } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { api, isApiError } from '@/lib/api/client';
import { dayMonthTime } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * Ləğv və gəlməmə (v2) mübahisəsi. Proqram serverdə söndürülüb
 * (`POLICY_FEES_ENABLED=false`) — o vaxta qədər `appointment.policy` gəlmir və
 * bu kart heç görünmür. Açılanda cavab BİR DƏFƏ verilir: mətn + ən çox 3 şəkil.
 */
type Dispute = {
  id: number;
  status: 'open' | 'in_review' | 'accepted' | 'rejected' | string;
  reason?: string | null;
  description?: string | null;
  photos?: number;
  opened_at?: string | null;
  reply_due_at?: string | null;
  decision_due_at?: string | null;
  business_reply?: string | null;
  business_photos?: number;
  decision_note?: string | null;
};

const REASONS: Record<string, MessageKey> = {
  i_was_there: 'policyReasonIWasThere',
  cancelled_in_time: 'policyReasonCancelledInTime',
  venue_cancelled: 'policyReasonVenueCancelled',
  emergency: 'policyReasonEmergency',
  other: 'policyReasonOther',
};

const MAX_PHOTOS = 3;

export function DisputeCard({ appointmentId, policy }: { appointmentId: number; policy?: Record<string, unknown> | null }) {
  const { t, intl } = useI18n();
  const [open, setOpen] = useState(false);
  const dispute = (policy?.dispute ?? null) as Dispute | null;
  const canReply = Boolean((policy?.actions as Record<string, unknown> | undefined)?.reply_dispute);
  if (!dispute) return null;

  const status = (() => {
    switch (dispute.status) {
      case 'open':
        return dispute.reply_due_at
          ? t('policyDisputeOpen', { date: dayMonthTime(dispute.reply_due_at, intl) })
          : t('policyDisputeOpenNoReply');
      case 'in_review':
        return dispute.decision_due_at
          ? t('policyDisputeInReview', { date: dayMonthTime(dispute.decision_due_at, intl) })
          : t('policyDisputeInReviewNoDate');
      case 'accepted':
        return t('policyDisputeAccepted');
      default:
        return t('policyDisputeRejected');
    }
  })();
  const tone =
    dispute.status === 'open' ? 'bg-notice-soft text-orange' : dispute.status === 'accepted' ? 'bg-red-soft text-red' : 'bg-info-soft text-on-info-soft';

  return (
    <Card className="overflow-hidden">
      <div className={cn('flex items-center gap-2.5 px-5 py-3 text-[13.5px] font-semibold', tone)}>
        <Scale className="size-4" />
        {status}
      </div>
      <div className="space-y-3 p-5">
        <Line label={t('reason')} value={t(REASONS[dispute.reason ?? ''] ?? 'policyReasonOther')} />
        {dispute.description && <p className="text-[13.5px] leading-relaxed whitespace-pre-line text-strong">{dispute.description}</p>}
        {!!dispute.photos && <p className="text-[12.5px] text-subtle">{t('policyPhotosCount', { count: dispute.photos })}</p>}
        {dispute.business_reply && <Line label={t('policyDisputeYourAnswer')} value={dispute.business_reply} />}
        {dispute.decision_note && <Line label={t('policyDecisionNoteLabel')} value={dispute.decision_note} />}
        {canReply && !dispute.business_reply && (
          <Button onClick={() => setOpen(true)}>{t('policyDisputeAnswer')}</Button>
        )}
      </div>
      {open && <ReplyModal appointmentId={appointmentId} dispute={dispute} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[12px] text-subtle">{label}</p>
      <p className="text-[14px] whitespace-pre-line text-strong">{value}</p>
    </div>
  );
}

function ReplyModal({ appointmentId, dispute, onClose }: { appointmentId: number; dispute: Dispute; onClose: () => void }) {
  const { t, intl } = useI18n();
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const send = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('text', text.trim());
      photos.forEach((p) => form.append('photos[]', p, p.name));
      return api.upload(`/booking/${appointmentId}/dispute/reply`, form);
    },
    onSuccess: () => {
      toast.success(t('policyReplySent'));
      client.invalidateQueries({ queryKey: ['appointment', appointmentId] });
      onClose();
    },
    onError: (e) => {
      const map: Record<string, MessageKey> = {
        DISPUTE_ALREADY_ANSWERED: 'policyReplyAlreadyAnswered',
        DISPUTE_REPLY_CLOSED: 'policyReplyClosed',
        DISPUTE_NOT_FOUND: 'policyReplyNotFound',
        DISPUTE_PHOTO_INVALID: 'policyReplyPhotoInvalid',
        DISPUTE_PHOTO_UPLOAD_FAILED: 'policyReplyPhotoUpload',
      };
      toast.error(isApiError(e) && map[e.code] ? t(map[e.code]) : errorMessage(e));
    },
  });

  const close = async () => {
    if (text.trim() || photos.length) {
      const ok = await confirm({
        title: t('policyReplyDiscardTitle'),
        message: t('policyReplyDiscardBody'),
        confirmLabel: t('policyReplyDiscard'),
      });
      if (!ok) return;
    }
    onClose();
  };

  const tooShort = text.trim().length < 2;

  return (
    <Modal
      open
      onClose={close}
      title={t('policyReplyTitle')}
      description={
        dispute.reply_due_at ? t('policyReplyDeadline', { date: dayMonthTime(dispute.reply_due_at, intl) }) : t('policyReplyOnce')
      }
      footer={
        <Button
          block
          size="lg"
          loading={send.isPending}
          onClick={() => {
            setSubmitted(true);
            if (!tooShort) send.mutate();
          }}
        >
          {t('policyReplySend')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Textarea
          label={t('policyReplyYourSide')}
          placeholder={t('policyReplyHint')}
          rows={5}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          error={submitted && tooShort ? t('policyReplyTooShort') : null}
        />
        <div>
          <p className="mb-2 text-[13px] font-medium text-strong">{t('policyReplyPhotos', { max: MAX_PHOTOS })}</p>
          <div className="flex flex-wrap gap-2">
            {previews.map((src, i) => (
              <div key={src} className="relative size-20 overflow-hidden rounded-[10px] bg-tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={t('delete')}
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-border text-subtle transition hover:bg-tile">
                <ImagePlus className="size-5" />
                <span className="text-[11px]">{t('chatAddPhoto')}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setPhotos((p) => [...p, file].slice(0, MAX_PHOTOS));
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
