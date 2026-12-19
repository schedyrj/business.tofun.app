'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

import { FieldMessage, Label } from './field';

/** "501234567" → "50 123 45 67" */
export function formatLocalPhone(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 9);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return parts.join(' ');
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string | null;
  hint?: string;
};

/** Azərbaycan nömrəsi: sabit +994 prefiksi, 9 rəqəm. */
export const PhoneInput = forwardRef<HTMLInputElement, Props>(function PhoneInput(
  { value, onChange, label, error, hint, className, id = 'phone', ...rest },
  ref,
) {
  return (
    <div>
      {label && <Label htmlFor={id}>{label}</Label>}
      <div
        className={cn(
          'flex h-12 items-center overflow-hidden rounded-[10px] border border-border bg-card shadow-button transition focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10',
          error && 'border-red focus-within:border-red focus-within:ring-red/10',
          className,
        )}
      >
        <span className="flex h-full items-center gap-2 border-r border-border bg-tile px-3.5 text-[15px] font-medium text-strong">
          <span aria-hidden className="text-[16px]">🇦🇿</span>
          +994
        </span>
        <input
          ref={ref}
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="50 123 45 67"
          value={formatLocalPhone(value)}
          onChange={(e) => {
            let digits = e.target.value.replace(/\D/g, '');
            if (digits.startsWith('994')) digits = digits.slice(3);
            if (digits.startsWith('0')) digits = digits.slice(1);
            onChange(digits.slice(0, 9));
          }}
          aria-invalid={error ? true : undefined}
          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[15px] tracking-wide text-strong outline-none placeholder:text-faint tabular"
          {...rest}
        />
      </div>
      <FieldMessage error={error} hint={hint} />
    </div>
  );
});
