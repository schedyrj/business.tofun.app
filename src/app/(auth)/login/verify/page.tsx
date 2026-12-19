'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { AuthHeader } from '@/components/auth/auth-header';
import { useNextAction } from '@/components/auth/use-next-action';
import { Button } from '@/components/ui/button';
import { CodeInput } from '@/components/ui/code-input';
import { authApi } from '@/lib/api/endpoints';
import { formatPhone } from '@/lib/format';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useT } from '@/lib/i18n/provider';
import { getDeviceId } from '@/lib/utils';
import { useAuthFlow } from '@/stores/auth-flow';

function VerifyForm() {
  const t = useT();
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const handleNext = useNextAction();
  const { phone, verificationId, resendSchedule, maxResends, signupSessionKey, socialSessionId, set } = useAuthFlow();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resends, setResends] = useState(0);
  const [seconds, setSeconds] = useState(() => resendSchedule[0] ?? 60);

  useEffect(() => {
    if (!verificationId) router.replace('/login');
  }, [verificationId, router]);

  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);

  const verify = useCallback(
    async (value: string) => {
      if (!verificationId || verifying) return;
      if (value.length !== 4) return setError(t('authEnter4DigitCode'));
      setError(null);
      setVerifying(true);
      try {
        const result = await authApi.verifyOtp(
          verificationId,
          value,
          getDeviceId(),
          {
          ...(signupSessionKey ? { signup_session_key: signupSessionKey } : {}),
          ...(socialSessionId ? { social_session_id: socialSessionId } : {}),
        },
        );
        handleNext(result);
      } catch (err) {
        setError(errorMessage(err, t('authInvalidOtp')));
        setCode('');
      } finally {
        setVerifying(false);
      }
    },
    [verificationId, verifying, signupSessionKey, socialSessionId, handleNext, errorMessage, t],
  );

  const resend = async () => {
    if (!verificationId || resending) return;
    setResending(true);
    try {
      const result = await authApi.resendOtp(verificationId);
      if (result?.verification_id) set({ verificationId: result.verification_id });
      const nextCount = resends + 1;
      setResends(nextCount);
      setSeconds(resendSchedule[nextCount] ?? resendSchedule[resendSchedule.length - 1] ?? 60);
      toast.success(t('authCodeSent'));
    } catch (err) {
      toast.error(errorMessage(err, t('authFailedResendCode')));
    } finally {
      setResending(false);
    }
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const exhausted = resends >= maxResends;

  return (
    <>
      <AuthHeader
        back="/login"
        title={t('authVerificationCode')}
        subtitle={
          <>
            {t('authVerificationInfo')} <span className="font-semibold text-strong">{formatPhone(phone)}</span>
          </>
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify(code);
        }}
        className="space-y-6"
      >
        <div>
          <CodeInput
            value={code}
            onChange={(v) => {
              setCode(v);
              if (error) setError(null);
            }}
            onComplete={verify}
            error={!!error}
            disabled={verifying}
          />
          {error && <p className="mt-3 text-[13px] text-red">{error}</p>}
        </div>

        <Button type="submit" size="lg" block loading={verifying} disabled={code.length !== 4}>
          {verifying ? t('authVerifying') : t('authConfirm')}
        </Button>

        <div className="text-center text-[13.5px]">
          {exhausted ? (
            <span className="text-muted">{t('authMaxResendReached')}</span>
          ) : seconds > 0 ? (
            <span className="text-muted tabular">{t('authResendAvailableIn', { time: `${mm}:${ss}` })}</span>
          ) : (
            <button
              type="button"
              onClick={resend}
              disabled={resending}
              className="font-semibold text-primary transition hover:underline disabled:opacity-50"
            >
              {resending ? t('authSending') : t('authResendCode')}
            </button>
          )}
        </div>
      </form>
    </>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
