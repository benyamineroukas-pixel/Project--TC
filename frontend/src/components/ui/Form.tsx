import type { ReactNode } from 'react';

/** Same input look as the existing manager forms (Figma DOXA system). */
export const inputClass =
  'h-10 w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 text-sm outline-none focus:border-[var(--doxa-focus-green)]';

export const textareaClass =
  'w-full rounded-[var(--doxa-radius-md)] border border-[var(--doxa-border)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--doxa-focus-green)]';

export function Field({
  label,
  hint,
  required,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-semibold text-[var(--doxa-text-secondary)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--doxa-error)]">*</span>}
      </span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1 block text-[11px] text-[var(--doxa-text-muted)]">{hint}</span>}
    </label>
  );
}

export function Alert({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'info' | 'warning';
  children: ReactNode;
}) {
  const classes = {
    error: 'border-red-200 bg-red-50 text-red-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
  }[tone];
  return (
    <div className={`rounded-[var(--doxa-radius-md)] border px-4 py-3 text-sm ${classes}`}>
      {children}
    </div>
  );
}

export function FilterPills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.label}
            type="button"
            onClick={() => onChange(option.value)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              active
                ? 'bg-[var(--doxa-obsidian)] text-white'
                : 'border border-[var(--doxa-border)] bg-white text-[var(--doxa-text-secondary)] hover:bg-[var(--doxa-surface-muted)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: 'default' | 'amber' | 'green' | 'blue';
}) {
  const valueColor = {
    default: 'text-[var(--doxa-text-primary)]',
    amber: 'text-amber-700',
    green: 'text-[var(--doxa-focus-green)]',
    blue: 'text-sky-800',
  }[accent];
  return (
    <div className="rounded-[var(--doxa-radius-lg)] border border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface)] p-5 shadow-xs">
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">
        {label}
      </p>
      <p className={`mt-2 text-3xl font-bold ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-[var(--doxa-text-secondary)]">{hint}</p>}
    </div>
  );
}

/** Table shell matching the existing list pages. */
export function TableShell({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[var(--doxa-radius-lg)] border border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface)] shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--doxa-border-subtle)] bg-[var(--doxa-surface-muted)] text-xs font-semibold uppercase tracking-wider text-[var(--doxa-text-muted)]">
              {head.map((h, i) => (
                <th key={h || i} className={`px-5 py-3.5 ${i === head.length - 1 && h === '' ? 'text-right' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--doxa-border-subtle)]">{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—';
  const d = new Date(value);
  return withTime ? d.toLocaleString() : d.toLocaleDateString();
}
