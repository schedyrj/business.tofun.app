'use client';

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, MessageSquareQuote, Star } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Avatar, Card, Chips, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui/display';
import { Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { reviewsApi } from '@/lib/api/endpoints';
import { dayMonthYear, number } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { Review } from '@/lib/types';
import { cn } from '@/lib/utils';

const PER_PAGE = 20;

export default function ReviewsPage() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const [rating, setRating] = useState<number | null>(null);
  const [reporting, setReporting] = useState<Review | null>(null);

  const summary = useQuery({ queryKey: qk.reviewSummary(venueId), queryFn: () => reviewsApi.summary(venueId) });
  const list = useInfiniteQuery({
    queryKey: qk.reviews(venueId, rating),
    queryFn: ({ pageParam }) => reviewsApi.list(venueId, { rating: rating ?? undefined, per_page: PER_PAGE, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.meta.has_more ? pages.length + 1 : undefined),
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Page title={t('reviews')} subtitle={t('reviewsSubtitle')}>
      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <Card className="p-6 lg:sticky lg:top-6">
          {summary.isLoading ? (
            <Skeleton className="h-56" />
          ) : summary.isError ? (
            <ErrorState title={t('reviewsNotLoaded')} onRetry={() => summary.refetch()} className="py-6" />
          ) : (
            <>
              <div className="text-center">
                <p className="text-[48px] leading-none font-bold text-strong tabular">{summary.data!.average.toFixed(1)}</p>
                <Stars value={summary.data!.average} className="mt-3 justify-center" size={18} />
                <p className="mt-2 text-[13px] text-muted">{t('basedOnReviews', { count: number(summary.data!.total_count, intl) })}</p>
              </div>
              <div className="mt-6 space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = summary.data!.distribution[String(star)] ?? 0;
                  const pct = summary.data!.total_count ? (count / summary.data!.total_count) * 100 : 0;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(rating === star ? null : star)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-[12.5px] transition hover:bg-tile',
                        rating === star && 'bg-tile',
                      )}
                    >
                      <span className="w-3 font-semibold text-strong tabular">{star}</span>
                      <Star className="size-3.5 fill-amber text-amber" />
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-tile-strong">
                        <span className="block h-full rounded-full bg-amber transition-all" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="w-8 text-right text-muted tabular">{count}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </Card>

        <div>
          <Chips<number | 0>
            className="mb-4"
            value={rating ?? 0}
            onChange={(v) => setRating(v === 0 ? null : v)}
            options={[
              { value: 0, label: t('filterAll') },
              ...[5, 4, 3, 2, 1].map((s) => ({ value: s, label: `${s} ★` })),
            ]}
          />
          {list.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-32 rounded-2xl" />
              ))}
            </div>
          ) : list.isError ? (
            <ErrorState title={t('reviewsNotLoaded')} onRetry={() => list.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState icon={MessageSquareQuote} title={rating ? t('webNoReviewsMatch') : t('noReviewsYet')} />
          ) : (
            <div className="space-y-3">
              {items.map((r) => (
                <Card key={r.id} className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar src={r.customer_photo_url} name={r.customer_name} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-strong">{r.customer_name}</p>
                        <span className="text-[12px] text-subtle">{dayMonthYear(r.created_at, intl)}</span>
                      </div>
                      <Stars value={r.rating} className="mt-1" />
                      {(r.service_name || r.staff_name) && (
                        <p className="mt-1 text-[12.5px] text-subtle">{[r.service_name, r.staff_name].filter(Boolean).join(' · ')}</p>
                      )}
                      {r.comment && <p className="mt-3 text-[14px] leading-relaxed whitespace-pre-line text-strong">{r.comment}</p>}
                      <div className="mt-3 flex items-center justify-end gap-2">
                        {r.report ? (
                          <Pill tone="neutral">{r.report.status === 'reviewed' ? t('reportReviewed') : t('reportPending')}</Pill>
                        ) : (
                          <Button variant="ghost" size="sm" icon={<Flag className="size-3.5" />} onClick={() => setReporting(r)}>
                            {t('reportReview')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
              {list.hasNextPage && (
                <div className="flex justify-center pt-2">
                  <Button variant="outline" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>
                    {t('webLoadMore')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <ReportModal review={reporting} onClose={() => setReporting(null)} />
    </Page>
  );
}

function Stars({ value, className, size = 14 }: { value: number; className?: string; size?: number }) {
  return (
    <span className={cn('flex gap-0.5', className)} aria-label={`${value}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i <= Math.round(value) ? 'fill-amber text-amber' : 'fill-tile-strong text-tile-strong'}
        />
      ))}
    </span>
  );
}

const REASONS: { value: string; label: MessageKey }[] = [
  { value: 'spam', label: 'reportReasonSpam' },
  { value: 'offensive', label: 'reportReasonOffensive' },
  { value: 'not_a_customer', label: 'reportReasonNotACustomer' },
  { value: 'wrong_venue', label: 'reportReasonWrongVenue' },
  { value: 'personal_data', label: 'reportReasonPersonalData' },
  { value: 'other', label: 'reportReasonOther' },
];

function ReportModal({ review, onClose }: { review: Review | null; onClose: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [reason, setReason] = useState('spam');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const noteMissing = reason === 'other' && !note.trim();

  const submit = async () => {
    if (!review || noteMissing) return;
    setBusy(true);
    try {
      await reviewsApi.report(venueId, review.id, { reason, note: note.trim() || undefined });
      toast.success(t('reportSent'));
      client.invalidateQueries({ queryKey: ['reviews', venueId] });
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REVIEW_ALREADY_REPORTED') toast.error(t('reportAlreadySent'));
      else if (error instanceof ApiError && error.code === 'FEATURE_DISABLED') toast.error(t('reportDisabled'));
      else toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!review}
      onClose={onClose}
      size="sm"
      title={t('reportReview')}
      description={t('reportReviewHint')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="danger" loading={busy} disabled={noteMissing} onClick={submit}>
            {t('reportReview')}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {REASONS.map((r) => (
          <label
            key={r.value}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 py-3 text-[14px] transition',
              reason === r.value ? 'border-primary bg-primary-soft/40 text-strong' : 'border-border text-muted hover:border-subtle',
            )}
          >
            <input type="radio" name="reason" checked={reason === r.value} onChange={() => setReason(r.value)} className="size-4 accent-primary" />
            {t(r.label)}
          </label>
        ))}
        <div className="pt-2">
          <Textarea
            label={t('notes')}
            optionalLabel={reason === 'other' ? undefined : t('optional')}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={500}
            error={noteMissing && note.length > 0 ? t('reportNoteRequired') : null}
          />
        </div>
        <p className="rounded-[10px] bg-notice-soft px-3.5 py-2.5 text-[12.5px] text-strong">{t('reportReviewNote')}</p>
      </div>
    </Modal>
  );
}
