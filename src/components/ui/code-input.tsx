'use client';

import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

/** N rəqəmli kod: yapışdırma, avtomatik keçid, Backspace ilə geri. */
export function CodeInput({
  length = 4,
  value,
  onChange,
  onComplete,
  error,
  disabled,
  autoFocus = true,
}: {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const update = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  };

  return (
    <div className="flex gap-3" onPaste={(e) => {
      e.preventDefault();
      const pasted = update(e.clipboardData.getData('text'));
      refs.current[Math.min(pasted.length, length - 1)]?.focus();
    }}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={value[i] ?? ''}
          aria-label={`${i + 1}`}
          onChange={(e) => {
            const digit = e.target.value.replace(/\D/g, '').slice(-1);
            if (!digit) return;
            const chars = value.split('');
            chars[i] = digit;
            const next = update(chars.join('').slice(0, length));
            if (next.length > i) refs.current[Math.min(i + 1, length - 1)]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              const chars = value.split('');
              if (chars[i]) {
                chars[i] = '';
                onChange(chars.join(''));
              } else if (i > 0) {
                chars[i - 1] = '';
                onChange(chars.join(''));
                refs.current[i - 1]?.focus();
              }
            }
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
          }}
          className={cn(
            'size-14 rounded-xl border-2 bg-otp text-center text-[22px] font-semibold text-strong outline-none transition tabular sm:size-16',
            'focus:border-primary focus:bg-card',
            value[i] ? 'border-border bg-card' : 'border-transparent',
            error && 'border-red bg-red-soft',
          )}
        />
      ))}
    </div>
  );
}
