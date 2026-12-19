'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Ban, Check, CheckCheck, Flag, ImagePlus, Loader2, MoreVertical, SendHorizonal } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { CONVERSATIONS_KEY } from '@/components/messages/conversation-list';
import { Button } from '@/components/ui/button';
import { Avatar, ErrorState, Spinner } from '@/components/ui/display';
import { Select, Textarea } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { isApiError } from '@/lib/api/client';
import { messengerApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { ChatMessage } from '@/lib/types';
import { cn } from '@/lib/utils';

/** `2` — məkan (biz); `1` — müştəri. */
const MY_SIDE = 2;
const IMAGE = 2;

/** Hələ serverə çatmamış mesajlar mənfi id ilə saxlanılır. */
let tempId = 0;

type Local = ChatMessage & { _state?: 'sending' | 'failed'; _blob?: string; _file?: File };

function clientId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

/** Şəkli göndərməzdən əvvəl kiçildir (mobil `flutter_image_compress` kimi). */
async function compress(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const max = 1600;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.82),
  );
  return { blob, width, height };
}

export default function ChatPage() {
  const { t, intl } = useI18n();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const client = useQueryClient();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();

  const detail = useQuery({
    queryKey: ['conversation', id],
    queryFn: () => messengerApi.detail(id),
    refetchInterval: 15_000,
  });

  // Ən təzə səhifə qısa aralıqla oxunur; köhnələr "əvvəlki mesajlar" ilə əlavə olunur.
  const latest = useQuery({
    queryKey: ['chat', id],
    queryFn: () => messengerApi.messages(id),
    refetchInterval: 4_000,
  });
  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pending, setPending] = useState<Local[]>([]);
  const [text, setText] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastRead = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const messages = useMemo(() => {
    const byId = new Map<number, Local>();
    for (const m of older) byId.set(m.id, m);
    for (const m of latest.data?.messages ?? []) byId.set(m.id, m);
    const server = [...byId.values()].sort((a, b) => a.id - b.id);
    const sentIds = new Set(server.map((m) => m.client_id).filter(Boolean));
    return [...server, ...pending.filter((p) => !sentIds.has(p.client_id))];
  }, [older, latest.data, pending]);

  const moreAvailable = hasMoreOlder ?? latest.data?.has_more ?? false;
  const d = detail.data;
  const canWrite = !!d && d.can_write && !d.blocked && !d.blocked_by_me;
  const disabledReason = !d
    ? ''
    : d.blocked_by_me
      ? t('chatBlockedByYou')
      : d.blocked
        ? t('chatBlockedByThem')
        : !d.can_write
          ? t('chatReservationEnded')
          : '';

  // Aşağıda idisə, yeni mesajla aşağıda qalır.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  // Müştərinin ən son mesajını oxunmuş kimi işarələ.
  useEffect(() => {
    const newest = [...messages].reverse().find((m) => m.id > 0 && m.sender_side !== MY_SIDE);
    if (!newest || newest.id <= lastRead.current) return;
    lastRead.current = newest.id;
    messengerApi
      .markRead(id, newest.id)
      .then(() => client.invalidateQueries({ queryKey: CONVERSATIONS_KEY }))
      .catch(() => null);
  }, [messages, id, client]);

  const loadOlder = async () => {
    const oldest = messages.find((m) => m.id > 0);
    if (!oldest) return;
    setLoadingOlder(true);
    const el = scroller.current;
    const before = el?.scrollHeight ?? 0;
    try {
      const page = await messengerApi.messages(id, oldest.id);
      setOlder((o) => [...page.messages, ...o]);
      setHasMoreOlder(page.has_more);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - before;
      });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoadingOlder(false);
    }
  };

  const afterSend = useCallback(() => {
    client.invalidateQueries({ queryKey: ['chat', id] });
    client.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
  }, [client, id]);

  const deliver = async (m: Local) => {
    setPending((p) => p.map((x) => (x.client_id === m.client_id ? { ...x, _state: 'sending' } : x)));
    try {
      if (m.type === IMAGE && m._file) {
        const { blob, width, height } = await compress(m._file);
        const media = await messengerApi.uploadImage(id, blob, width, height);
        await messengerApi.sendImage(id, media, m.client_id!);
      } else {
        await messengerApi.sendText(id, m.body, m.client_id!);
      }
      stick.current = true;
      await client.refetchQueries({ queryKey: ['chat', id] });
      setPending((p) => p.filter((x) => x.client_id !== m.client_id));
      afterSend();
    } catch (e) {
      setPending((p) => p.map((x) => (x.client_id === m.client_id ? { ...x, _state: 'failed' } : x)));
      if (isApiError(e)) toast.error(errorMessage(e));
      detail.refetch();
    }
  };

  const queue = (partial: Partial<Local>) => {
    const m: Local = {
      id: --tempId,
      conversation_id: id,
      sender_id: 0,
      sender_side: MY_SIDE,
      type: 1,
      body: '',
      created_at: new Date().toISOString(),
      client_id: clientId(),
      _state: 'sending',
      ...partial,
    };
    stick.current = true;
    setPending((p) => [...p, m]);
    void deliver(m);
  };

  const sendText = () => {
    const body = text.trim();
    if (!body || !canWrite) return;
    setText('');
    queue({ body });
  };

  const block = useMutation({
    mutationFn: () => (d?.blocked_by_me ? messengerApi.unblock(id) : messengerApi.block(id)),
    onSuccess: () => {
      detail.refetch();
      client.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    },
    onError: () => toast.error(t('chatBlockFailed')),
  });

  if (detail.isError && !d) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <ErrorState title={t('messagesNotLoaded')} onRetry={() => detail.refetch()} />
      </div>
    );
  }

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-divider px-3 sm:px-4">
        <Link href="/messages" className="flex size-9 items-center justify-center rounded-full hover:bg-tile lg:hidden" aria-label={t('back')}>
          <ArrowLeft className="size-5 text-strong" />
        </Link>
        <Avatar src={d?.avatar_url || null} name={d?.title} size={38} />
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-strong">{d?.title ?? ''}</p>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            aria-label={t('chatMore')}
            className="flex size-9 items-center justify-center rounded-full hover:bg-tile"
          >
            <MoreVertical className="size-5 text-strong" />
          </button>
          {menu && (
            <>
              <button type="button" aria-hidden className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
              <div className="absolute right-0 z-20 mt-1 w-64 overflow-hidden rounded-xl border border-border bg-card shadow-pop">
                <MenuItem
                  icon={<Ban className="size-4" />}
                  title={d?.blocked_by_me ? t('chatUnblock') : t('chatBlock')}
                  subtitle={d?.blocked_by_me ? undefined : t('chatBlockHint')}
                  onClick={async () => {
                    setMenu(false);
                    if (!d?.blocked_by_me) {
                      const ok = await confirm({
                        title: t('chatBlockConfirmTitle'),
                        message: t('chatBlockConfirmBody'),
                        confirmLabel: t('chatBlock'),
                      });
                      if (!ok) return;
                    }
                    block.mutate();
                  }}
                />
                <MenuItem
                  icon={<Flag className="size-4" />}
                  title={t('chatReport')}
                  subtitle={t('chatReportHint')}
                  danger
                  onClick={() => {
                    setMenu(false);
                    setReportOpen(true);
                  }}
                />
              </div>
            </>
          )}
        </div>
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 overflow-y-auto bg-background px-3 py-4 sm:px-6"
      >
        {latest.isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-[15px] font-semibold text-strong">{t('chatEmptyTitle')}</p>
            <p className="mt-1 text-[13px] text-muted">{t('chatEmptySubtitle')}</p>
          </div>
        ) : (
          <>
            {moreAvailable && (
              <div className="mb-3 flex justify-center">
                <Button variant="outline" size="sm" loading={loadingOlder} onClick={loadOlder}>
                  {t('webLoadOlder')}
                </Button>
              </div>
            )}
            <ol className="space-y-1.5">
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const day = new Date(m.created_at).toDateString();
                const showDay = !prev || new Date(prev.created_at).toDateString() !== day;
                return (
                  <li key={m.client_id || m.id}>
                    {showDay && <DayDivider date={m.created_at} intl={intl} />}
                    <Bubble m={m} readUpTo={d?.their_read_up_to ?? 0} onRetry={() => deliver(m)} />
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>

      <footer className="shrink-0 border-t border-divider bg-card p-3">
        {!d ? null : !canWrite ? (
          <p className="py-2 text-center text-[13px] text-muted">{disabledReason || t('chatWritingClosed')}</p>
        ) : (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendText();
            }}
          >
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              aria-label={t('chatAddPhoto')}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-tile hover:text-strong"
            >
              <ImagePlus className="size-5" />
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) queue({ type: IMAGE, _file: file, _blob: URL.createObjectURL(file) });
              }}
            />
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  sendText();
                }
              }}
              rows={1}
              maxLength={4000}
              placeholder={t('chatHint')}
              className="max-h-36 min-h-11 flex-1 resize-none rounded-[22px] border border-border bg-tile px-4 py-2.5 text-[14.5px] text-strong outline-none placeholder:text-faint focus:border-primary"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label={t('chatSend')}
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white transition hover:bg-primary-hover disabled:opacity-40 dark:text-[#0f1115]"
            >
              <SendHorizonal className="size-5" />
            </button>
          </form>
        )}
      </footer>

      {reportOpen && d && <ReportModal venueId={d.venue_id} conversationId={id} onClose={() => setReportOpen(false)} />}
    </>
  );
}

