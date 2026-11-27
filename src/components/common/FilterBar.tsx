import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { useProcurement } from '../../context/ProcurementContext';
import {
  DashboardFilterState,
  PO_STATUSES,
  POStatus,
  PROCUREMENT_CATEGORIES,
  ProcurementCategory,
} from '../../types/procurement';

interface FilterBarProps {
  showStatusFilter?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({ showStatusFilter = true }) => {
  const { dataset, filters, setFilters, resetFilters } = useProcurement();

  const updateField = <K extends keyof DashboardFilterState>(
    key: K,
    val: DashboardFilterState[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <Filter className="h-3.5 w-3.5 text-blue-600" />
          <span>Analytical Filters</span>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <RotateCcw className="h-3 w-3" />
          Reset Filters
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Order Date From
          </label>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => updateField('startDate', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Order Date To
          </label>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => updateField('endDate', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
          <select
            value={filters.category}
            onChange={(e) =>
              updateField('category', e.target.value as ProcurementCategory | 'All')
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Categories</option>
            {PROCUREMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Supplier</label>
          <select
            value={filters.supplierId}
            onChange={(e) => updateField('supplierId', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Suppliers ({dataset.suppliers.length})</option>
            {[...dataset.suppliers]
              .sort((a, b) => a.supplierName.localeCompare(b.supplierName))
              .map((sup) => (
                <option key={sup.supplierId} value={sup.supplierId}>
                  {sup.supplierName}
                </option>
              ))}
          </select>
        </div>

        {showStatusFilter && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              PO Status
            </label>
            <select
              value={filters.poStatus}
              onChange={(e) => updateField('poStatus', e.target.value as POStatus | 'All')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="All">All PO Statuses</option>
              {PO_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};
