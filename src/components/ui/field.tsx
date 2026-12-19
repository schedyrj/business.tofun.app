'use client';

import { Search, X } from 'lucide-react';
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

import { cn } from '@/lib/utils';

const control =
  'w-full rounded-[10px] border border-border bg-card px-3.5 text-[14px] text-strong shadow-button outline-none transition placeholder:text-faint focus:border-primary focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-tile disabled:text-muted aria-invalid:border-red aria-invalid:focus:ring-red/10';

export function Label({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-[13px] font-medium text-strong">
      {children}
      {optional && <span className="font-normal text-subtle">({optional})</span>}
    </label>
  );
}

export function FieldMessage({ error, hint }: { error?: string | null; hint?: ReactNode }) {
  if (error) return <p className="mt-1.5 text-[12px] text-red">{error}</p>;
  if (hint) return <p className="mt-1.5 text-[12px] text-subtle">{hint}</p>;
  return null;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  optionalLabel?: string;
  error?: string | null;
  hint?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  containerClassName?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, optionalLabel, error, hint, leading, trailing, className, containerClassName, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className={containerClassName}>
      {label && (
        <Label htmlFor={inputId} optional={optionalLabel}>
          {label}
        </Label>
      )}
      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-subtle">
            {leading}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(control, 'h-11', leading && 'pl-10', trailing && 'pr-11', className)}
          {...rest}
        />
        {trailing && <span className="absolute inset-y-0 right-0 flex items-center pr-3">{trailing}</span>}
      </div>
      <FieldMessage error={error} hint={hint} />
    </div>
  );
});

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string;
  optionalLabel?: string;
  error?: string | null;
  hint?: ReactNode;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, optionalLabel, error, hint, className, id, rows = 4, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div>
      {label && (
        <Label htmlFor={inputId} optional={optionalLabel}>
          {label}
        </Label>
      )}
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={cn(control, 'resize-y py-2.5 leading-relaxed', className)}
        {...rest}
      />
      <FieldMessage error={error} hint={hint} />
    </div>
  );
});

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  error?: string | null;
  hint?: ReactNode;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, className, id, children, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <select
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={cn(
          control,
          'h-11 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10',
          "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%23868c98' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
          className,
        )}
        {...rest}
      >
        {children}
      </select>
      <FieldMessage error={error} hint={hint} />
    </div>
  );
});

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(control, 'h-10 bg-tile pr-9 pl-10 shadow-none [&::-webkit-search-cancel-button]:hidden')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-border hover:text-strong"
          aria-label="Clear"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-neutral-soft',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-200',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[10px] p-1">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-[18px] shrink-0 cursor-pointer rounded accent-primary"
      />
      <span>
        <span className="block text-[14px] text-strong">{label}</span>
        {description && <span className="mt-0.5 block text-[12px] text-subtle">{description}</span>}
      </span>
    </label>
  );
}
