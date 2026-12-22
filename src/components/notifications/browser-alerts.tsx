'use client';

import { BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Card } from '@/components/ui/display';
import { Switch } from '@/components/ui/field';
import { useI18n } from '@/lib/i18n/provider';
import { chime, permission, requestPermission, setSoundEnabled, soundEnabled, type Permission } from '@/lib/notify';

/** Bildirişlər səhifəsinin başında: brauzer bildirişləri və səs siqnalı. */
export function BrowserAlertsCard() {
  const { t } = useI18n();
  const [perm, setPerm] = useState<Permission>('unsupported');
  const [sound, setSound] = useState(true);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setPerm(permission());
    setSound(soundEnabled());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const status =
    perm === 'granted'
      ? t('webNotifBrowserOn')
      : perm === 'denied'
        ? t('webNotifBlocked')
        : perm === 'default'
          ? t('webNotifBrowserOff')
          : null;

  return (
    <Card className="mb-4 space-y-3 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-info-soft text-on-info-soft">
          <BellRing className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-strong">{t('webNotifBrowser')}</p>
          {status && <p className="mt-0.5 text-[12.5px] text-muted">{status}</p>}
        </div>
        {perm === 'default' && (
          <button
            type="button"
            className="shrink-0 rounded-[10px] bg-primary px-3 py-1.5 text-[13px] font-semibold text-white hover:opacity-90"
            onClick={async () => setPerm(await requestPermission())}
          >
            {t('webNotifEnable')}
          </button>
        )}
      </div>
      <div className="flex items-center justify-between rounded-[10px] bg-tile px-3.5 py-2.5">
        <span className="text-[13.5px] text-strong">{t('webNotifSound')}</span>
        <Switch
          checked={sound}
          label={t('webNotifSound')}
          onChange={(on) => {
            setSound(on);
            setSoundEnabled(on);
            if (on) chime();
          }}
        />
      </div>
    </Card>
  );
}
