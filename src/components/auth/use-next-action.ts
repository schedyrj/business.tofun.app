'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { toast } from 'sonner';

import { useT } from '@/lib/i18n/provider';
import type { AuthResult } from '@/lib/types';
import { useAuthFlow } from '@/stores/auth-flow';

/** Backend `next_action` vəziyyət maşını — hər budaq burada, bir yerdə. */
export function useNextAction() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();
  const setFlow = useAuthFlow((s) => s.set);
  const resetFlow = useAuthFlow((s) => s.reset);

  return useCallback(
    (result: AuthResult) => {
      switch (result.next_action) {
        case 'GO_MAIN': {
          resetFlow();
          const next = params.get('next');
          const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
          // Tam keçid: yeni cookie-lərlə server tərəfi də sessiyanı görsün.
          window.location.assign(target);
          return;
        }
        case 'COLLECT_REGISTRATION_INFO':
        case 'COLLECT_NAME':
          setFlow({ signupSessionKey: result.signup_session_key ?? null });
          router.push('/signup');
          return;
        case 'START_PHONE_OTP':
          setFlow({
            signupSessionKey: result.signup_session_key ?? null,
            socialSessionId: result.social_session_id ?? null,
          });
          router.push('/login');
          return;
        case 'ENTER_PASSWORD':
          setFlow({ signupSessionKey: result.signup_session_key ?? null });
          router.push('/login/email?step=password');
          return;
        default:
          toast.error(t('authUnknownAction', { action: String(result.next_action) }));
      }
    },
    [params, resetFlow, router, setFlow, t],
  );
}
