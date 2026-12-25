import React from 'react';

export const FILTER_INPUT_CLASS =
  'w-full min-w-0 h-10 px-3.5 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-[#3b82f6] focus:border-[#3b82f6] focus:outline-none transition-colors';

export const FILTER_SELECT_CLASS =
  'w-full min-w-0 h-10 px-3 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-[#3b82f6] focus:border-[#3b82f6] focus:outline-none transition-colors truncate';

export const FILTER_DATE_CLASS =
  'w-full min-w-0 h-10 px-3 text-sm border border-slate-300 rounded-xl bg-white text-slate-800 focus:ring-2 focus:ring-[#3b82f6] focus:border-[#3b82f6] focus:outline-none transition-colors';

/**
 * Shared responsive filter bar container.
 * Uses compact 2-column grids on mobile, balanced columns on tablet, and single-row on desktop.
 */
const FilterBar = ({ gridClassName = 'grid-cols-2 lg:grid-cols-4', hasFilters = false, onClear, children }) => {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 sm:p-4">
      <div className={`grid ${gridClassName} gap-2.5 sm:gap-3 items-center`}>
        {children}
      </div>
      {hasFilters && onClear && (
        <div className="mt-2.5 sm:mt-3 flex justify-end">
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-semibold text-[#3b82f6] hover:text-[#1e3a5f] transition-colors"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
};

export default FilterBar;
