import {
  AppSettings,
  EnrichedPurchaseOrder,
  GoodsReceipt,
  Supplier,
  SupplierPerformanceMetrics,
  SupplierTier,
} from '../types/procurement';
import { roundTo } from './formatters';
import { isEligibleForFulfilment } from './kpiEngine';

export const SCORECARD_WEIGHTS = {
  onTimeDelivery: 0.4,
  qualityAcceptance: 0.3,
  poFulfilment: 0.2,
  leadTimePerformance: 0.1,
} as const;

/**
 * Normalizes supplier average lead time relative to the benchmark lead time.
 * - Meeting benchmark scores 80 points.
 * - Faster than benchmark scales up to 100 points (at <= 2 days).
 * - Slower than benchmark scales linearly down to 0 points (at >= 2.5 * benchmark).
 */
export function normalizeLeadTimeScore(
  avgLeadTimeDays: number | null,
  benchmarkDays: number
): number | null {
  if (avgLeadTimeDays === null || !Number.isFinite(avgLeadTimeDays)) return null;
  const safeBenchmark = Math.max(3, benchmarkDays);

  if (avgLeadTimeDays <= safeBenchmark) {
    const clamped = Math.max(2, avgLeadTimeDays);
    const ratio = (safeBenchmark - clamped) / Math.max(1, safeBenchmark - 2);
    return roundTo(80 + 20 * ratio, 1);
  }

  const maxWorst = safeBenchmark * 2.5;
  if (avgLeadTimeDays >= maxWorst) return 0;
  const excessRatio = (avgLeadTimeDays - safeBenchmark) / (maxWorst - safeBenchmark);
  return roundTo(Math.max(0, 80 * (1 - excessRatio)), 1);
}

export function classifySupplierScore(score: number | null): SupplierTier {
  if (score === null || !Number.isFinite(score)) return 'Insufficient Data';
  const rounded = Math.round(score);
  if (rounded >= 90) return 'Excellent';
  if (rounded >= 75) return 'Good';
  if (rounded >= 60) return 'Average';
  return 'Poor';
}

