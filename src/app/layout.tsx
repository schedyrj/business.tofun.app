import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { Toaster } from 'sonner';

import { QueryProvider } from '@/components/providers/query-provider';
import { ThemeProvider, themeInitScript } from '@/components/providers/theme-provider';
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/messages';
import { I18nProvider } from '@/lib/i18n/provider';

import './globals.css';

// Mobil tətbiqlə eyni çəki xəritəsi (pubspec.yaml → TTHoves).
const hoves = localFont({
  variable: '--font-hoves',
  display: 'swap',
  src: [
    { path: '../fonts/TTHoves-ExtraLight.ttf', weight: '300', style: 'normal' },
    { path: '../fonts/TTHoves-DemiBold.ttf', weight: '400', style: 'normal' },
    { path: '../fonts/TTHoves-DemiBold.ttf', weight: '500', style: 'normal' },
    { path: '../fonts/TTHoves-DemiBold.ttf', weight: '600', style: 'normal' },
    { path: '../fonts/TTHoves-Bold.ttf', weight: '700', style: 'normal' },
    { path: '../fonts/TTHoves-ExtraBold.ttf', weight: '800', style: 'normal' },
    { path: '../fonts/TTHoves-Black.ttf', weight: '900', style: 'normal' },
  ],
});

export const metadata: Metadata = {
  title: { default: 'ToFun Business', template: '%s · ToFun Business' },
  description: 'ToFun Business — randevularınızı, komandanızı və xidmətlərinizi bir yerdən idarə edin.',
  icons: { icon: '/images/logo.png', apple: '/images/logo.png' },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const cookieLocale = store.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  const messages = await loadMessages(locale);

  return (
    <html lang={locale} className={hoves.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        <ThemeProvider>
          <I18nProvider locale={locale} messages={messages}>
            <QueryProvider>
              {children}
              <Toaster
                position="top-center"
                offset={16}
                toastOptions={{
                  classNames: {
                    toast:
                      '!bg-card !text-strong !border !border-border !shadow-pop !rounded-xl !font-sans !text-[13px]',
                    description: '!text-muted',
                  },
                }}
              />
            </QueryProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
