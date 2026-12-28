import React from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  rows?: number;
}

export function Textarea({ label, error, hint, rows = 4, id, className = '', ...props }: TextareaProps) {
  const textareaId = id || (label ? `textarea-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={textareaId} className="mb-1 block text-sm font-medium text-slate-300">
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={`w-full rounded-md border px-3 py-2 text-sm bg-slate-950 text-slate-100 placeholder-slate-500 transition-colors focus:outline-none focus:ring-2 ${
          error
            ? 'border-red-500/80 focus:border-red-500 focus:ring-red-500/30'
            : 'border-slate-700 focus:border-red-500 focus:ring-red-500/20'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export default Textarea;
