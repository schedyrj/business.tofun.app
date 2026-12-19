import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'web';
  const KEY = 'tf_device_id';
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id) {
      id = `web-${crypto.randomUUID()}`;
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return 'web';
  }
}

export function hasSessionHint() {
  return typeof document !== 'undefined' && document.cookie.split('; ').some((c) => c.startsWith('tf_session=1'));
}

export function personName(fname?: string | null, lname?: string | null) {
  return [fname, lname].filter(Boolean).join(' ').trim();
}
