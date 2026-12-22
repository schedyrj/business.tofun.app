/**
 * BRAUZER BİLDİRİŞLƏRİ VƏ SƏS — panel açıq olanda yeni rezerv və başqa
 * xəbərlər üçün (bax `NotificationWatcher`).
 *
 * Sistem bildirişi brauzerin icazəsi ilə çıxır (`Notification`); icazə yalnız
 * istifadəçinin toxunuşu ilə istənə bilər. Səs WebAudio ilə qurulur — fayl
 * yoxdur; brauzer səsi səhifədə ilk toxunuşdan sonra buraxır.
 */

const SOUND_KEY = 'tofun:notify-sound';
const BAR_KEY = 'tofun:notify-bar-dismissed';

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

export function permission(): Permission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestPermission(): Promise<Permission> {
  if (permission() === 'unsupported') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return permission();
  }
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Gizli rejim və s. — sadəcə yadda qalmır.
  }
}

export function soundEnabled(): boolean {
  return read(SOUND_KEY) !== 'off';
}

export function setSoundEnabled(on: boolean) {
  write(SOUND_KEY, on ? 'on' : 'off');
}

export function barDismissed(): boolean {
  return read(BAR_KEY) === '1';
}

export function dismissBar() {
  write(BAR_KEY, '1');
}

let audio: AudioContext | null = null;

/** İki notlu qısa siqnal. Səs bağlıdırsa və ya brauzer buraxmırsa — susur. */
export function chime() {
  if (typeof window === 'undefined' || !soundEnabled()) return;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    const ctx = audio;
    void ctx.resume?.();
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Səs vacib deyil.
  }
}

/** Sistem bildirişi — icazə varsa. Toxunanda pəncərə önə gəlir və [onClick]. */
export function systemNotify(title: string, body: string, tag: string, onClick: () => void) {
  if (permission() !== 'granted') return;
  try {
    const n = new Notification(title, { body, tag, icon: '/images/logo.png' });
    n.onclick = () => {
      window.focus();
      onClick();
      n.close();
    };
  } catch {
    // Bəzi mobil brauzerlər `new Notification` qəbul etmir — toast kifayətdir.
  }
}
