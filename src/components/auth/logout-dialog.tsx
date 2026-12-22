'use client';

import { LogOut, ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useLogout } from '@/lib/hooks/session';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

/**
 * ÇIXIŞ — iki yol:
 *   • "Çıx": bu brauzer 10 gün yadda qalır, eyni nömrə ilə SMS kodu istənmir;
 *   • "Güvənli çıxış": brauzer unudulur, növbəti girişdə kod istənir.
 * Brauzerin xatırlanması serverdədir (`TrustedBrowserService`), burada yalnız
 * seçim edilir.
 */
export function LogoutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const logout = useLogout();
  const [busy, setBusy] = useState<'normal' | 'secure' | null>(null);

  const run = async (secure: boolean) => {
    if (busy) return;
    setBusy(secure ? 'secure' : 'normal');
    try {
      await logout({ forgetBrowser: secure });
    } finally {
      setBusy(null);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={() => !busy && onClose()} size="sm" scroll={false} title={t('logoutConfirmTitle')} dismissible={!busy}>
      <div className="space-y-3 pt-1">
        <Choice
          icon={<LogOut className="size-5" />}
          title={t('webLogoutNormal')}
          hint={t('webLogoutNormalHint')}
          loading={busy === 'normal'}
          disabled={!!busy}
          onClick={() => run(false)}
          autoFocus
        />
        <Choice
          icon={<ShieldCheck className="size-5" />}
          title={t('webLogoutSecure')}
          hint={t('webLogoutSecureHint')}
          loading={busy === 'secure'}
          disabled={!!busy}
          onClick={() => run(true)}
          tone="primary"
        />
        <Button variant="secondary" block onClick={onClose} disabled={!!busy}>
          {t('cancel')}
        </Button>
      </div>
    </Modal>
  );
}

function Choice({
  icon,
  title,
  hint,
  loading,
  disabled,
  onClick,
  tone = 'neutral',
  autoFocus,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
  tone?: 'neutral' | 'primary';
  autoFocus?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-autofocus={autoFocus ? true : undefined}
      className="flex w-full items-start gap-3 rounded-[14px] border border-border bg-card p-4 text-left transition hover:bg-tile disabled:opacity-60"
    >
      <span
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-[10px]',
          tone === 'primary' ? 'bg-primary-soft text-primary' : 'bg-tile text-strong',
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-strong">{loading ? '…' : title}</span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{hint}</span>
      </span>
    </button>
  );
}
