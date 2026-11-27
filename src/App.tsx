import React, { useState } from 'react';
import { ErrorBanner, LoadingState } from './components/common/StateFeedback';
import { ToastContainer } from './components/common/ToastContainer';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ProcurementProvider, useProcurement } from './context/ProcurementContext';
import { DashboardPage } from './pages/DashboardPage';
import { ImportDataPage } from './pages/ImportDataPage';
import { InsightsPage } from './pages/InsightsPage';
import { ProcurementPerformancePage } from './pages/ProcurementPerformancePage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SpendAnalysisPage } from './pages/SpendAnalysisPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { NavigationSection } from './types/procurement';

const AppContent: React.FC = () => {
  const [activeSection, setActiveSection] = useState<NavigationSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isLoading, storageError } = useProcurement();

  const renderSection = () => {
    if (isLoading) return <LoadingState />;
    switch (activeSection) {
      case 'dashboard':
        return <DashboardPage />;
      case 'purchase-orders':
        return <PurchaseOrdersPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'spend-analysis':
        return <SpendAnalysisPage />;
      case 'procurement-performance':
        return <ProcurementPerformancePage />;
      case 'insights':
        return <InsightsPage />;
      case 'import-data':
        return <ImportDataPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {storageError && (
            <div className="mb-4">
              <ErrorBanner message={storageError} />
            </div>
          )}
          {renderSection()}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <ProcurementProvider>
      <AppContent />
    </ProcurementProvider>
  );
}

export default App;
