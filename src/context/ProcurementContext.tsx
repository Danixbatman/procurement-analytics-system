import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, generateSyntheticDemoDataset } from '../data/demoData';
import { roundTo } from '../engine/formatters';
import { enrichPurchaseOrders, getEffectiveAsOfDate } from '../engine/kpiEngine';
import { calculateSupplierScorecards } from '../engine/supplierScorecard';
import { procurementRepository } from '../services/procurementRepository';
import {
  AppSettings,
  DashboardFilterState,
  EnrichedPurchaseOrder,
  GoodsReceipt,
  ImportEntityType,
  ProcurementDataset,
  PurchaseOrder,
  Requisition,
  Supplier,
  SupplierPerformanceMetrics,
} from '../types/procurement';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ProcurementContextValue {
  dataset: ProcurementDataset;
  enrichedOrders: EnrichedPurchaseOrder[];
  supplierScorecards: SupplierPerformanceMetrics[];
  asOfDate: string;
  isLoading: boolean;
  storageError: string | null;
  filters: DashboardFilterState;
  setFilters: React.Dispatch<React.SetStateAction<DashboardFilterState>>;
  resetFilters: () => void;
  addPurchaseOrder: (po: PurchaseOrder) => void;
  updatePurchaseOrder: (originalPoNumber: string, updated: PurchaseOrder) => void;
  deletePurchaseOrder: (poNumber: string) => void;
  addSupplier: (supplier: Supplier) => void;
  updateSupplier: (originalSupplierId: string, updated: Supplier) => void;
  deleteSupplier: (supplierId: string) => void;
  importEntities: (
    entityType: ImportEntityType,
    rows: (PurchaseOrder | Supplier | GoodsReceipt | Requisition)[],
    mode: 'append' | 'replace'
  ) => void;
  updateSettings: (next: AppSettings) => void;
  resetDemoData: () => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

const ProcurementContext = createContext<ProcurementContextValue | undefined>(undefined);

function computeDefaultFilters(orders: PurchaseOrder[]): DashboardFilterState {
  if (orders.length === 0) {
    return {
      startDate: '',
      endDate: '',
      category: 'All',
      supplierId: 'All',
      poStatus: 'All',
    };
  }
  let minDate = orders[0].orderDate;
  let maxDate = orders[0].orderDate;
  for (const po of orders) {
    if (po.orderDate < minDate) minDate = po.orderDate;
    if (po.orderDate > maxDate) maxDate = po.orderDate;
  }
  return {
    startDate: minDate,
    endDate: maxDate,
    category: 'All',
    supplierId: 'All',
    poStatus: 'All',
  };
}

export const ProcurementProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dataset, setDataset] = useState<ProcurementDataset>(() => {
    const saved = procurementRepository.loadDataset();
    if (saved) {
      return {
        ...saved,
        settings: { ...DEFAULT_SETTINGS, ...(saved.settings ?? {}) },
        goodsReceipts: saved.goodsReceipts ?? [],
        requisitions: saved.requisitions ?? [],
      };
    }
    const fresh = generateSyntheticDemoDataset();
    procurementRepository.saveDataset(fresh);
    return fresh;
  });

  const [isLoading] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [filters, setFilters] = useState<DashboardFilterState>(() =>
    computeDefaultFilters(dataset.purchaseOrders)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      procurementRepository.saveDataset(dataset);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Unable to save data to LocalStorage.'
      );
    }
  }, [dataset]);

  const asOfDate = useMemo(
    () => getEffectiveAsOfDate(dataset.settings),
    [dataset.settings]
  );

  const enrichedOrders = useMemo(
    () =>
      enrichPurchaseOrders(
        dataset.purchaseOrders,
        dataset.goodsReceipts,
        dataset.requisitions,
        asOfDate
      ),
    [dataset.purchaseOrders, dataset.goodsReceipts, dataset.requisitions, asOfDate]
  );

  const supplierScorecards = useMemo(
    () =>
      calculateSupplierScorecards(
        dataset.suppliers,
        enrichedOrders,
        dataset.goodsReceipts,
        dataset.settings,
        asOfDate
      ),
    [dataset.suppliers, enrichedOrders, dataset.goodsReceipts, dataset.settings, asOfDate]
  );

  const resetFilters = useCallback(() => {
    setFilters(computeDefaultFilters(dataset.purchaseOrders));
  }, [dataset.purchaseOrders]);

  const addPurchaseOrder = useCallback(
    (po: PurchaseOrder) => {
      const normalized: PurchaseOrder = {
        ...po,
        totalOrderValue: roundTo(po.orderQuantity * po.unitPrice, 2),
      };
      setDataset((prev) => ({
        ...prev,
        purchaseOrders: [normalized, ...prev.purchaseOrders],
        lastUpdatedAt: new Date().toISOString(),
      }));
      setFilters((prev) => ({
        ...prev,
        startDate:
          prev.startDate && normalized.orderDate < prev.startDate
            ? normalized.orderDate
            : prev.startDate,
        endDate:
          prev.endDate && normalized.orderDate > prev.endDate
            ? normalized.orderDate
            : prev.endDate,
      }));
      pushToast('success', `Purchase Order ${normalized.poNumber} created.`);
    },
    [pushToast]
  );

  const updatePurchaseOrder = useCallback(
    (originalPoNumber: string, updated: PurchaseOrder) => {
      const normalized: PurchaseOrder = {
        ...updated,
        totalOrderValue: roundTo(updated.orderQuantity * updated.unitPrice, 2),
      };
      setDataset((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((item) =>
          item.poNumber === originalPoNumber ? normalized : item
        ),
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('success', `Purchase Order ${normalized.poNumber} updated.`);
    },
    [pushToast]
  );

  const deletePurchaseOrder = useCallback(
    (poNumber: string) => {
      setDataset((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.filter((item) => item.poNumber !== poNumber),
        goodsReceipts: prev.goodsReceipts.filter((gr) => gr.poNumber !== poNumber),
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('info', `Purchase Order ${poNumber} deleted.`);
    },
    [pushToast]
  );

  const addSupplier = useCallback(
    (supplier: Supplier) => {
      setDataset((prev) => ({
        ...prev,
        suppliers: [supplier, ...prev.suppliers],
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('success', `Supplier ${supplier.supplierName} added.`);
    },
    [pushToast]
  );

  const updateSupplier = useCallback(
    (originalSupplierId: string, updated: Supplier) => {
      setDataset((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) =>
          s.supplierId === originalSupplierId ? updated : s
        ),
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.supplierId === originalSupplierId
            ? { ...po, supplierId: updated.supplierId, supplierName: updated.supplierName }
            : po
        ),
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('success', `Supplier ${updated.supplierName} updated.`);
    },
    [pushToast]
  );

  const deleteSupplier = useCallback(
    (supplierId: string) => {
      setDataset((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.supplierId !== supplierId),
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('info', `Supplier ${supplierId} removed.`);
    },
    [pushToast]
  );

  const importEntities = useCallback(
    (
      entityType: ImportEntityType,
      rows: (PurchaseOrder | Supplier | GoodsReceipt | Requisition)[],
      mode: 'append' | 'replace'
    ) => {
      setDataset((prev) => {
        const next: ProcurementDataset = {
          ...prev,
          lastUpdatedAt: new Date().toISOString(),
        };

        if (entityType === 'purchaseOrders') {
          const typed = rows as PurchaseOrder[];
          next.purchaseOrders =
            mode === 'replace' ? typed : [...typed, ...prev.purchaseOrders];
        } else if (entityType === 'suppliers') {
          const typed = rows as Supplier[];
          next.suppliers = mode === 'replace' ? typed : [...typed, ...prev.suppliers];
        } else if (entityType === 'goodsReceipts') {
          const typed = rows as GoodsReceipt[];
          next.goodsReceipts =
            mode === 'replace' ? typed : [...typed, ...prev.goodsReceipts];
        } else if (entityType === 'requisitions') {
          const typed = rows as Requisition[];
          next.requisitions =
            mode === 'replace' ? typed : [...typed, ...prev.requisitions];
        }
        return next;
      });

      if (entityType === 'purchaseOrders') {
        const typed = rows as PurchaseOrder[];
        if (typed.length > 0) {
          setFilters((prev) => {
            if (mode === 'replace') return computeDefaultFilters(typed);
            let startDate = prev.startDate;
            let endDate = prev.endDate;
            for (const r of typed) {
              if (!startDate || r.orderDate < startDate) startDate = r.orderDate;
              if (!endDate || r.orderDate > endDate) endDate = r.orderDate;
            }
            return { ...prev, startDate, endDate };
          });
        }
      }

      pushToast(
        'success',
        `Imported ${rows.length} ${entityType} record(s) (${mode} mode).`
      );
    },
    [pushToast]
  );

  const updateSettings = useCallback(
    (next: AppSettings) => {
      setDataset((prev) => ({
        ...prev,
        settings: next,
        lastUpdatedAt: new Date().toISOString(),
      }));
      pushToast('success', 'System settings updated.');
    },
    [pushToast]
  );

  const resetDemoData = useCallback(() => {
    procurementRepository.clearDataset();
    const fresh = generateSyntheticDemoDataset();
    setDataset(fresh);
    setFilters(computeDefaultFilters(fresh.purchaseOrders));
    pushToast('info', 'Synthetic demonstration dataset restored to defaults.');
  }, [pushToast]);

  const value: ProcurementContextValue = {
    dataset,
    enrichedOrders,
    supplierScorecards,
    asOfDate,
    isLoading,
    storageError,
    filters,
    setFilters,
    resetFilters,
    addPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    importEntities,
    updateSettings,
    resetDemoData,
    toasts,
    pushToast,
    dismissToast,
  };

  return (
    <ProcurementContext.Provider value={value}>{children}</ProcurementContext.Provider>
  );
};

export function useProcurement(): ProcurementContextValue {
  const ctx = useContext(ProcurementContext);
  if (!ctx) {
    throw new Error('useProcurement must be used within ProcurementProvider');
  }
  return ctx;
}
