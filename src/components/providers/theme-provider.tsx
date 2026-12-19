'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const KEY = 'tf_theme';

type Ctx = { mode: ThemeMode; resolved: 'light' | 'dark'; setMode: (mode: ThemeMode) => void };

const ThemeContext = createContext<Ctx | null>(null);

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function apply(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && systemDark());
  document.documentElement.classList.toggle('dark', dark);
  return dark ? 'dark' : 'light';
}

/** İlk rəngləmədən əvvəl işləyən skript — ağ/qara "yanıb-sönmə" olmasın. */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${KEY}')||'light';var d=m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  // `null` — hələ oxunmayıb; init skripti sinfi artıq qoyub, ona toxunmuruq.
  const [stored, setModeState] = useState<ThemeMode | null>(null);
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');
  const mode = stored ?? 'light';

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModeState((localStorage.getItem(KEY) as ThemeMode | null) ?? 'light');
  }, []);

  useEffect(() => {
    if (stored === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResolved(apply(stored));
    if (stored !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolved(apply('system'));
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [stored]);

  const setMode = useCallback((next: ThemeMode) => {
    localStorage.setItem(KEY, next);
    setModeState(next);
  }, []);

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