export function calculateSupplierScorecards(
  suppliers: Supplier[],
  orders: EnrichedPurchaseOrder[],
  goodsReceipts: GoodsReceipt[],
  settings: AppSettings,
  asOfDate: string
): SupplierPerformanceMetrics[] {
  const receiptsBySupplier = new Map<string, GoodsReceipt[]>();
  for (const gr of goodsReceipts) {
    const list = receiptsBySupplier.get(gr.supplierId) ?? [];
    list.push(gr);
    receiptsBySupplier.set(gr.supplierId, list);
  }

  const ordersBySupplier = new Map<string, EnrichedPurchaseOrder[]>();
  for (const po of orders) {
    const list = ordersBySupplier.get(po.supplierId) ?? [];
    list.push(po);
    ordersBySupplier.set(po.supplierId, list);
  }

  return suppliers.map((supplier) => {
    const supplierOrders = ordersBySupplier.get(supplier.supplierId) ?? [];
    const activeOrders = supplierOrders.filter((po) => po.poStatus !== 'Cancelled');
    const deliveredOrders = activeOrders.filter((po) => po.delivery.isDelivered);
    const delayedOrOverdueCount = activeOrders.filter(
      (po) => po.delivery.isDelayedOrOverdue
    ).length;

    const totalSpend = roundTo(
      activeOrders.reduce((sum, po) => sum + po.totalOrderValue, 0),
      2
    );

    // 1. On-Time Delivery Rate (40%)
    const otdEligible = activeOrders.filter((po) => po.delivery.isEligibleForOtd);
    const otdOnTime = otdEligible.filter((po) => po.delivery.isOnTimeDelivered === true).length;
    const onTimeDeliveryRate =
      otdEligible.length > 0 ? roundTo((otdOnTime / otdEligible.length) * 100, 1) : null;

    // 2. Quality Acceptance Rate (30%) - calculated from Goods Receipts first, fallback clearly marked as Manual QA
    const supplierReceipts = receiptsBySupplier.get(supplier.supplierId) ?? [];
    let inspectedQty = 0;
    let acceptedQty = 0;
    for (const gr of supplierReceipts) {
      if (gr.inspectionStatus !== 'Pending Inspection') {
        const denom = gr.quantityAccepted + gr.quantityRejected;
        inspectedQty += denom > 0 ? denom : gr.quantityReceived;
        acceptedQty += gr.quantityAccepted;
      }
    }

    const receiptQualityRate =
      inspectedQty > 0 ? roundTo((acceptedQty / inspectedQty) * 100, 1) : null;

    let qualityScoreUsed: number | null = null;
    let qualitySource: SupplierPerformanceMetrics['qualitySource'] = 'Not Available';
    if (receiptQualityRate !== null) {
      qualityScoreUsed = receiptQualityRate;
      qualitySource = 'Goods Receipts (Calculated)';
    } else if (
      supplier.manualQualityScore !== null &&
      supplier.manualQualityScore !== undefined &&
      Number.isFinite(supplier.manualQualityScore)
    ) {
      qualityScoreUsed = roundTo(supplier.manualQualityScore, 1);
      qualitySource = 'Manual QA Entry';
    }

    // 3. PO Fulfilment Rate (20%)
    const fulfilmentEligible = activeOrders.filter((po) =>
      isEligibleForFulfilment(po, asOfDate)
    );
    const orderedQty = fulfilmentEligible.reduce((sum, po) => sum + po.orderQuantity, 0);
    const receivedQty = fulfilmentEligible.reduce(
      (sum, po) => sum + po.effectiveQuantityReceived,
      0
    );
    const fulfilmentRate =
      orderedQty > 0 ? roundTo(Math.min(100, (receivedQty / orderedQty) * 100), 1) : null;

    // 4. Average Lead Time & Normalized Lead Time Score (10%)
    const leadEligible = deliveredOrders.filter((po) => po.delivery.leadTimeDays !== null);
    const averageLeadTimeDays =
      leadEligible.length > 0
        ? roundTo(
            leadEligible.reduce((sum, po) => sum + po.delivery.leadTimeDays!, 0) /
              leadEligible.length,
            1
          )
        : null;

    const leadTimeScore = normalizeLeadTimeScore(
      averageLeadTimeDays,
      settings.benchmarkLeadTimeDays
    );

    let weightedPerformanceScore: number | null = null;
    if (
      onTimeDeliveryRate !== null &&
      qualityScoreUsed !== null &&
      fulfilmentRate !== null &&
      leadTimeScore !== null
    ) {
      weightedPerformanceScore = roundTo(
        onTimeDeliveryRate * SCORECARD_WEIGHTS.onTimeDelivery +
          qualityScoreUsed * SCORECARD_WEIGHTS.qualityAcceptance +
          fulfilmentRate * SCORECARD_WEIGHTS.poFulfilment +
          leadTimeScore * SCORECARD_WEIGHTS.leadTimePerformance,
        1
      );
    }

    const classification = classifySupplierScore(weightedPerformanceScore);
    const isUnderperforming =
      classification === 'Poor' ||
      classification === 'Average' ||
      (onTimeDeliveryRate !== null && onTimeDeliveryRate < 75) ||
      (qualityScoreUsed !== null && qualityScoreUsed < 90);

    return {
      supplier,
      totalPurchaseOrders: supplierOrders.length,
      activePurchaseOrders: activeOrders.length,
      deliveredOrdersCount: deliveredOrders.length,
      delayedOrOverdueOrdersCount: delayedOrOverdueCount,
      totalProcurementSpend: totalSpend,
      onTimeDeliveryRate,
      otdEligibleCount: otdEligible.length,
      receiptQualityRate,
      receiptInspectedQty: inspectedQty,
      qualityScoreUsed,
      qualitySource,
      fulfilmentRate,
      fulfilmentEligibleCount: fulfilmentEligible.length,
      averageLeadTimeDays,
      leadTimeScore,
      weightedPerformanceScore,
      classification,
      isUnderperforming,
    };
  });
}
