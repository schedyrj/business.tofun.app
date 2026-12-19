import 'server-only';

import type { Locale } from '../types';
import type { Messages } from './provider';

type Json = Record<string, string>;

// Mobil tətbiqin ARB-ları (src/messages/*.json) + yalnız vebə aid mətnlər (src/messages/web/*.json).
const loaders: Record<Locale, () => Promise<[{ default: Json }, { default: Json }]>> = {
  az: () => Promise.all([import('@/messages/az.json'), import('@/messages/web/az.json')]),
  en: () => Promise.all([import('@/messages/en.json'), import('@/messages/web/en.json')]),
  ru: () => Promise.all([import('@/messages/ru.json'), import('@/messages/web/ru.json')]),
  tr: () => Promise.all([import('@/messages/tr.json'), import('@/messages/web/tr.json')]),
};

export async function loadMessages(locale: Locale): Promise<Messages> {
  const [app, web] = await loaders[locale]();
  return { ...app.default, ...web.default } as Messages;
}
