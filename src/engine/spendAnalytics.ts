import {
  CostSavingOpportunity,
  EnrichedPurchaseOrder,
  PO_STATUSES,
  POStatus,
  PROCUREMENT_CATEGORIES,
  ProcurementCategory,
} from '../types/procurement';
import { formatMonthLabel, monthKeyFromISO } from './dateUtils';
import { roundTo } from './formatters';

export interface MonthlySpendPoint {
  monthKey: string;
  monthLabel: string;
  spend: number;
  orderCount: number;
  delayedCount: number;
}

export interface CategorySpendPoint {
  category: ProcurementCategory;
  spend: number;
  orderCount: number;
  sharePct: number;
  avgOrderValue: number;
}

export interface SupplierSpendPoint {
  supplierId: string;
  supplierName: string;
  category: ProcurementCategory;
  spend: number;
  orderCount: number;
  sharePct: number;
  cumulativeSharePct: number;
  isHighSpend: boolean;
}

export interface PoStatusDistributionPoint {
  status: POStatus;
  count: number;
  spend: number;
  sharePct: number;
}

export interface DelayedSupplierAnalysisPoint {
  supplierId: string;
  supplierName: string;
  delayedCount: number;
  lateDeliveredCount: number;
  overdueOpenCount: number;
  avgDelayDays: number;
  maxDelayDays: number;
  delayedSpendAtRisk: number;
  totalSupplierOrders: number;
  delayRatePct: number;
}

export function aggregateMonthlySpend(
  orders: EnrichedPurchaseOrder[]
): MonthlySpendPoint[] {
  const map = new Map<string, { spend: number; orderCount: number; delayedCount: number }>();

  for (const po of orders) {
    if (po.poStatus === 'Cancelled') continue;
    const key = monthKeyFromISO(po.orderDate);
    const existing = map.get(key) ?? { spend: 0, orderCount: 0, delayedCount: 0 };
    existing.spend += po.totalOrderValue;
    existing.orderCount += 1;
    if (po.delivery.isDelayedOrOverdue) existing.delayedCount += 1;
    map.set(key, existing);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, data]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      spend: roundTo(data.spend, 2),
      orderCount: data.orderCount,
      delayedCount: data.delayedCount,
    }));
}

export function aggregateSpendByCategory(
  orders: EnrichedPurchaseOrder[]
): CategorySpendPoint[] {
  const valid = orders.filter((po) => po.poStatus !== 'Cancelled');
  const totalSpend = valid.reduce((sum, po) => sum + po.totalOrderValue, 0);

  const map = new Map<ProcurementCategory, { spend: number; count: number }>();
  for (const cat of PROCUREMENT_CATEGORIES) {
    map.set(cat, { spend: 0, count: 0 });
  }

  for (const po of valid) {
    const entry = map.get(po.category) ?? { spend: 0, count: 0 };
    entry.spend += po.totalOrderValue;
    entry.count += 1;
    map.set(po.category, entry);
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      spend: roundTo(data.spend, 2),
      orderCount: data.count,
      sharePct: totalSpend > 0 ? roundTo((data.spend / totalSpend) * 100, 1) : 0,
      avgOrderValue: data.count > 0 ? roundTo(data.spend / data.count, 2) : 0,
    }))
    .sort((a, b) => b.spend - a.spend);
}

