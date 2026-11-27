import React from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  DatabaseZap,
  FileSpreadsheet,
  LayoutDashboard,
  Lightbulb,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavigationSection } from '../../types/procurement';

interface NavItem {
  id: NavigationSection;
  label: string;
  icon: React.ReactNode;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'purchase-orders', label: 'Purchase Orders', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'suppliers', label: 'Suppliers', icon: <Building2 className="h-4 w-4" /> },
  { id: 'spend-analysis', label: 'Spend Analysis', icon: <BarChart3 className="h-4 w-4" /> },
  {
    id: 'procurement-performance',
    label: 'Procurement Performance',
    icon: <Activity className="h-4 w-4" />,
  },
  { id: 'insights', label: 'Procurement Insights', icon: <Lightbulb className="h-4 w-4" /> },
  { id: 'import-data', label: 'Import Data', icon: <DatabaseZap className="h-4 w-4" /> },
  { id: 'reports', label: 'Reports', icon: <FileSpreadsheet className="h-4 w-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

interface SidebarProps {
  activeSection: NavigationSection;
  onSelect: (section: NavigationSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
}) => {
  const navList = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">ProcureOps BI</div>
            <div className="text-[11px] text-slate-400">Procurement Analytics</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const active = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className={active ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400">
        <div className="font-medium text-slate-300">Portfolio Edition v1.0</div>
        <div className="mt-0.5">LocalStorage • Deterministic Engine</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        <div className="sticky top-0 h-screen">{navList}</div>
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{navList}</div>
        </div>
      )}
    </>
  );
};
