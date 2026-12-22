'use client';

import { Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { AuthHeader } from '@/components/auth/auth-header';
import { SocialButtons } from '@/components/auth/social-buttons';
import { Button } from '@/components/ui/button';
import { PhoneInput } from '@/components/ui/phone-input';
import { authApi, trustedLogin } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useT } from '@/lib/i18n/provider';
import { getDeviceId } from '@/lib/utils';
import { useAuthFlow } from '@/stores/auth-flow';

function LoginForm() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const errorMessage = useErrorMessage();
  const signupSessionKey = useAuthFlow((s) => s.signupSessionKey);
  const socialSessionId = useAuthFlow((s) => s.socialSessionId);
  const setFlow = useAuthFlow((s) => s.set);

  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return setError(t('authEnterPhone'));
    if (phone.length !== 9) return setError(t('authEnterValidPhone'));

    setError(null);
    setLoading(true);
    try {
      const full = `+994${phone}`;

      // "BU BRAUZERİ XATIRLA": bu nömrə bu brauzerdə son 10 gündə kodla
      // təsdiqlənibsə SMS göndərilmir. Qeydiyyat və sosial giriş axınında yox.
      if (!signupSessionKey && !socialSessionId && (await trustedLogin(full, getDeviceId()))) {
        const next = params.get('next');
        window.location.assign(next && next.startsWith('/') && !next.startsWith('//') ? next : '/');
        return;
      }

      const result = await authApi.startOtp(
        full,
        getDeviceId(),
        {
          ...(signupSessionKey ? { signup_session_key: signupSessionKey } : {}),
          ...(socialSessionId ? { social_session_id: socialSessionId } : {}),
        },
      );
      setFlow({
        phone: full,
        verificationId: result.verification_id,
        resendSchedule: result.resend_schedule_seconds ?? [],
        maxResends: result.max_resends ?? 3,
      });
      const next = params.get('next');
      router.push(next ? `/login/verify?next=${encodeURIComponent(next)}` : '/login/verify');
    } catch (err) {
      setError(errorMessage(err, t('authFailedSendOtp')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeader title={t('authLoginTitle')} subtitle={t('authLoginSubtitle')} />
      <form onSubmit={submit} className="space-y-5" noValidate>
        <PhoneInput
          label={t('phoneNumber')}
          value={phone}
          onChange={(v) => {
            setPhone(v);
            if (error) setError(null);
          }}
          error={error}
          hint={t('authOtpInfo')}
          autoFocus
        />
        <Button type="submit" size="lg" block loading={loading} disabled={phone.length !== 9}>
          {loading ? t('authSending') : t('continueText')}
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-[12px] text-subtle">
        <span className="h-px flex-1 bg-border" />
        {t('authOr')}
        <span className="h-px flex-1 bg-border" />
      </div>

      <Link
        href={params.get('next') ? `/login/email?next=${encodeURIComponent(params.get('next')!)}` : '/login/email'}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-[14px] font-semibold text-strong shadow-button transition hover:bg-tile"
      >
        <Mail className="size-[18px]" />
        {t('webContinueWithEmail')}
      </Link>
      {!socialSessionId && <SocialButtons />}
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
