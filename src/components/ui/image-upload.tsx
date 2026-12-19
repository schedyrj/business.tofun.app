'use client';

import { ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { mediaApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useT } from '@/lib/i18n/provider';
import type { MediaCollection, UploadedMedia } from '@/lib/types';
import { cn } from '@/lib/utils';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic';
const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Şəkil yükləmə: əvvəl `/storage/upload` (açar qayıdır), sonra açar sahibi
 * olan uc-a göndərilir. Bu komponent yalnız birinci addımı edir.
 */
export function useUpload(collection: MediaCollection, venueId?: number) {
  const t = useT();
  const errorMessage = useErrorMessage();
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File): Promise<UploadedMedia | null> => {
    if (file.size > MAX_BYTES) {
      toast.error(t('webPhotoHint'));
      return null;
    }
    setUploading(true);
    try {
      return await mediaApi.upload(file, collection, venueId);
    } catch (error) {
      toast.error(errorMessage(error, t('photoUploadFailed')));
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { upload, uploading };
}

export function ImageUpload({
  value,
  onChange,
  collection,
  venueId,
  shape = 'square',
  className,
  label,
}: {
  /** Göstərilən URL (yeni yüklənibsə — onun URL-i). */
  value: string | null;
  onChange: (media: { path: string | null; url: string | null }) => void;
  collection: MediaCollection;
  venueId?: number;
  shape?: 'square' | 'circle' | 'wide';
  className?: string;
  label?: string;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useUpload(collection, venueId);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const media = await upload(file);
    if (media) onChange({ path: media.path, url: media.url ?? URL.createObjectURL(file) });
  };

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          'group relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-dashed border-border bg-tile text-subtle transition hover:border-primary hover:text-primary',
          shape === 'circle' ? 'size-20 rounded-full' : shape === 'wide' ? 'aspect-[16/9] w-full rounded-2xl' : 'size-20 rounded-2xl',
          value && 'border-solid',
        )}
        aria-label={label ?? t('addPhoto')}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <ImagePlus className="size-6" />
        )}
        {uploading && (
          <span className="absolute inset-0 flex items-center justify-center bg-overlay text-white">
            <Loader2 className="size-5 animate-spin" />
          </span>
        )}
      </button>
      {shape !== 'wide' && (
        <div className="min-w-0">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="h-8 rounded-[9px] border border-border bg-card px-3 text-[13px] font-semibold text-strong shadow-button hover:bg-tile"
            >
              {value ? t('changePhoto') : (label ?? t('addPhoto'))}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange({ path: null, url: null })}
                className="flex size-8 items-center justify-center rounded-[9px] text-subtle hover:bg-red-soft hover:text-red"
                aria-label={t('webRemove')}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[12px] text-subtle">{uploading ? t('webUploading') : t('webPhotoHint')}</p>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