function MenuItem({
  icon,
  title,
  subtitle,
  danger,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-tile">
      <span className={cn('mt-0.5', danger ? 'text-red' : 'text-strong')}>{icon}</span>
      <span>
        <span className={cn('block text-[14px] font-medium', danger ? 'text-red' : 'text-strong')}>{title}</span>
        {subtitle && <span className="block text-[12px] text-subtle">{subtitle}</span>}
      </span>
    </button>
  );
}

function DayDivider({ date, intl }: { date: string; intl: string }) {
  const { t } = useI18n();
  const d = new Date(date);
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  const label =
    d.toDateString() === now.toDateString()
      ? t('chatToday')
      : d.toDateString() === y.toDateString()
        ? t('chatYesterday')
        : new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'long' }).format(d);
  return (
    <div className="my-3 flex justify-center">
      <span className="rounded-full bg-tile px-3 py-1 text-[11.5px] font-medium text-subtle">{label}</span>
    </div>
  );
}

function Bubble({ m, readUpTo, onRetry }: { m: Local; readUpTo: number; onRetry: () => void }) {
  const { t } = useI18n();
  const mine = m.sender_side === MY_SIDE;
  const time = new Date(m.created_at);
  const hhmm = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
  const src = m._blob || (m.media_path ? messengerApi.mediaUrl(m.media_path) : '');

  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[78%] overflow-hidden rounded-[18px] text-[14.5px] leading-snug',
          mine ? 'rounded-br-md bg-primary text-white dark:text-[#0f1115]' : 'rounded-bl-md bg-card text-strong shadow-button',
          m._state === 'failed' && 'opacity-70',
        )}
      >
        {m.type === IMAGE && src && (
          <a href={m._blob ? undefined : src} target="_blank" rel="noopener noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={t('chatPhotoMessage')}
              className="max-h-80 w-full object-cover"
              style={m.media_width && m.media_height ? { aspectRatio: `${m.media_width} / ${m.media_height}` } : undefined}
            />
          </a>
        )}
        {(m.body || m.type !== IMAGE) && <p className="px-3.5 pt-2 whitespace-pre-wrap">{m.body}</p>}
        <div className={cn('flex items-center justify-end gap-1 px-3.5 pt-0.5 pb-1.5 text-[11px]', mine ? 'text-white/75 dark:text-[#0f1115]/70' : 'text-subtle')}>
          {hhmm}
          {mine &&
            (m._state === 'sending' ? (
              <Loader2 className="size-3 animate-spin" />
            ) : m._state === 'failed' ? null : m.id <= readUpTo ? (
              <CheckCheck className="size-3.5" />
            ) : (
              <Check className="size-3.5" />
            ))}
        </div>
        {m._state === 'failed' && (
          <button type="button" onClick={onRetry} className="flex w-full items-center gap-1.5 bg-red px-3.5 py-1.5 text-[12px] font-medium text-white">
            <AlertCircle className="size-3.5" />
            {t('chatSendFailed')}
          </button>
        )}
      </div>
    </div>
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

