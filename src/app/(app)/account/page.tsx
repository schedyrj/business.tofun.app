'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Laptop, Loader2, LogOut, Moon, Sun, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { LogoutDialog } from '@/components/auth/logout-dialog';
import { PasswordField, isStrongPassword } from '@/components/auth/password-field';
import { useTheme, type ThemeMode } from '@/components/providers/theme-provider';
import { Page } from '@/components/shell/page';
import { Button } from '@/components/ui/button';
import { Avatar, Card, InfoRow, Segmented, Skeleton } from '@/components/ui/display';
import { Input } from '@/components/ui/field';
import { Modal, useConfirm } from '@/components/ui/modal';
import { authApi, profileApi } from '@/lib/api/endpoints';
import { formatPhone } from '@/lib/format';
import { useLogout, useProfile } from '@/lib/hooks/session';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { qk } from '@/lib/hooks/venue';
import { LOCALES } from '@/lib/i18n/config';
import { useI18n, type MessageKey } from '@/lib/i18n/provider';
import type { Locale } from '@/lib/types';

const LANGUAGE_LABEL: Record<Locale, MessageKey> = {
  az: 'languageAz',
  en: 'languageEn',
  ru: 'languageRu',
  tr: 'languageTr',
};

export default function AccountPage() {
  const { t, locale, setLocale } = useI18n();
  const { mode, setMode } = useTheme();
  const profile = useProfile();
  const logout = useLogout();
  const confirm = useConfirm();
  const errorMessage = useErrorMessage();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const [logoutOpen, setLogoutOpen] = useState(false);
  const askLogout = () => setLogoutOpen(true);

  const askDelete = async () => {
    const ok = await confirm({
      title: t('deleteAccountConfirmTitle'),
      message: t('deleteAccountConfirmBody'),
      note: t('deleteAccountConfirmNote'),
      confirmLabel: t('deleteAccount'),
    });
    if (!ok) return;
    try {
      await profileApi.deleteAccount();
      // Hesab yoxdur — bu brauzer də unudulur.
      await logout({ forgetBrowser: true });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Page title={t('myProfile')} width="narrow">
      <div className="space-y-5">
        {profile.isLoading ? <Skeleton className="h-64 rounded-2xl" /> : <ProfileCard />}

        <Card className="p-5 sm:p-6">
          <p className="mb-4 text-[14px] font-semibold text-strong">{t('webPreferences')}</p>
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-[13px] text-muted">{t('language')}</p>
              <Segmented<Locale>
                value={locale}
                onChange={(l) => l !== locale && setLocale(l)}
                options={LOCALES.map((l) => ({ value: l, label: t(LANGUAGE_LABEL[l]) }))}
              />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">{t('theme')}</p>
              <Segmented<ThemeMode>
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="size-4" />{t('themeLight')}</span> },
                  { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="size-4" />{t('themeDark')}</span> },
                  { value: 'system', label: <span className="inline-flex items-center gap-1.5"><Laptop className="size-4" />{t('themeSystem')}</span> },
                ]}
              />
            </div>
          </div>
        </Card>

        <Card className="divide-y divide-divider overflow-hidden">
          <button type="button" onClick={() => setPasswordOpen(true)} className="flex w-full items-center px-5 py-4 text-left text-[14px] font-medium text-strong hover:bg-tile">
            {t('webChangePassword')}
          </button>
          <button type="button" onClick={askLogout} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[14px] font-medium text-strong hover:bg-tile">
            <LogOut className="size-4 text-muted" />
            {t('logout')}
          </button>
          <button type="button" onClick={askDelete} className="flex w-full items-center gap-3 px-5 py-4 text-left text-[14px] font-medium text-red hover:bg-red-soft">
            <Trash2 className="size-4" />
            {t('deleteAccount')}
          </button>
        </Card>
      </div>
      <PasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </Page>
  );
}

function ProfileCard() {
  const { t } = useI18n();
  const profile = useProfile();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const input = useRef<HTMLInputElement>(null);
  const person = profile.data?.person;
  const [first, setFirst] = useState(person?.fname ?? person?.first_name ?? '');
  const [last, setLast] = useState(person?.lname ?? person?.last_name ?? '');
  const dirty = first !== (person?.fname ?? person?.first_name ?? '') || last !== (person?.lname ?? person?.last_name ?? '');

  const save = useMutation({
    mutationFn: () => profileApi.update({ fname: first.trim(), lname: last.trim() }),
    onSuccess: () => {
      toast.success(t('changesSaved'));
      client.invalidateQueries({ queryKey: qk.profile });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const photo = useMutation({
    mutationFn: (file: File) => profileApi.uploadPhoto(file),
    onSuccess: () => client.invalidateQueries({ queryKey: qk.profile }),
    onError: (e) => toast.error(errorMessage(e, t('photoUploadFailed'))),
  });

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => input.current?.click()} className="group relative rounded-full" aria-label={t('changePhoto')}>
          <Avatar src={profile.photo} name={profile.name} size={76} />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-overlay text-white opacity-0 transition group-hover:opacity-100">
            {photo.isPending ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
          </span>
        </button>
        <div className="min-w-0">
          <p className="truncate text-[18px] font-semibold text-strong">{profile.name || '—'}</p>
          <p className="text-[13px] text-subtle">{formatPhone(profile.phone)}</p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) photo.mutate(file);
            e.target.value = '';
          }}
        />
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Input label={t('authFirstName')} value={first} onChange={(e) => setFirst(e.target.value)} />
        <Input label={t('authLastName')} value={last} onChange={(e) => setLast(e.target.value)} />
      </div>
      <div className="mt-3 divide-y divide-divider">
        <InfoRow label={t('phone')} value={formatPhone(profile.phone) || t('notProvided')} />
        <InfoRow label={t('email')} value={profile.email || t('notProvided')} />
      </div>
      <div className="mt-4 flex justify-end">
        <Button loading={save.isPending} disabled={!dirty || first.trim().length < 2 || last.trim().length < 2} onClick={() => save.mutate()}>
          {t('saveChanges')}
        </Button>
      </div>
    </Card>
  );
}

function PasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const errorMessage = useErrorMessage();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await authApi.changePassword(current, next);
      toast.success(t('webPasswordChanged'));
      setCurrent('');
      setNext('');
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t('webChangePassword')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={busy} disabled={!current || !isStrongPassword(next)} onClick={submit}>
            {t('save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <PasswordField label={t('webCurrentPassword')} value={current} onChange={setCurrent} />
        <PasswordField label={t('webNewPassword')} value={next} onChange={setNext} showRules autoComplete="new-password" />
      </div>
    </Modal>
  );
}
