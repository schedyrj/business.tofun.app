'use client';

import { AlertTriangle, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

import { Button } from './button';

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Uzun formalar: başlıq və alt hissə yerində qalır, orta hissə sürüşür. */
  scroll?: boolean;
  dismissible?: boolean;
};

const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-lg', xl: 'sm:max-w-2xl' };

/** Masaüstündə mərkəzdə dialoq, telefonda aşağıdan açılan "sheet" (mobil tətbiq kimi). */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  scroll = true,
  dismissible = true,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        'input:not([disabled]),textarea,select,[data-autofocus]',
      );
      (focusable ?? panelRef.current)?.focus();
    });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, dismissible]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <div
        className="absolute inset-0 animate-fade-in bg-overlay backdrop-blur-[2px]"
        onClick={() => dismissible && onClose()}
        aria-hidden
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[20px] bg-card shadow-pop outline-none',
          'animate-slide-up sm:animate-pop-in sm:rounded-2xl',
          widths[size],
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden />
        {(title || dismissible) && (
          <div className="flex shrink-0 items-start gap-3 px-5 pt-4 pb-2 sm:px-6 sm:pt-5">
            <div className="min-w-0 flex-1">
              {title && <h2 className="text-[17px] font-semibold text-strong">{title}</h2>}
              {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
            </div>
            {dismissible && (
              <button
                type="button"
                onClick={onClose}
                className="-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition hover:bg-tile hover:text-strong"
                aria-label="Close"
              >
                <X className="size-[18px]" />
              </button>
            )}
          </div>
        )}
        <div className={cn('px-5 pb-5 sm:px-6', scroll && 'scrollbar-thin min-h-0 flex-1 overflow-y-auto', !footer && 'pb-6')}>
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-divider px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

// ── Təsdiq dialoqu — bir dialoq, hər yerdə (mobil `showConfirmSheet`) ──

type ConfirmOptions = {
  title: string;
  message?: ReactNode;
  note?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
};

type ConfirmState = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [state, setState] = useState<ConfirmState | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ ...options, resolve })),
    [],
  );

  const close = (ok: boolean) => {
    state?.resolve(ok);
    setState(null);
  };

  const tone = state?.tone ?? 'danger';

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} size="sm" scroll={false}>
        {state && (
          <div className="pt-1 text-center sm:text-left">
            <div
              className={cn(
                'mx-auto mb-4 flex size-12 items-center justify-center rounded-full sm:mx-0',
                tone === 'danger' ? 'bg-red-soft text-red' : 'bg-primary-soft text-primary',
              )}
            >
              <AlertTriangle className="size-5" />
            </div>
            <h2 className="text-[17px] font-semibold text-strong">{state.title}</h2>
            {state.message && <div className="mt-2 text-[14px] leading-relaxed text-muted">{state.message}</div>}
            {state.note && (
              <div className="mt-3 rounded-[10px] bg-notice-soft px-3.5 py-2.5 text-left text-[12.5px] leading-relaxed text-strong">
                {state.note}
              </div>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => close(false)}>
                {state.cancelLabel ?? t('cancel')}
              </Button>
              <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)} data-autofocus>
                {state.confirmLabel ?? t('confirm')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}
