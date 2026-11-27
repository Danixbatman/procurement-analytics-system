import React from 'react';
import { Calendar, FlaskConical, Menu } from 'lucide-react';
import { useProcurement } from '../../context/ProcurementContext';
import { NavigationSection } from '../../types/procurement';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  activeSection: NavigationSection;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeSection, onOpenMobileMenu }) => {
  const { dataset, asOfDate } = useProcurement();
  const currentTitle = NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Dashboard';
  const hasSyntheticRecords = dataset.purchaseOrders.some((p) => p.isSyntheticDemo);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              {currentTitle}
            </h1>
            <p className="text-xs text-slate-500">{dataset.settings.companyName}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasSyntheticRecords && (
            <span
              title="Demo dataset consists of synthetic records generated for analytical demonstration."
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Synthetic Demo Data
            </span>
          )}
          <span
            title="Reference date used for overdue and due-order calculations"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            As of {asOfDate}
          </span>
        </div>
      </div>
    </header>
  );
};
