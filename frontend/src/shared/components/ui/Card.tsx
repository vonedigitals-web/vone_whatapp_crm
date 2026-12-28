import React from 'react';

export interface CardProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padding?: boolean;
}

export function Card({ title, subtitle, actions, children, className = '', padding = true }: CardProps) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-900/90 text-slate-100 shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 sm:px-5 py-3 sm:py-4">
          <div className="min-w-0">
            {title && <h3 className="text-sm sm:text-base font-semibold text-slate-100 truncate">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-slate-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={padding ? 'p-3.5 sm:p-5 overflow-x-auto text-slate-200' : ''}>{children}</div>
    </div>
  );
}

export default Card;