export function aggregateSpendBySupplier(
  orders: EnrichedPurchaseOrder[]
): SupplierSpendPoint[] {
  const valid = orders.filter((po) => po.poStatus !== 'Cancelled');
  const totalSpend = valid.reduce((sum, po) => sum + po.totalOrderValue, 0);

  const map = new Map<
    string,
    { supplierName: string; category: ProcurementCategory; spend: number; count: number }
  >();

  for (const po of valid) {
    const entry = map.get(po.supplierId) ?? {
      supplierName: po.supplierName,
      category: po.category,
      spend: 0,
      count: 0,
    };
    entry.spend += po.totalOrderValue;
    entry.count += 1;
    map.set(po.supplierId, entry);
  }

  const sorted = Array.from(map.entries())
    .map(([supplierId, data]) => ({
      supplierId,
      supplierName: data.supplierName,
      category: data.category,
      spend: roundTo(data.spend, 2),
      orderCount: data.count,
      sharePct: totalSpend > 0 ? roundTo((data.spend / totalSpend) * 100, 1) : 0,
    }))
    .sort((a, b) => b.spend - a.spend);

  let runningPct = 0;
  return sorted.map((item, idx) => {
    const prevPct = runningPct;
    runningPct = roundTo(runningPct + item.sharePct, 1);
    // Highlight top Pareto spenders (contributing within first 65% of spend or > 8% single share)
    const isHighSpend = totalSpend > 0 && (item.sharePct >= 8 || (idx < 5 && prevPct < 65));
    return {
      ...item,
      cumulativeSharePct: Math.min(100, runningPct),
      isHighSpend,
    };
  });
}

export function aggregatePoStatusDistribution(
  orders: EnrichedPurchaseOrder[]
): PoStatusDistributionPoint[] {
  const totalCount = orders.length;
  const map = new Map<POStatus, { count: number; spend: number }>();
  for (const status of PO_STATUSES) {
    map.set(status, { count: 0, spend: 0 });
  }

  for (const po of orders) {
    const entry = map.get(po.poStatus) ?? { count: 0, spend: 0 };
    entry.count += 1;
    entry.spend += po.totalOrderValue;
    map.set(po.poStatus, entry);
  }

  return PO_STATUSES.map((status) => {
    const data = map.get(status)!;
    return {
      status,
      count: data.count,
      spend: roundTo(data.spend, 2),
      sharePct: totalCount > 0 ? roundTo((data.count / totalCount) * 100, 1) : 0,
    };
  });
}

export function aggregateDelayedOrdersBySupplier(
  orders: EnrichedPurchaseOrder[]
): DelayedSupplierAnalysisPoint[] {
  const bySupplier = new Map<
    string,
    {
      supplierName: string;
      totalOrders: number;
      delays: number[];
      lateDeliveredCount: number;
      overdueOpenCount: number;
      delayedSpend: number;
    }
  >();

  for (const po of orders) {
    if (po.poStatus === 'Cancelled') continue;
    const entry = bySupplier.get(po.supplierId) ?? {
      supplierName: po.supplierName,
      totalOrders: 0,
      delays: [],
      lateDeliveredCount: 0,
      overdueOpenCount: 0,
      delayedSpend: 0,
    };
    entry.totalOrders += 1;
    if (po.delivery.isDelayedOrOverdue && po.delivery.delayDays !== null) {
      entry.delays.push(po.delivery.delayDays);
      entry.delayedSpend += po.totalOrderValue;
      if (po.delivery.isDelivered) {
        entry.lateDeliveredCount += 1;
      } else {
        entry.overdueOpenCount += 1;
      }
    }
    bySupplier.set(po.supplierId, entry);
  }

  return Array.from(bySupplier.entries())
    .filter(([, data]) => data.delays.length > 0)
    .map(([supplierId, data]) => {
      const sumDelay = data.delays.reduce((a, b) => a + b, 0);
      const maxDelay = Math.max(...data.delays);
      return {
        supplierId,
        supplierName: data.supplierName,
        delayedCount: data.delays.length,
        lateDeliveredCount: data.lateDeliveredCount,
        overdueOpenCount: data.overdueOpenCount,
        avgDelayDays: roundTo(sumDelay / data.delays.length, 1),
        maxDelayDays: maxDelay,
        delayedSpendAtRisk: roundTo(data.delayedSpend, 2),
        totalSupplierOrders: data.totalOrders,
        delayRatePct: roundTo((data.delays.length / data.totalOrders) * 100, 1),
      };
    })
    .sort((a, b) => b.delayedCount - a.delayedCount || b.avgDelayDays - a.avgDelayDays);
}

