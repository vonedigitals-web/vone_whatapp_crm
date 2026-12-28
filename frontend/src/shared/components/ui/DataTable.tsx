import React from 'react';
import { Spinner } from '@/shared/components/ui/Spinner';
import { EmptyState } from '@/shared/components/ui/EmptyState';

export interface DataTableColumn<T> {
  key: keyof T | string;
  label: React.ReactNode;
  render?: (row: T, index: number) => React.ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  empty?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  empty,
  emptyTitle = 'No data',
  emptyDescription,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner />
      </div>
    );
  }

  if (data.length === 0) {
    if (empty) return <>{empty}</>;
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-x-auto -mx-1 sm:mx-0">
      <table className="w-full min-w-[580px] divide-y divide-slate-800 text-left text-xs sm:text-sm">
        <thead className="bg-slate-950/90 border-b border-slate-800">
          <tr>
            {columns.map((col) => (
              <th
                key={String(col.key)}
                scope="col"
                className={`px-2.5 sm:px-4 py-2.5 sm:py-3 font-semibold text-slate-400 uppercase tracking-wider text-[11px] whitespace-nowrap ${col.className ?? ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800 bg-slate-900/60">
          {data.map((row, index) => (
            <tr key={rowKey(row)} className="hover:bg-slate-800/60 transition-colors">
              {columns.map((col) => (
                <td key={String(col.key)} className={`px-2.5 sm:px-4 py-2 sm:py-3 text-slate-200 ${col.className ?? ''}`}>
                  {col.render ? col.render(row, index) : (row[col.key as keyof T] as React.ReactNode)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
