import React from 'react';

type TrendDirection = 'up' | 'down';

export interface StatsCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  trend?: number;
  trendDirection?: TrendDirection;
  color?: string;
}

export function StatsCard({
  label,
  value,
  icon,
  trend,
  trendDirection = 'up',
  color = 'blue',
}: StatsCardProps) {
  const accentClasses: Record<string, string> = {
    blue: 'bg-blue-950/60 text-blue-400 border border-blue-900/50',
    green: 'bg-emerald-950/60 text-emerald-400 border border-emerald-900/50',
    red: 'bg-red-950/60 text-red-400 border border-red-900/50',
    amber: 'bg-amber-950/60 text-amber-400 border border-amber-900/50',
    purple: 'bg-purple-950/60 text-purple-400 border border-purple-900/50',
    teal: 'bg-teal-950/60 text-teal-400 border border-teal-900/50',
    gray: 'bg-slate-800 text-slate-300 border border-slate-700',
  };

  const accent = accentClasses[color] || accentClasses.blue;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 sm:p-5 shadow-sm text-slate-100">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-slate-400 truncate">{label}</p>
          <p className="mt-0.5 text-lg sm:text-2xl font-bold text-white truncate">{value}</p>
        </div>
        {icon && (
          <div className={`flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg shrink-0 ${accent}`}>
            {icon}
          </div>
        )}
      </div>
      {trend !== undefined && (
        <div className="mt-2 flex items-center gap-1 text-sm">
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              trendDirection === 'up' ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {trendDirection === 'up' ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            )}
            {Math.abs(trend)}%
          </span>
          <span className="text-gray-500">vs last period</span>
        </div>
      )}
    </div>
  );
}

export default StatsCard;