/**
 * Identifies potential cost-saving opportunities ONLY where comparable products
 * (matched by itemCode or exact normalized itemDescription + UOM) are purchased from
 * multiple suppliers at different unit prices. Never fabricates savings.
 */
export function identifyCostSavingOpportunities(
  orders: EnrichedPurchaseOrder[]
): CostSavingOpportunity[] {
  const valid = orders.filter(
    (po) => po.poStatus !== 'Cancelled' && po.orderQuantity > 0 && po.unitPrice > 0
  );

  interface GroupBucket {
    itemCode: string;
    itemDescription: string;
    category: ProcurementCategory;
    unitOfMeasure: string;
    bySupplier: Map<
      string,
      { supplierName: string; totalQty: number; totalSpend: number }
    >;
  }

  const groups = new Map<string, GroupBucket>();

  for (const po of valid) {
    const key = po.itemCode?.trim()
      ? po.itemCode.trim().toUpperCase()
      : `${po.category}::${po.itemDescription.trim().toLowerCase()}`;
    const uom = po.unitOfMeasure?.trim() || 'unit';

    let group = groups.get(key);
    if (!group) {
      group = {
        itemCode: po.itemCode?.trim() || key.slice(0, 16),
        itemDescription: po.itemDescription,
        category: po.category,
        unitOfMeasure: uom,
        bySupplier: new Map(),
      };
      groups.set(key, group);
    }

    const supEntry = group.bySupplier.get(po.supplierId) ?? {
      supplierName: po.supplierName,
      totalQty: 0,
      totalSpend: 0,
    };
    supEntry.totalQty += po.orderQuantity;
    supEntry.totalSpend += po.totalOrderValue;
    group.bySupplier.set(po.supplierId, supEntry);
  }

  const opportunities: CostSavingOpportunity[] = [];

  for (const group of groups.values()) {
    if (group.bySupplier.size < 2) continue;

    const supplierStats = Array.from(group.bySupplier.entries())
      .map(([supplierId, s]) => ({
        supplierId,
        supplierName: s.supplierName,
        avgUnitPrice: s.totalSpend / s.totalQty,
        totalQty: s.totalQty,
        totalSpend: s.totalSpend,
      }))
      .sort((a, b) => a.avgUnitPrice - b.avgUnitPrice);

    const lowest = supplierStats[0];
    const highest = supplierStats[supplierStats.length - 1];
    const priceDiff = highest.avgUnitPrice - lowest.avgUnitPrice;

    if (priceDiff <= 0.01) continue;

    // Sum potential savings across all higher-priced suppliers compared to lowest supplier benchmark
    let potentialSavings = 0;
    let higherQty = 0;
    let higherSpend = 0;
    for (let i = 1; i < supplierStats.length; i++) {
      const s = supplierStats[i];
      potentialSavings += (s.avgUnitPrice - lowest.avgUnitPrice) * s.totalQty;
      higherQty += s.totalQty;
      higherSpend += s.totalSpend;
    }

    if (potentialSavings < 100) continue;

    opportunities.push({
      itemCode: group.itemCode,
      itemDescription: group.itemDescription,
      category: group.category,
      unitOfMeasure: group.unitOfMeasure,
      lowestSupplierId: lowest.supplierId,
      lowestSupplierName: lowest.supplierName,
      lowestAvgUnitPrice: roundTo(lowest.avgUnitPrice, 2),
      highestSupplierId: highest.supplierId,
      highestSupplierName: highest.supplierName,
      highestAvgUnitPrice: roundTo(highest.avgUnitPrice, 2),
      higherPriceQuantity: higherQty,
      higherPriceSpend: roundTo(higherSpend, 2),
      estimatedSavingsPotential: roundTo(potentialSavings, 2),
      priceSpreadPct: roundTo(
        ((highest.avgUnitPrice - lowest.avgUnitPrice) / lowest.avgUnitPrice) * 100,
        1
      ),
      supplierQuotesCount: supplierStats.length,
    });
  }

  return opportunities.sort(
    (a, b) => b.estimatedSavingsPotential - a.estimatedSavingsPotential
  );
}
