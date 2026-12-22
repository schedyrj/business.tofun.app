'use client';

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, MessageSquareQuote, Pencil, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { RestaurantOnly } from '@/components/dining/restaurant-only';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Avatar, Card, Chips, EmptyState, ErrorState, Pill, Skeleton } from '@/components/ui/display';
import { Textarea } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { ApiError } from '@/lib/api/client';
import { diningReviewApi, type DiningReview } from '@/lib/api/dining';
import { dayMonthYear, number } from '@/lib/format';
import { dqk } from '@/lib/hooks/dining';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useAccess, useVenueId } from '@/lib/hooks/venue';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * RESTORAN RƏYLƏRİ (S8) — qonaq masadan sonra tətbiqdə yazır. Restoran
 * rəyi dəyişə və silə bilməz: açıq cavab yazır, ya da ToFun-a şikayət edir.
 */
export default function DiningReviewsPage() {
  return (
    <RestaurantOnly>
      <Reviews />
    </RestaurantOnly>
  );
}

type Filter = 'all' | 'unreplied' | 1 | 2 | 3 | 4 | 5;

function Reviews() {
  const { t, intl } = useI18n();
  const venueId = useVenueId();
  const { can } = useAccess();
  const canAnswer = can('settings.manage');
  const [filter, setFilter] = useState<Filter>('all');
  const [replying, setReplying] = useState<DiningReview | null>(null);
  const [reporting, setReporting] = useState<DiningReview | null>(null);
  const confirm = useConfirm();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();

  const rating = typeof filter === 'number' ? filter : null;
  const replied = filter === 'unreplied' ? false : null;

  const list = useInfiniteQuery({
    queryKey: dqk.reviews(venueId, String(filter)),
    queryFn: ({ pageParam }) => diningReviewApi.list(venueId, { rating, replied, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page * last.meta.per_page < last.meta.total ? last.meta.page + 1 : undefined),
    enabled: venueId > 0,
  });
  const summary = list.data?.pages[0]?.summary;
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const refresh = () => client.invalidateQueries({ queryKey: ['dining-reviews', venueId] });

  const removeReply = async (r: DiningReview) => {
    const ok = await confirm({ title: t('dnRevDeleteReply'), tone: 'danger', confirmLabel: t('dnRevDeleteReply') });
    if (!ok) return;
    try {
      await diningReviewApi.deleteReply(venueId, r.id);
      toast.success(t('dnRevReplyDeleted'));
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Page title={t('reviews')} subtitle={summary && summary.unreplied > 0 ? t('dnRevWaiting', { count: summary.unreplied }) : t('reviewsSubtitle')}>
      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        <Card className="p-6 lg:sticky lg:top-6">
          {!summary ? (
            list.isError ? (
              <ErrorState title={t('reviewsNotLoaded')} onRetry={() => list.refetch()} className="py-6" />
            ) : (
              <Skeleton className="h-56" />
            )
          ) : (
            <>
              <div className="text-center">
                <p className="text-[48px] leading-none font-bold text-strong tabular">{summary.average.toFixed(1)}</p>
                <Stars value={summary.average} className="mt-3 justify-center" size={18} />
                <p className="mt-2 text-[13px] text-muted">{t('basedOnReviews', { count: number(summary.count, intl) })}</p>
              </div>
              {(summary.food != null || summary.service != null || summary.ambience != null) && (
                <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                  {(
                    [
                      ['dnRevFood', summary.food],
                      ['dnRevService', summary.service],
                      ['dnRevAmbience', summary.ambience],
                    ] as [MessageKey, number | null][]
                  ).map(([label, value]) => (
                    <div key={label} className="rounded-[10px] bg-tile px-2 py-2.5">
                      <p className="text-[16px] font-semibold text-strong tabular">{value == null ? '—' : value.toFixed(1)}</p>
                      <p className="mt-0.5 text-[11.5px] text-muted">{t(label)}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-6 space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = summary.distribution[String(star)] ?? 0;
                  const pct = summary.count ? (count / summary.count) * 100 : 0;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFilter(filter === star ? 'all' : (star as Filter))}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-[12.5px] transition hover:bg-tile',
                        filter === star && 'bg-tile',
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
          <Chips<Filter>
            className="mb-4"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t('filterAll') },
              { value: 'unreplied', label: summary ? `${t('dnRevUnreplied')} · ${summary.unreplied}` : t('dnRevUnreplied') },
              ...([5, 4, 3, 2, 1] as const).map((s) => ({ value: s as Filter, label: `${s} ★` })),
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
            <EmptyState icon={MessageSquareQuote} title={filter === 'all' ? t('dnRevEmpty') : t('dnRevNoMatch')} />
          ) : (
            <div className="space-y-3">
              {items.map((r) => {
                const name = r.author?.name ?? t('dnRevAnonymous');
                const parts = (
                  [
                    ['dnRevFood', r.food],
                    ['dnRevService', r.service],
                    ['dnRevAmbience', r.ambience],
                  ] as [MessageKey, number | null][]
                ).filter(([, v]) => v != null);
                return (
                  <Card key={r.id} className={cn('p-5', r.hidden && 'opacity-60')}>
                    <div className="flex items-start gap-3">
                      <Avatar src={r.author?.photo_url ?? null} name={name} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[14px] font-semibold text-strong">{name}</p>
                          <span className="text-[12px] text-subtle">{r.created_at ? dayMonthYear(r.created_at, intl) : ''}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Stars value={r.rating} />
                          {parts.map(([label, v]) => (
                            <span key={label} className="text-[12px] text-muted">
                              {t(label)} <span className="font-semibold text-strong tabular">{v}</span>
                            </span>
                          ))}
                        </div>
                        <p className="mt-1 text-[12.5px] text-subtle">
                          {t('dnRevVisit', { date: dayMonthYear(r.visit_at, intl), count: r.covers })} · {r.code}
                        </p>
                        {r.comment && <p className="mt-3 text-[14px] leading-relaxed whitespace-pre-line text-strong">{r.comment}</p>}

                        {r.reply && (
                          <div className="mt-3 rounded-[12px] bg-tile px-4 py-3">
                            <p className="text-[12px] font-semibold text-muted">{t('dnRevYourReply')}</p>
                            <p className="mt-1 text-[13.5px] whitespace-pre-line text-strong">{r.reply}</p>
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                          {r.hidden && <Pill tone="neutral">{t('dnRevHidden')}</Pill>}
                          {canAnswer && !r.hidden && (
                            <>
                              {r.reply ? (
                                <>
                                  <Button variant="ghost" size="sm" icon={<Pencil className="size-3.5" />} onClick={() => setReplying(r)}>
                                    {t('dnRevEditReply')}
                                  </Button>
                                  <Button variant="ghost" size="sm" icon={<Trash2 className="size-3.5" />} onClick={() => removeReply(r)}>
                                    {t('dnRevDeleteReply')}
                                  </Button>
                                </>
                              ) : (
                                <Button variant="secondary" size="sm" icon={<MessageSquareQuote className="size-3.5" />} onClick={() => setReplying(r)}>
                                  {t('dnRevReply')}
                                </Button>
                              )}
                            </>
                          )}
                          {r.report ? (
                            <Pill tone="neutral">{r.report.status === 'reviewed' ? t('reportReviewed') : t('reportPending')}</Pill>
                          ) : (
                            canAnswer && (
                              <Button variant="ghost" size="sm" icon={<Flag className="size-3.5" />} onClick={() => setReporting(r)}>
                                {t('reportReview')}
                              </Button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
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
      <ReplyModal key={replying?.id ?? 0} review={replying} onClose={() => setReplying(null)} onSaved={refresh} />
      <ReportModal review={reporting} onClose={() => setReporting(null)} onSent={refresh} />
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

function ReplyModal({ review, onClose, onSaved }: { review: DiningReview | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const errorMessage = useErrorMessage();
  const [text, setText] = useState(review?.reply ?? '');
  const [busy, setBusy] = useState(false);
  const valid = text.trim().length >= 2;

  const save = async () => {
    if (!review || !valid) return;
    setBusy(true);
    try {
      await diningReviewApi.reply(venueId, review.id, text.trim());
      toast.success(t('dnRevReplySaved'));
      onSaved();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!review}
      onClose={onClose}
      size="sm"
      title={review?.reply ? t('dnRevEditReply') : t('dnRevReply')}
      description={t('dnRevReplyHint')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={busy} disabled={!valid} onClick={save}>
            {t('save')}
          </Button>
        </>
      }
    >
      {review?.comment && (
        <p className="mb-3 rounded-[10px] bg-tile px-3.5 py-2.5 text-[13px] whitespace-pre-line text-muted">{review.comment}</p>
      )}
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        maxLength={1000}
        placeholder={t('dnRevReplyPlaceholder')}
        autoFocus
      />
    </Modal>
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

function ReportModal({ review, onClose, onSent }: { review: DiningReview | null; onClose: () => void; onSent: () => void }) {
  const { t } = useI18n();
  const venueId = useVenueId();
  const errorMessage = useErrorMessage();
  const [reason, setReason] = useState('spam');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const noteMissing = reason === 'other' && !note.trim();

  const submit = async () => {
    if (!review || noteMissing) return;
    setBusy(true);
    try {
      await diningReviewApi.report(venueId, review.id, { reason, note: note.trim() || undefined });
      toast.success(t('reportSent'));
      onSent();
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
