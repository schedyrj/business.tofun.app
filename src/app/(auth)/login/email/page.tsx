'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';

import { AuthHeader } from '@/components/auth/auth-header';
import { PasswordField } from '@/components/auth/password-field';
import { useNextAction } from '@/components/auth/use-next-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { authApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useT } from '@/lib/i18n/provider';
import { getDeviceId } from '@/lib/utils';
import { useAuthFlow } from '@/stores/auth-flow';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EmailForm() {
  const t = useT();
  const params = useSearchParams();
  const errorMessage = useErrorMessage();
  const handleNext = useNextAction();
  const flow = useAuthFlow();

  const [step, setStep] = useState<'email' | 'password'>(
    params.get('step') === 'password' && flow.email && flow.signupSessionKey ? 'password' : 'email',
  );
  const [email, setEmail] = useState(flow.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!value) return setError(t('authEnterEmail'));
    if (!EMAIL_RE.test(value)) return setError(t('authEnterValidEmail'));
    setError(null);
    setLoading(true);
    try {
      const result = await authApi.startEmail(value);
      flow.set({ email: value, signupSessionKey: result.signup_session_key });
      if (result.next_action === 'ENTER_PASSWORD') setStep('password');
      else handleNext(result);
    } catch (err) {
      setError(errorMessage(err, t('authFailedContinue')));
    } finally {
      setLoading(false);
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError(t('authEnterPassword'));
    if (!flow.signupSessionKey || !flow.email) return setStep('email');
    setError(null);
    setLoading(true);
    try {
      const result = await authApi.loginEmail(flow.signupSessionKey, flow.email, password, getDeviceId());
      handleNext(result);
    } catch (err) {
      setError(errorMessage(err, t('authLoginFailed')));
    } finally {
      setLoading(false);
    }
  };

  const forgot = async () => {
    if (!flow.email) return;
    try {
      await authApi.resetRequest(flow.email);
    } catch {
      // Sorğu qeydə alınmasa da mesaj eynidir: kod hələ çatdırılmır.
    }
    toast.info(t('authResetNotDeliverable'), { duration: 8000 });
  };

  if (step === 'password') {
    return (
      <>
        <AuthHeader
          title={t('authWelcomeBack')}
          subtitle={t('authPasswordLoginInfo', { email: flow.email ?? '' })}
        />
        <form onSubmit={submitPassword} className="space-y-5" noValidate>
          <PasswordField
            label={t('password')}
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (error) setError(null);
            }}
            error={error}
            autoFocus
          />
          <Button type="submit" size="lg" block loading={loading}>
            {loading ? t('loading') : t('continueText')}
          </Button>
          <div className="flex items-center justify-between text-[13px]">
            <button
              type="button"
              className="font-medium text-muted hover:text-strong"
              onClick={() => {
                setStep('email');
                setPassword('');
                setError(null);
              }}
            >
              {t('back')}
            </button>
            <button type="button" onClick={forgot} className="font-semibold text-primary hover:underline">
              {t('authForgotPassword')}
            </button>
          </div>
        </form>
      </>
    );
  }

  return (
    <>
      <AuthHeader back="/login" title={t('authLoginTitle')} subtitle={t('webContinueWithEmail')} />
      <form onSubmit={submitEmail} className="space-y-5" noValidate>
        <Input
          label={t('authEmailAddress')}
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          error={error}
          className="h-12"
          autoFocus
        />
        <Button type="submit" size="lg" block loading={loading}>
          {loading ? t('loading') : t('continueText')}
        </Button>
      </form>
    </>
  );
}

export default function EmailLoginPage() {
  return (
    <Suspense>
      <EmailForm />
    </Suspense>
  );
}
