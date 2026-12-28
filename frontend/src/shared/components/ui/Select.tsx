import React from 'react';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'> {
  label?: string;
  error?: string;
  hint?: string;
  name?: string;
  options: SelectOption[];
}

export function Select({
  label,
  error,
  hint,
  name,
  options,
  id,
  className = '',
  ...props
}: SelectProps) {
  const selectId = id || (label ? `select-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1 block text-xs sm:text-sm font-medium text-slate-300">
          {label}
        </label>
      )}
      <select
        id={selectId}
        name={name}
        className={`w-full rounded-md border bg-slate-950 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-500/80 focus:border-red-500 focus:ring-red-500/30'
            : 'border-slate-700 focus:border-red-500 focus:ring-red-500/20'
        } ${className}`}
        {...props}
      >
        {options.map((option) => (
          <option key={String(option.value)} value={option.value} disabled={option.disabled} className="bg-slate-900 text-slate-100">
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export default Select;
