'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useNextAction } from '@/components/auth/use-next-action';
import { Spinner } from '@/components/ui/display';
import { authApi } from '@/lib/api/endpoints';
import { useErrorMessage } from '@/lib/hooks/use-error';
import { useI18n } from '@/lib/i18n/provider';
import { getDeviceId } from '@/lib/utils';

/**
 * Google və Apple ilə giriş — mobil `SocialAuthService`-in veb tayı.
 *
 * Hər provayder öz VEB açarı ilə açılır və açar yoxdursa düymə GÖRÜNMÜR:
 *  - `NEXT_PUBLIC_GOOGLE_CLIENT_ID` — Google Cloud-da "Web application" tipli
 *    OAuth client; saytın ünvanı "Authorized JavaScript origins"-də olmalıdır.
 *  - `NEXT_PUBLIC_APPLE_SERVICE_ID` + `NEXT_PUBLIC_APPLE_REDIRECT_URI` — Apple
 *    Developer-də "Services ID" (Sign in with Apple, domen və qayıdış ünvanı).
 *
 * Nəticə mobil tətbiqin göndərdiyi eyni gövdə ilə `/auth/social/start`-a
 * gedir; cavabın `next_action`-u adi axına düşür (nömrə təsdiqi və s.).
 */
const GOOGLE_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';
const APPLE_ID = process.env.NEXT_PUBLIC_APPLE_SERVICE_ID ?? '';
const APPLE_REDIRECT = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI ?? '';

type GoogleCredential = { credential: string };
type GoogleApi = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: GoogleCredential) => void; ux_mode?: string }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};
type AppleSignInResult = {
  authorization: { id_token: string };
  user?: { email?: string; name?: { firstName?: string; lastName?: string } };
};
type AppleApi = {
  auth: {
    init: (o: Record<string, unknown>) => void;
    signIn: () => Promise<AppleSignInResult>;
  };
};

declare global {
  interface Window {
    google?: GoogleApi;
    AppleID?: AppleApi;
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`load ${src}`));
    document.head.appendChild(s);
  });
}

/** JWT gövdəsi — yalnız ad/email/sub üçün; imzanı server yoxlayır. */
function claims(token: string): Record<string, string> {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(part)
        .split('')
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
    return JSON.parse(json);
  } catch {
    return {};
  }
}

export function SocialButtons() {
  const { t, locale } = useI18n();
  const handleNext = useNextAction();
  const errorMessage = useErrorMessage();
  const googleRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);

  const start = async (body: Parameters<typeof authApi.socialStart>[0]) => {
    try {
      handleNext(await authApi.socialStart(body));
    } catch (error) {
      toast.error(errorMessage(error, t('authSocialLoginFailed')));
    } finally {
      setBusy(null);
    }
  };
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  useEffect(() => {
    if (!GOOGLE_ID) return;
    let alive = true;
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        if (!alive || !window.google || !googleRef.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_ID,
          callback: ({ credential }) => {
            const c = claims(credential);
            setBusy('google');
            startRef.current({
              provider: 'google',
              provider_token: credential,
              provider_user_id: c.sub,
              email: c.email ?? null,
              first_name: c.given_name ?? null,
              last_name: c.family_name ?? null,
              device_id: getDeviceId(),
            });
          },
        });
        window.google.accounts.id.renderButton(googleRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'continue_with',
          logo_alignment: 'center',
          width: googleRef.current.offsetWidth || 360,
          locale,
        });
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [locale]);

  const apple = async () => {
    setBusy('apple');
    try {
      await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
      window.AppleID!.auth.init({
        clientId: APPLE_ID,
        scope: 'name email',
        redirectURI: APPLE_REDIRECT,
        usePopup: true,
      });
      const res = await window.AppleID!.auth.signIn();
      const token = res.authorization.id_token;
      const c = claims(token);
      await start({
        provider: 'apple',
        provider_token: token,
        provider_user_id: c.sub,
        email: res.user?.email ?? c.email ?? null,
        first_name: res.user?.name?.firstName ?? null,
        last_name: res.user?.name?.lastName ?? null,
        device_id: getDeviceId(),
      });
    } catch {
      setBusy(null);
      toast.info(t('authAppleCancelled'));
    }
  };

  if (!GOOGLE_ID && !(APPLE_ID && APPLE_REDIRECT)) return null;

  return (
    <div className="mt-3 space-y-3">
      {GOOGLE_ID && (
        <div className="relative">
          <div ref={googleRef} className="flex h-11 w-full justify-center overflow-hidden" />
          {busy === 'google' && (
            <div className="absolute inset-0 flex items-center justify-center rounded-[10px] bg-card/80">
              <Spinner />
            </div>
          )}
        </div>
      )}
      {APPLE_ID && APPLE_REDIRECT && (
        <button
          type="button"
          onClick={apple}
          disabled={busy !== null}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#000] text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {busy === 'apple' ? (
            <Spinner className="text-white" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
              <path d="M16.37 12.56c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.89 1.15 9.15.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.65zM14.1 5.8c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.27z" />
            </svg>
          )}
          {t('authLoginWithApple')}
        </button>
      )}
    </div>
  );
}
