export type ProcurementCategory =
  | 'Raw Materials'
  | 'Packaging'
  | 'Machinery'
  | 'Maintenance'
  | 'Transportation'
  | 'Office Supplies';

export const PROCUREMENT_CATEGORIES: ProcurementCategory[] = [
  'Raw Materials',
  'Packaging',
  'Machinery',
  'Maintenance',
  'Transportation',
  'Office Supplies',
];

export type POStatus =
  | 'Pending'
  | 'Approved'
  | 'Ordered'
  | 'Partially Delivered'
  | 'Delivered'
  | 'Cancelled';

export const PO_STATUSES: POStatus[] = [
  'Pending',
  'Approved',
  'Ordered',
  'Partially Delivered',
  'Delivered',
  'Cancelled',
];

export type PaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overdue';

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'Unpaid',
  'Partially Paid',
  'Paid',
  'Overdue',
];

export type DeliveryStatus =
  | 'Delivered On Time'
  | 'Delivered Early'
  | 'Delivered Late'
  | 'Overdue'
  | 'On Track'
  | 'Cancelled';

export type SupplierStatus = 'Active' | 'On Probation' | 'Inactive';

export type SupplierTier = 'Excellent' | 'Good' | 'Average' | 'Poor' | 'Insufficient Data';

export type NavigationSection =
  | 'dashboard'
  | 'purchase-orders'
  | 'suppliers'
  | 'spend-analysis'
  | 'procurement-performance'
  | 'insights'
  | 'import-data'
  | 'reports'
  | 'settings';

export interface PurchaseOrder {
  poNumber: string;
  requisitionNumber: string;
  supplierId: string;
  supplierName: string;
  category: ProcurementCategory;
  itemCode?: string;
  itemDescription: string;
  unitOfMeasure?: string;
  orderQuantity: number;
  unitPrice: number;
  baselineUnitPrice?: number | null;
  totalOrderValue: number;
  orderDate: string; // YYYY-MM-DD
  requisitionDate?: string | null; // YYYY-MM-DD
  poApprovalDate?: string | null; // YYYY-MM-DD
  expectedDeliveryDate: string; // YYYY-MM-DD
  actualDeliveryDate: string | null; // YYYY-MM-DD or null
  quantityReceived?: number | null;
  poStatus: POStatus;
  paymentStatus: PaymentStatus;
  notes?: string;
  isSyntheticDemo?: boolean;
}

export interface ComputedDeliveryInfo {
  deliveryStatus: DeliveryStatus;
  delayDays: number | null; // Actual - Expected (for delivered), or currentDate - Expected (if overdue > 0)
  overdueDays: number; // > 0 only when undelivered non-cancelled and expected date has passed
  isDelayedOrOverdue: boolean;
  isDelivered: boolean;
  isEligibleForOtd: boolean;
  isOnTimeDelivered: boolean | null;
  leadTimeDays: number | null; // Actual - Order Date for delivered orders
  cycleTimeDays: number | null; // Approval Date - Requisition Date where both exist
}

export interface EnrichedPurchaseOrder extends PurchaseOrder {
  delivery: ComputedDeliveryInfo;
  effectiveQuantityReceived: number;
  realizedSavings: number | null; // Only when valid baselineUnitPrice exists
}

export interface Supplier {
  supplierId: string;
  supplierName: string;
  category: ProcurementCategory;
  contactPerson: string;
  contactEmail?: string;
  contactPhone?: string;
  location: string;
  manualQualityScore: number | null; // 0-100 manually entered audit/QA rating
  contractLeadTimeDays?: number;
  status: SupplierStatus;
  isSyntheticDemo?: boolean;
}

export interface SupplierPerformanceMetrics {
  supplier: Supplier;
  totalPurchaseOrders: number;
  activePurchaseOrders: number;
  deliveredOrdersCount: number;
  delayedOrOverdueOrdersCount: number;
  totalProcurementSpend: number;
  onTimeDeliveryRate: number | null; // 0-100
  otdEligibleCount: number;
  receiptQualityRate: number | null; // Calculated strictly from Goods Receipts
  receiptInspectedQty: number;
  qualityScoreUsed: number | null; // Receipt quality if available, else manualQualityScore
  qualitySource: 'Goods Receipts (Calculated)' | 'Manual QA Entry' | 'Not Available';
  fulfilmentRate: number | null; // 0-100
  fulfilmentEligibleCount: number;
  averageLeadTimeDays: number | null;
  leadTimeScore: number | null; // 0-100 normalized against benchmark
  weightedPerformanceScore: number | null; // 40% OTD + 30% Quality + 20% Fulfilment + 10% Lead Time
  classification: SupplierTier;
  isUnderperforming: boolean;
}

