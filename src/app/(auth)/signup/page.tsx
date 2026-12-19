'use client';

import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { AuthHeader } from '@/components/auth/auth-header';
import { PasswordField, isStrongPassword } from '@/components/auth/password-field';
import { useNextAction } from '@/components/auth/use-next-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';
import { authApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useT } from '@/lib/i18n/provider';
import { useAuthFlow } from '@/stores/auth-flow';

function SignupForm() {
  const t = useT();
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const handleNext = useNextAction();
  const key = useAuthFlow((s) => s.signupSessionKey);

  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!key) router.replace('/login');
  }, [key, router]);

  const firstError = touched && first.trim().length < 2 ? t('authNameTooShort') : null;
  const lastError = touched && last.trim().length < 2 ? t('authNameTooShort') : null;
  const passwordError = touched && !isStrongPassword(password) ? t('authPasswordRuleHint') : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!key || first.trim().length < 2 || last.trim().length < 2 || !isStrongPassword(password)) return;
    setError(null);
    setLoading(true);
    try {
      const result = await authApi.signupComplete(key, first.trim(), last.trim(), password);
      handleNext(result);
    } catch (err) {
      setError(errorMessage(err, t('authFailedCompleteSignup')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeader back="/login" title={t('authCreateAccount')} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t('authFirstName')}
            value={first}
            onChange={(e) => setFirst(e.target.value)}
            autoComplete="given-name"
            error={firstError}
            className="h-12"
            autoFocus
          />
          <Input
            label={t('authLastName')}
            value={last}
            onChange={(e) => setLast(e.target.value)}
            autoComplete="family-name"
            error={lastError}
            className="h-12"
          />
        </div>
        <PasswordField
          label={t('password')}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          error={passwordError}
          showRules
        />
        {error && <p className="rounded-[10px] bg-red-soft px-3.5 py-2.5 text-[13px] text-red">{error}</p>}
        <Button type="submit" size="lg" block loading={loading} className="!mt-6">
          {loading ? t('authCreatingAccount') : t('continueText')}
        </Button>
      </form>
    </>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
