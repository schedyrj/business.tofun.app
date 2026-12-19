'use client';

import { Check, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

import { Input } from '@/components/ui/field';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils';

export function passwordChecks(value: string) {
  return {
    length: value.length >= 8,
    upper: /[A-ZÇƏĞIİÖŞÜ]/.test(value),
    number: /\d/.test(value),
  };
}

export function isStrongPassword(value: string) {
  const c = passwordChecks(value);
  return c.length && c.upper && c.number;
}

export function PasswordField({
  value,
  onChange,
  label,
  error,
  showRules,
  autoComplete = 'current-password',
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  error?: string | null;
  showRules?: boolean;
  autoComplete?: string;
  autoFocus?: boolean;
}) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const checks = passwordChecks(value);
  const rules = [
    { ok: checks.length, label: t('authPasswordCriteriaMinLength') },
    { ok: checks.upper, label: t('authPasswordCriteriaUppercase') },
    { ok: checks.number, label: t('authPasswordCriteriaNumber') },
  ];

  return (
    <div>
      <Input
        label={label}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        error={error}
        className="h-12"
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="flex size-8 items-center justify-center rounded-lg text-subtle hover:bg-tile hover:text-strong"
            aria-label={visible ? 'Hide' : 'Show'}
          >
            {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        }
      />
      {showRules && (
        <ul className="mt-3 grid gap-1.5">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                'flex items-center gap-2 text-[12.5px] transition-colors',
                rule.ok ? 'text-trend-up' : 'text-subtle',
              )}
            >
              <span
                className={cn(
                  'flex size-4 items-center justify-center rounded-full border transition',
                  rule.ok ? 'border-trend-up bg-trend-up text-white' : 'border-border',
                )}
              >
                {rule.ok && <Check className="size-3" strokeWidth={3} />}
              </span>
              {rule.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
