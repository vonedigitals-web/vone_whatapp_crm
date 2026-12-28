import { useState } from 'react';

export interface DateRange {
  from: string;
  to: string;
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  presets?: { label: string; range: DateRange }[];
  className?: string;
}

const DEFAULT_PRESETS = [
  { label: 'Last 7 days', range: daysAgo(7) },
  { label: 'Last 30 days', range: daysAgo(30) },
  { label: 'This month', range: { from: startOfMonth(), to: todayStr() } },
  { label: 'All time', range: { from: '2020-01-01', to: todayStr() } },
];

function daysAgo(n: number): DateRange {
  const d = new Date();
  d.setDate(d.getDate() - (n - 1));
  return { from: toYMD(d), to: todayStr() };
}

function startOfMonth(): string {
  const d = new Date();
  return toYMD(new Date(d.getFullYear(), d.getMonth(), 1));
}

function todayStr(): string {
  return toYMD(new Date());
}

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function DateRangeFilter({
  value,
  onChange,
  presets = DEFAULT_PRESETS,
  className = '',
}: DateRangeFilterProps) {
  const [activePreset, setActivePreset] = useState<string | null>(
    presets.find((p) => p.range.from === value.from && p.range.to === value.to)?.label ?? null
  );

  const inputCls =
    'rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs sm:text-sm text-slate-200 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 w-full sm:w-auto';
  const presetBtnCls = (active: boolean) =>
    `px-2 py-1 text-[10px] sm:text-xs rounded-md font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className={`flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto ${className}`}>
      {/* Date inputs row */}
      <div className="flex items-center gap-1.5">
        <input
          type="date"
          className={inputCls}
          value={value.from}
          onChange={(e) => {
            setActivePreset(null);
            onChange({ ...value, from: e.target.value });
          }}
        />
        <span className="text-gray-400 text-xs shrink-0">to</span>
        <input
          type="date"
          className={inputCls}
          value={value.to}
          onChange={(e) => {
            setActivePreset(null);
            onChange({ ...value, to: e.target.value });
          }}
        />
      </div>
      {/* Preset buttons row */}
      <div className="flex items-center gap-1 flex-wrap">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className={presetBtnCls(activePreset === p.label)}
            onClick={() => {
              setActivePreset(p.label);
              onChange(p.range);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default DateRangeFilter;
