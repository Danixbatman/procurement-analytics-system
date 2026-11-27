import { ProcurementDataset } from '../types/procurement';

/**
 * Repository abstraction allowing seamless transition from LocalStorage
 * to a REST/GraphQL backend API without altering UI or analytics layers.
 */
export interface ProcurementRepository {
  loadDataset(): ProcurementDataset | null;
  saveDataset(dataset: ProcurementDataset): void;
  clearDataset(): void;
}

const STORAGE_KEY = 'procureops_bi_dataset_v1';

export class LocalStorageProcurementRepository implements ProcurementRepository {
  loadDataset(): ProcurementDataset | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ProcurementDataset;
      if (
        !parsed ||
        !Array.isArray(parsed.purchaseOrders) ||
        !Array.isArray(parsed.suppliers)
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  saveDataset(dataset: ProcurementDataset): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch (err) {
      console.error('Failed to persist procurement dataset to localStorage:', err);
    }
  }

  clearDataset(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error('Failed to clear localStorage:', err);
    }
  }
}

export const procurementRepository: ProcurementRepository =
  new LocalStorageProcurementRepository();
