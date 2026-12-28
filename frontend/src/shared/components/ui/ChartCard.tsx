import React from 'react';

export interface ChartCardProps {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({ title, subtitle, actions, children, className = '' }: ChartCardProps) {
  return (
    <div className={`rounded-xl border border-slate-800 bg-slate-900/90 text-slate-100 shadow-md ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 sm:px-5 py-4">
          <div className="min-w-0">
            {title && <h3 className="text-base font-bold text-white truncate">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5 overflow-x-hidden">{children}</div>
    </div>
  );
}

export default ChartCard;
