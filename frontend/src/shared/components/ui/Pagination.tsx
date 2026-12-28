import React from 'react';

export interface PaginationProps {
  page: number;
  lastPage: number;
  onPageChange: (page: number) => void;
}

function getPageNumbers(page: number, lastPage: number): Array<number | 'ellipsis'> {
  const pages: Array<number | 'ellipsis'> = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(lastPage, page + 2);

  if (start > 1) {
    pages.push(1);
    if (start > 2) pages.push('ellipsis');
  }

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (end < lastPage) {
    if (end < lastPage - 1) pages.push('ellipsis');
    pages.push(lastPage);
  }

  return pages;
}

export function Pagination({ page, lastPage, onPageChange }: PaginationProps) {
  if (lastPage <= 1) return null;

  const pages = getPageNumbers(page, lastPage);

  const navButtonClass =
    'inline-flex h-8 w-8 items-center justify-center rounded-md text-sm transition-colors focus:outline-none';

  return (
    <nav className="flex items-center justify-center gap-1" aria-label="Pagination">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className={`${navButtonClass} ${
          page <= 1
            ? 'cursor-not-allowed text-slate-600'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
        aria-label="Previous page"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      {pages.map((p, index) =>
        p === 'ellipsis' ? (
          <span key={`ellipsis-${index}`} className="px-1 text-sm text-slate-500">
            &hellip;
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`${navButtonClass} ${
              p === page
                ? 'bg-red-600 font-bold text-white shadow-sm shadow-red-600/30'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= lastPage}
        className={`${navButtonClass} ${
          page >= lastPage
            ? 'cursor-not-allowed text-slate-600'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
        aria-label="Next page"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </nav>
  );
}

export default Pagination;
