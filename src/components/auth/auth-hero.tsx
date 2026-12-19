'use client';

import { CalendarCheck2, CheckCircle2, TrendingUp, Users } from 'lucide-react';
import Image from 'next/image';

import { useT } from '@/lib/i18n/provider';

export function AuthHero() {
  const t = useT();
  const points = [
    { icon: CalendarCheck2, text: t('webHeroPoint1') },
    { icon: Users, text: t('webHeroPoint2') },
    { icon: TrendingUp, text: t('webHeroPoint3') },
  ];

  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-br from-invite-blue via-primary to-invite-blue-deep p-12 text-white lg:flex lg:flex-col">
      <div className="pointer-events-none absolute -top-32 -right-24 size-[420px] rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-20 size-[380px] rounded-full bg-white/10 blur-3xl" />

      <div className="relative flex items-center gap-3">
        <div className="flex size-11 items-center justify-center overflow-hidden rounded-xl bg-white">
          <Image src="/images/logo.png" alt="" width={44} height={44} priority />
        </div>
        <span className="text-[17px] font-semibold tracking-tight">ToFun Business</span>
      </div>

      <div className="relative mt-auto max-w-[480px]">
        <h2 className="text-[34px] leading-[1.15] font-bold tracking-tight text-balance">{t('webHeroTitle')}</h2>
        <p className="mt-4 text-[15px] leading-relaxed text-white/80">{t('webHeroSubtitle')}</p>
        <ul className="mt-8 space-y-3.5">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[14.5px] text-white/95">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                <Icon className="size-[18px]" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mt-12 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-white/75">{t('revenue')}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[12px] font-semibold">
            <TrendingUp className="size-3.5" /> +12.5%
          </span>
        </div>
        <div className="mt-2 text-[30px] font-bold tracking-tight tabular">₼8 940.00</div>
        <div className="mt-4 flex items-end gap-1.5">
          {[40, 62, 48, 75, 58, 88, 70, 96, 80, 100, 86, 92].map((h, i) => (
            <span key={i} className="flex-1 rounded-t-md bg-white/30" style={{ height: `${h * 0.56}px` }} />
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2 text-[12.5px] text-white/80">
          <CheckCircle2 className="size-4" />
          {t('statusConfirmed')} · 14 · {t('statusPending')} · 2
        </div>
      </div>
    </aside>
  );
}