export interface GoodsReceipt {
  receiptId: string;
  poNumber: string;
  supplierId: string;
  receiptDate: string; // YYYY-MM-DD
  quantityReceived: number;
  quantityAccepted: number;
  quantityRejected: number;
  inspectionStatus: 'Passed' | 'Partial Pass' | 'Failed' | 'Pending Inspection';
  qualityNotes?: string;
  isSyntheticDemo?: boolean;
}

export interface Requisition {
  requisitionNumber: string;
  requisitionDate: string; // YYYY-MM-DD
  approvalDate: string | null; // YYYY-MM-DD
  department: string;
  requestedBy: string;
  category: ProcurementCategory;
  itemDescription: string;
  estimatedBudget: number;
  status: 'Pending Approval' | 'Approved' | 'Converted to PO' | 'Rejected';
  linkedPoNumber?: string | null;
  isSyntheticDemo?: boolean;
}

export interface AppSettings {
  companyName: string;
  currencyCode: 'USD' | 'EUR' | 'GBP' | 'INR';
  currencySymbol: string;
  benchmarkLeadTimeDays: number;
  otdTargetPct: number;
  qualityTargetPct: number;
  fulfilmentTargetPct: number;
  delayedRateAlertPct: number;
  referenceDateOverride: string | null;
}

export interface ProcurementDataset {
  purchaseOrders: PurchaseOrder[];
  suppliers: Supplier[];
  goodsReceipts: GoodsReceipt[];
  requisitions: Requisition[];
  settings: AppSettings;
  lastUpdatedAt: string;
}

export interface DashboardFilterState {
  startDate: string;
  endDate: string;
  category: ProcurementCategory | 'All';
  supplierId: string | 'All';
  poStatus: POStatus | 'All';
}

export interface KpiDefinitionMetric {
  id: string;
  name: string;
  definition: string;
  calculationMethod: string;
  actualValue: number | null;
  formattedValue: string;
  unit: 'currency' | 'percent' | 'days' | 'count';
  eligibleCount: number;
  excludedOrMissingCount: number;
  targetText?: string;
  status: 'healthy' | 'warning' | 'critical' | 'neutral';
  interpretation: string;
}

export interface DashboardKpis {
  totalProcurementSpend: number;
  totalPurchaseOrders: number;
  validPurchaseOrdersCount: number;
  cancelledOrdersCount: number;
  pendingPurchaseOrders: number;
  inFlightOrdersCount: number;
  deliveredPurchaseOrders: number;
  delayedPurchaseOrders: number;
  onTimeDeliveryRate: number | null;
  otdEligibleCount: number;
  averageProcurementCycleTime: number | null;
  cycleTimeEligibleCount: number;
  costSavings: number | null;
  costSavingsBaselineCount: number;
  averagePurchaseOrderValue: number | null;
}

export interface ProcurementInsight {
  id: string;
  severity: 'info' | 'warning' | 'critical' | 'positive';
  category: 'Spend Concentration' | 'Delivery Risk' | 'Category Budget' | 'Cycle & Operations' | 'Cost Savings';
  title: string;
  summary: string;
  metricValue: string;
  recommendation: string;
  ruleExplanation: string;
}

export interface CostSavingOpportunity {
  itemCode: string;
  itemDescription: string;
  category: ProcurementCategory;
  unitOfMeasure: string;
  lowestSupplierId: string;
  lowestSupplierName: string;
  lowestAvgUnitPrice: number;
  highestSupplierId: string;
  highestSupplierName: string;
  highestAvgUnitPrice: number;
  higherPriceQuantity: number;
  higherPriceSpend: number;
  estimatedSavingsPotential: number;
  priceSpreadPct: number;
  supplierQuotesCount: number;
}

export type ImportEntityType = 'purchaseOrders' | 'suppliers' | 'goodsReceipts' | 'requisitions';

export interface ImportRowError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface CsvImportPreview<T> {
  entityType: ImportEntityType;
  fileName: string;
  headers: string[];
  missingHeaders: string[];
  totalRows: number;
  validRows: T[];
  errors: ImportRowError[];
  duplicateIds: string[];
  previewSample: Record<string, string>[];
}