function ReportModal({ venueId, conversationId, onClose }: { venueId: number; conversationId: number; onClose: () => void }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const [reason, setReason] = useState('spam');
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: () => messengerApi.report(venueId, conversationId, reason, note),
    onSuccess: () => {
      toast.success(t('reportSent'));
      onClose();
    },
    onError: (e) => {
      if (isApiError(e, 'REPORT_NOTE_REQUIRED')) return setNoteError(t('reportNoteRequired'));
      toast.error(errorMessage(e));
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={t('chatReport')}
      description={t('chatReportSheetHint')}
      size="sm"
      footer={
        <Button
          block
          size="lg"
          variant="danger"
          loading={send.isPending}
          onClick={async () => {
            if (reason === 'other' && !note.trim()) return setNoteError(t('reportNoteRequired'));
            const ok = await confirm({
              title: t('chatReportConfirmTitle'),
              message: t('chatReportConfirmBody'),
              confirmLabel: t('chatReport'),
            });
            if (ok) send.mutate();
          }}
        >
          {t('chatReport')}
        </Button>
      }
    >
      <div className="space-y-4">
        <Select label={t('reason')} value={reason} onChange={(e) => setReason(e.target.value)}>
          {REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {t(r.label)}
            </option>
          ))}
        </Select>
        <Textarea
          label={t('notes')}
          placeholder={t('notesHint')}
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setNoteError(null);
          }}
          error={noteError}
        />
      </div>
    </Modal>
  );
}
