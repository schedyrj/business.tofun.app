'use client';

import { CheckCircle2, ExternalLink, FileText, Loader2, PlayCircle, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';

import { Pill } from '@/components/ui/display';
import { fileSize } from '@/lib/format';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { RequiredDocument, VenueDocument } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Sənəd kodu → ARB açarı. Server etiket göndərməsə, bunlar işlənir. */
const DOC_LABELS: Record<string, MessageKey> = {
  tax_certificate: 'docTaxId',
  owner_id: 'docRepresentativeId',
  company_charter: 'docCompanyCharter',
  state_registration: 'docStateRegistration',
  founder_id: 'docFounderId',
  ubo_id: 'docUboId',
  bank_details: 'docBankDetails',
  activity_proof: 'docActivityProof',
  premises_proof: 'docWorkplaceProof',
  legal_questionnaire: 'docLegalQuestionnaire',
};

export const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,image/*';

export function useDocLabel() {
  const { t } = useI18n();
  return (doc: { code: string; label?: string | null }) =>
    doc.label || (DOC_LABELS[doc.code] ? t(DOC_LABELS[doc.code]) : doc.code);
}

export type LocalFile = { file: File; name: string; size: number };

/**
 * Bir sənəd sətri. Ya serverdəki sənədi (`uploaded`), ya da hələ yüklənməmiş
 * yerli faylı (`local`) göstərir — onboarding-də məkan hələ yoxdur.
 */
export function DocumentRow({
  doc,
  uploaded,
  local,
  busy,
  disabled,
  onPick,
  onRemove,
  openHref,
}: {
  doc: RequiredDocument;
  uploaded?: VenueDocument | null;
  local?: LocalFile | null;
  busy?: boolean;
  disabled?: boolean;
  onPick: (file: File) => void;
  onRemove?: () => void;
  openHref?: string | null;
}) {
  const { t } = useI18n();
  const label = useDocLabel();
  const input = useRef<HTMLInputElement>(null);
  const rejected = uploaded?.status === 'rejected';
  const done = (!!uploaded && !rejected) || !!local;
  const maxMb = doc.max_size_mb ?? 15;

  const pick = (file?: File) => {
    if (!file) return;
    if (file.size > maxMb * 1024 * 1024) return void toast.error(t('webFileTooLarge', { mb: maxMb }));
    onPick(file);
  };

  return (
    <li className={cn('rounded-[14px] border p-4 transition', rejected ? 'border-red/40 bg-red-soft/40' : done ? 'border-divider bg-verified-soft/40' : 'border-border bg-card')}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-[10px]',
            done ? 'bg-verified-soft text-on-success-soft' : rejected ? 'bg-red-soft text-red' : 'bg-tile text-subtle',
          )}
        >
          {done ? <CheckCircle2 className="size-5" /> : <FileText className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[14px] font-semibold text-strong">{label(doc)}</p>
            {rejected ? (
              <Pill tone="danger">{t('verificationRejected')}</Pill>
            ) : done ? (
              <Pill tone="success">{t('uploaded')}</Pill>
            ) : doc.is_required ? (
              <Pill tone="warning">{t('required')}</Pill>
            ) : (
              <Pill tone="neutral">{t('optional')}</Pill>
            )}
          </div>
          {doc.description && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{doc.description}</p>}
          {rejected && <p className="mt-1 text-[12.5px] text-red">{uploaded?.note || t('documentRejectedNoNote')}</p>}
          {(uploaded || local) && (
            <p className="mt-1.5 truncate text-[12px] text-subtle">
              {local ? `${local.name} · ${fileSize(local.size)}` : `${uploaded!.original_name ?? ''}${uploaded!.size_bytes ? ` · ${fileSize(uploaded!.size_bytes)}` : ''}`}
            </p>
          )}
          {(doc.sample_url || doc.video_url) && (
            <div className="mt-2 flex gap-3 text-[12px] font-medium">
              {doc.sample_url && (
                <a href={doc.sample_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                  <ExternalLink className="size-3.5" />
                  {t('sample')}
                </a>
              )}
              {doc.video_url && (
                <a href={doc.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                  <PlayCircle className="size-3.5" />
                  {t('video')}
                </a>
              )}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {busy ? (
            <Loader2 className="size-5 animate-spin text-subtle" />
          ) : (
            <>
              {openHref && (
                <a
                  href={openHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-tile hover:text-strong"
                  aria-label={t('documentTitle')}
                >
                  <ExternalLink className="size-4" />
                </a>
              )}
              {onRemove && (uploaded || local) && !disabled && (
                <button
                  type="button"
                  onClick={onRemove}
                  className="flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-red-soft hover:text-red"
                  aria-label={t('delete')}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
              {!disabled && (!done || rejected || uploaded?.can_replace) && (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-border bg-card px-2.5 text-[12.5px] font-semibold text-strong shadow-button hover:bg-tile"
                >
                  {done || rejected ? <RefreshCw className="size-3.5" /> : <Upload className="size-3.5" />}
                  {done || rejected ? t('replaceDocument') : t('documentFromFiles')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </li>
  );
}

export function LegalFormPicker({
  forms,
  value,
  onChange,
  disabled,
}: {
  forms: { code: string; label?: string | null; description?: string | null }[];
  value: string | null;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {forms.map((f) => {
        const active = f.code === value;
        return (
          <button
            key={f.code}
            type="button"
            disabled={disabled}
            onClick={() => onChange(f.code)}
            className={cn(
              'rounded-[14px] border-2 p-4 text-left transition disabled:opacity-60',
              active ? 'border-primary bg-primary-soft/40' : 'border-border hover:border-subtle',
            )}
          >
            <p className="text-[14px] font-semibold text-strong">{f.label || f.code}</p>
            {f.description && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{f.description}</p>}
          </button>
        );
      })}
    </div>
  );
}
