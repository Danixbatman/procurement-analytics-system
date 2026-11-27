import {
  AppSettings,
  ComputedDeliveryInfo,
  DashboardFilterState,
  DashboardKpis,
  EnrichedPurchaseOrder,
  GoodsReceipt,
  KpiDefinitionMetric,
  PurchaseOrder,
  Requisition,
} from '../types/procurement';
import {
  diffDaysISO,
  isDateWithinRange,
  isValidISODate,
  todayISO,
} from './dateUtils';
import {
  formatCurrency,
  formatDays,
  formatPercent,
  roundTo,
  safeDivide,
} from './formatters';

export function getEffectiveAsOfDate(settings: Pick<AppSettings, 'referenceDateOverride'>): string {
  if (settings.referenceDateOverride && isValidISODate(settings.referenceDateOverride)) {
    return settings.referenceDateOverride;
  }
  return todayISO();
}

export function computeDeliveryInfo(
  po: PurchaseOrder,
  asOfDate: string,
  requisitionLookup?: Map<string, Requisition>
): ComputedDeliveryInfo {
  const linkedReq = po.requisitionNumber
    ? requisitionLookup?.get(po.requisitionNumber)
    : undefined;
  const reqDate = po.requisitionDate ?? linkedReq?.requisitionDate ?? null;
  const approvalDate = po.poApprovalDate ?? linkedReq?.approvalDate ?? null;

  let cycleTimeDays: number | null = null;
  if (reqDate && approvalDate && isValidISODate(reqDate) && isValidISODate(approvalDate)) {
    const diff = diffDaysISO(approvalDate, reqDate);
    if (diff >= 0) {
      cycleTimeDays = diff;
    }
  }

  if (po.poStatus === 'Cancelled') {
    return {
      deliveryStatus: 'Cancelled',
      delayDays: null,
      overdueDays: 0,
      isDelayedOrOverdue: false,
      isDelivered: false,
      isEligibleForOtd: false,
      isOnTimeDelivered: null,
      leadTimeDays: null,
      cycleTimeDays,
    };
  }

  const hasActualDelivery = isValidISODate(po.actualDeliveryDate);
  const hasExpectedDelivery = isValidISODate(po.expectedDeliveryDate);

  if (po.poStatus === 'Delivered' && hasActualDelivery) {
    const delayDays = hasExpectedDelivery
      ? diffDaysISO(po.actualDeliveryDate!, po.expectedDeliveryDate)
      : null;

    const isEligibleForOtd = delayDays !== null;
    const isOnTimeDelivered = delayDays !== null ? delayDays <= 0 : null;
    const leadTimeDays = isValidISODate(po.orderDate)
      ? Math.max(0, diffDaysISO(po.actualDeliveryDate!, po.orderDate))
      : null;

    let deliveryStatus: ComputedDeliveryInfo['deliveryStatus'] = 'Delivered On Time';
    if (delayDays !== null) {
      if (delayDays > 0) deliveryStatus = 'Delivered Late';
      else if (delayDays < 0) deliveryStatus = 'Delivered Early';
    }

    return {
      deliveryStatus,
      delayDays,
      overdueDays: 0,
      isDelayedOrOverdue: delayDays !== null && delayDays > 0,
      isDelivered: true,
      isEligibleForOtd,
      isOnTimeDelivered,
      leadTimeDays,
      cycleTimeDays,
    };
  }

  // Open / undelivered / partially delivered orders:
  // Only mark overdue if Expected Delivery Date has strictly passed asOfDate.
  if (hasExpectedDelivery) {
    const daysPastExpected = diffDaysISO(asOfDate, po.expectedDeliveryDate);
    if (daysPastExpected > 0) {
      return {
        deliveryStatus: 'Overdue',
        delayDays: daysPastExpected,
        overdueDays: daysPastExpected,
        isDelayedOrOverdue: true,
        isDelivered: false,
        isEligibleForOtd: false,
        isOnTimeDelivered: null,
        leadTimeDays: null,
        cycleTimeDays,
      };
    }
  }

  return {
    deliveryStatus: 'On Track',
    delayDays: null,
    overdueDays: 0,
    isDelayedOrOverdue: false,
    isDelivered: false,
    isEligibleForOtd: false,
    isOnTimeDelivered: null,
    leadTimeDays: null,
    cycleTimeDays,
  };
}

export function enrichPurchaseOrders(
  purchaseOrders: PurchaseOrder[],
  goodsReceipts: GoodsReceipt[],
  requisitions: Requisition[],
  asOfDate: string
): EnrichedPurchaseOrder[] {
  const receiptQtyByPo = new Map<string, number>();
  for (const gr of goodsReceipts) {
    receiptQtyByPo.set(
      gr.poNumber,
      (receiptQtyByPo.get(gr.poNumber) ?? 0) + Math.max(0, gr.quantityReceived)
    );
  }

  const reqMap = new Map<string, Requisition>();
  for (const req of requisitions) {
    reqMap.set(req.requisitionNumber, req);
  }

  return purchaseOrders.map((po) => {
    const totalOrderValue = roundTo(po.orderQuantity * po.unitPrice, 2);
    const delivery = computeDeliveryInfo(po, asOfDate, reqMap);

    let effectiveQuantityReceived = 0;
    if (receiptQtyByPo.has(po.poNumber)) {
      effectiveQuantityReceived = receiptQtyByPo.get(po.poNumber)!;
    } else if (po.quantityReceived !== undefined && po.quantityReceived !== null) {
      effectiveQuantityReceived = po.quantityReceived;
    } else if (po.poStatus === 'Delivered') {
      effectiveQuantityReceived = po.orderQuantity;
    }

    let realizedSavings: number | null = null;
    if (
      po.poStatus !== 'Cancelled' &&
      po.baselineUnitPrice !== undefined &&
      po.baselineUnitPrice !== null &&
      po.baselineUnitPrice > 0
    ) {
      realizedSavings = roundTo((po.baselineUnitPrice - po.unitPrice) * po.orderQuantity, 2);
    }

    return {
      ...po,
      totalOrderValue,
      delivery,
      effectiveQuantityReceived,
      realizedSavings,
    };
  });
}

export function filterPurchaseOrders(
  orders: EnrichedPurchaseOrder[],
  filters: Partial<DashboardFilterState>
): EnrichedPurchaseOrder[] {
  return orders.filter((po) => {
    if (filters.startDate || filters.endDate) {
      if (!isDateWithinRange(po.orderDate, filters.startDate, filters.endDate)) {
        return false;
      }
    }
    if (filters.category && filters.category !== 'All' && po.category !== filters.category) {
      return false;
    }
    if (
      filters.supplierId &&
      filters.supplierId !== 'All' &&
      po.supplierId !== filters.supplierId
    ) {
      return false;
    }
    if (filters.poStatus && filters.poStatus !== 'All' && po.poStatus !== filters.poStatus) {
      return false;
    }
    return true;
  });
}

export function isEligibleForFulfilment(
  po: EnrichedPurchaseOrder,
  asOfDate: string
): boolean {
  if (po.poStatus === 'Cancelled' || po.poStatus === 'Pending' || po.poStatus === 'Approved') {
    return false;
  }
  if (po.poStatus === 'Delivered' || po.poStatus === 'Partially Delivered') {
    return true;
  }
  // Ordered POs count if already received against or expected date has passed
  return (
    po.effectiveQuantityReceived > 0 ||
    (isValidISODate(po.expectedDeliveryDate) && po.expectedDeliveryDate <= asOfDate)
  );
}

export function isOrderDueInPeriod(
  po: EnrichedPurchaseOrder,
  asOfDate: string
): boolean {
  if (po.poStatus === 'Cancelled') return false;
  if (po.delivery.isDelivered) return true;
  return isValidISODate(po.expectedDeliveryDate) && po.expectedDeliveryDate <= asOfDate;
}

export function calculateDashboardKpis(
  orders: EnrichedPurchaseOrder[]
): DashboardKpis {
  const validOrders = orders.filter((po) => po.poStatus !== 'Cancelled');
  const cancelledOrdersCount = orders.length - validOrders.length;

  const totalProcurementSpend = roundTo(
    validOrders.reduce((acc, po) => acc + po.totalOrderValue, 0),
    2
  );

  const pendingPurchaseOrders = orders.filter((po) => po.poStatus === 'Pending').length;
  const inFlightOrdersCount = orders.filter(
    (po) =>
      po.poStatus === 'Approved' ||
      po.poStatus === 'Ordered' ||
      po.poStatus === 'Partially Delivered'
  ).length;

  const deliveredOrders = validOrders.filter((po) => po.delivery.isDelivered);
  const delayedPurchaseOrders = validOrders.filter((po) => po.delivery.isDelayedOrOverdue).length;

  const otdEligible = validOrders.filter((po) => po.delivery.isEligibleForOtd);
  const otdOnTime = otdEligible.filter((po) => po.delivery.isOnTimeDelivered === true).length;
  const onTimeDeliveryRate =
    otdEligible.length > 0 ? roundTo((otdOnTime / otdEligible.length) * 100, 1) : null;

  const cycleEligible = validOrders.filter((po) => po.delivery.cycleTimeDays !== null);
  const averageProcurementCycleTime =
    cycleEligible.length > 0
      ? roundTo(
          cycleEligible.reduce((acc, po) => acc + po.delivery.cycleTimeDays!, 0) /
            cycleEligible.length,
          1
        )
      : null;

  const savingsEligible = validOrders.filter((po) => po.realizedSavings !== null);
  const costSavings =
    savingsEligible.length > 0
      ? roundTo(
          savingsEligible.reduce((acc, po) => acc + po.realizedSavings!, 0),
          2
        )
      : null;

  const averagePurchaseOrderValue =
    validOrders.length > 0 ? roundTo(totalProcurementSpend / validOrders.length, 2) : null;

  return {
    totalProcurementSpend,
    totalPurchaseOrders: orders.length,
    validPurchaseOrdersCount: validOrders.length,
    cancelledOrdersCount,
    pendingPurchaseOrders,
    inFlightOrdersCount,
    deliveredPurchaseOrders: deliveredOrders.length,
    delayedPurchaseOrders,
    onTimeDeliveryRate,
    otdEligibleCount: otdEligible.length,
    averageProcurementCycleTime,
    cycleTimeEligibleCount: cycleEligible.length,
    costSavings,
    costSavingsBaselineCount: savingsEligible.length,
    averagePurchaseOrderValue,
  };
}

export function calculatePerformanceKpiBreakdown(
  orders: EnrichedPurchaseOrder[],
  settings: AppSettings,
  asOfDate: string
): KpiDefinitionMetric[] {
  const sym = settings.currencySymbol;
  const validOrders = orders.filter((po) => po.poStatus !== 'Cancelled');

  // 1. On-Time Delivery Rate
  const otdEligible = validOrders.filter((po) => po.delivery.isEligibleForOtd);
  const otdOnTime = otdEligible.filter((po) => po.delivery.isOnTimeDelivered === true).length;
  const otdRate = otdEligible.length > 0 ? roundTo((otdOnTime / otdEligible.length) * 100, 1) : null;

  // 2. Average Procurement Cycle Time
  const cycleEligible = validOrders.filter((po) => po.delivery.cycleTimeDays !== null);
  const avgCycle =
    cycleEligible.length > 0
      ? roundTo(
          cycleEligible.reduce((sum, po) => sum + po.delivery.cycleTimeDays!, 0) /
            cycleEligible.length,
          1
        )
      : null;

  // 3. Average Supplier Lead Time
  const leadEligible = validOrders.filter(
    (po) => po.delivery.isDelivered && po.delivery.leadTimeDays !== null
  );
  const avgLeadTime =
    leadEligible.length > 0
      ? roundTo(
          leadEligible.reduce((sum, po) => sum + po.delivery.leadTimeDays!, 0) /
            leadEligible.length,
          1
        )
      : null;

  // 4. Purchase Order Fulfilment Rate
  const fulfilmentEligible = validOrders.filter((po) => isEligibleForFulfilment(po, asOfDate));
  const totalOrderedQty = fulfilmentEligible.reduce((sum, po) => sum + po.orderQuantity, 0);
  const totalReceivedQty = fulfilmentEligible.reduce(
    (sum, po) => sum + po.effectiveQuantityReceived,
    0
  );
  const fulfilmentRate =
    totalOrderedQty > 0 ? roundTo((totalReceivedQty / totalOrderedQty) * 100, 1) : null;

  // 5. Delayed Order Rate
  const dueOrders = validOrders.filter((po) => isOrderDueInPeriod(po, asOfDate));
  const lateOrOverdue = dueOrders.filter((po) => po.delivery.isDelayedOrOverdue).length;
  const delayedRate =
    dueOrders.length > 0 ? roundTo((lateOrOverdue / dueOrders.length) * 100, 1) : null;

  // 6. Average Purchase Order Value
  const totalSpend = validOrders.reduce((sum, po) => sum + po.totalOrderValue, 0);
  const aov = safeDivide(totalSpend, validOrders.length);
  const roundedAov = aov !== null ? roundTo(aov, 2) : null;

  // 7. Cost Savings (strictly baseline-backed)
  const baselineOrders = validOrders.filter((po) => po.realizedSavings !== null);
  const totalSavings =
    baselineOrders.length > 0
      ? roundTo(
          baselineOrders.reduce((sum, po) => sum + po.realizedSavings!, 0),
          2
        )
      : null;

  return [
    {
      id: 'otd-rate',
      name: 'On-Time Delivery Rate (OTD)',
      definition:
        'Share of eligible completed deliveries that arrived on or before the promised expected delivery date.',
      calculationMethod:
        '(Eligible delivered orders with Actual Delivery <= Expected Delivery / Eligible delivered orders) × 100. Excludes Cancelled, Pending, and undelivered POs or records missing delivery dates.',
      actualValue: otdRate,
      formattedValue: formatPercent(otdRate),
      unit: 'percent',
      eligibleCount: otdEligible.length,
      excludedOrMissingCount: orders.length - otdEligible.length,
      targetText: `Target ≥ ${settings.otdTargetPct}%`,
      status:
        otdRate === null
          ? 'neutral'
          : otdRate >= settings.otdTargetPct
            ? 'healthy'
            : otdRate >= settings.otdTargetPct - 10
              ? 'warning'
              : 'critical',
      interpretation:
        otdRate === null
          ? 'Insufficient delivered purchase orders with both promised and actual dates in the current filter.'
          : otdRate >= settings.otdTargetPct
            ? `Delivery reliability meets the ${settings.otdTargetPct}% target (${otdOnTime} of ${otdEligible.length} delivered POs on time).`
            : `Delivery reliability is ${(settings.otdTargetPct - otdRate).toFixed(1)} percentage points below the ${settings.otdTargetPct}% target, indicating schedule risk across key vendors.`,
    },
    {
      id: 'cycle-time',
      name: 'Average Procurement Cycle Time',
      definition:
        'Mean internal processing duration from Purchase Requisition submission to Purchase Order approval.',
      calculationMethod:
        'SUM(PO Approval Date − Requisition Date) / Count of non-cancelled POs where both dates exist and Approval ≥ Requisition.',
      actualValue: avgCycle,
      formattedValue: formatDays(avgCycle),
      unit: 'days',
      eligibleCount: cycleEligible.length,
      excludedOrMissingCount: validOrders.length - cycleEligible.length,
      targetText: 'Benchmark ≤ 5.0 days',
      status:
        avgCycle === null
          ? 'neutral'
          : avgCycle <= 5
            ? 'healthy'
            : avgCycle <= 8
              ? 'warning'
              : 'critical',
      interpretation:
        avgCycle === null
          ? 'No POs in the selected range have both Requisition Date and PO Approval Date populated.'
          : avgCycle <= 5
            ? `Internal requisition-to-PO approval velocity is efficient at ${avgCycle.toFixed(1)} days across ${cycleEligible.length} tracked orders.`
            : `Internal approval workflow averages ${avgCycle.toFixed(1)} days; streamlining budget sign-offs or pre-approved catalogs could compress lead time.`,
    },
    {
      id: 'supplier-lead-time',
      name: 'Average Supplier Lead Time',
      definition:
        'Mean external fulfilment duration from PO issuance date to physical delivery arrival.',
      calculationMethod:
        'SUM(Actual Delivery Date − Order Date) / Count of delivered non-cancelled POs with valid Order and Actual Delivery dates.',
      actualValue: avgLeadTime,
      formattedValue: formatDays(avgLeadTime),
      unit: 'days',
      eligibleCount: leadEligible.length,
      excludedOrMissingCount: validOrders.length - leadEligible.length,
      targetText: `Benchmark ≤ ${settings.benchmarkLeadTimeDays} days`,
      status:
        avgLeadTime === null
          ? 'neutral'
          : avgLeadTime <= settings.benchmarkLeadTimeDays
            ? 'healthy'
            : avgLeadTime <= settings.benchmarkLeadTimeDays * 1.25
              ? 'warning'
              : 'critical',
      interpretation:
        avgLeadTime === null
          ? 'No completed deliveries with valid Order Date and Actual Delivery Date in this filter.'
          : avgLeadTime <= settings.benchmarkLeadTimeDays
            ? `Average external supplier transit & production lead time (${avgLeadTime.toFixed(1)} days) beats the ${settings.benchmarkLeadTimeDays}-day benchmark.`
            : `Average lead time (${avgLeadTime.toFixed(1)} days) exceeds the ${settings.benchmarkLeadTimeDays}-day benchmark, increasing safety-stock requirements.`,
    },
    {
      id: 'fulfilment-rate',
      name: 'Purchase Order Fulfilment Rate',
      definition:
        'Ratio of physical units received against units ordered across active/completed supplier commitments.',
      calculationMethod:
        '(SUM(Quantity Received) / SUM(Order Quantity)) × 100 across Delivered, Partially Delivered, and due/received Ordered POs. Excludes Cancelled, Pending, Approved, and not-yet-due Ordered POs.',
      actualValue: fulfilmentRate,
      formattedValue: formatPercent(fulfilmentRate),
      unit: 'percent',
      eligibleCount: fulfilmentEligible.length,
      excludedOrMissingCount: validOrders.length - fulfilmentEligible.length,
      targetText: `Target ≥ ${settings.fulfilmentTargetPct}%`,
      status:
        fulfilmentRate === null
          ? 'neutral'
          : fulfilmentRate >= settings.fulfilmentTargetPct
            ? 'healthy'
            : fulfilmentRate >= settings.fulfilmentTargetPct - 8
              ? 'warning'
              : 'critical',
      interpretation:
        fulfilmentRate === null
          ? 'No shipped, partial, or due POs exist in the filtered selection.'
          : fulfilmentRate >= settings.fulfilmentTargetPct
            ? `Suppliers fulfilled ${fulfilmentRate.toFixed(1)}% (${totalReceivedQty.toLocaleString()} of ${totalOrderedQty.toLocaleString()} ordered units), supporting uninterrupted production.`
            : `Fulfilment gap of ${(100 - fulfilmentRate).toFixed(1)}% (${(totalOrderedQty - totalReceivedQty).toLocaleString()} open/short-shipped units) signals backorder exposure.`,
    },
    {
      id: 'delayed-rate',
      name: 'Delayed Order Rate',
      definition:
        'Percentage of due purchase orders that were either delivered after the promised date or remain overdue past today.',
      calculationMethod:
        '(Orders Delivered Late + Open Overdue Orders / Total Orders Due in Period) × 100. Orders with Expected Delivery Date in the future are excluded from both numerator and denominator.',
      actualValue: delayedRate,
      formattedValue: formatPercent(delayedRate),
      unit: 'percent',
      eligibleCount: dueOrders.length,
      excludedOrMissingCount: validOrders.length - dueOrders.length,
      targetText: `Alert > ${settings.delayedRateAlertPct}%`,
      status:
        delayedRate === null
          ? 'neutral'
          : delayedRate <= settings.delayedRateAlertPct
            ? 'healthy'
            : delayedRate <= settings.delayedRateAlertPct + 10
              ? 'warning'
              : 'critical',
      interpretation:
        delayedRate === null
          ? 'No orders have reached their expected delivery date or completed delivery in this filter.'
          : delayedRate <= settings.delayedRateAlertPct
            ? `${lateOrOverdue} of ${dueOrders.length} due POs were delayed or overdue (${delayedRate.toFixed(1)}%), staying within acceptable tolerance.`
            : `${lateOrOverdue} of ${dueOrders.length} due POs (${delayedRate.toFixed(1)}%) missed schedule, exceeding the ${settings.delayedRateAlertPct}% risk threshold.`,
    },
    {
      id: 'aov',
      name: 'Average Purchase Order Value (AOV)',
      definition: 'Mean financial commitment per valid (non-cancelled) purchase order.',
      calculationMethod:
        'Total Valid Procurement Spend / Count of Valid (Non-Cancelled) Purchase Orders.',
      actualValue: roundedAov,
      formattedValue: formatCurrency(roundedAov, sym),
      unit: 'currency',
      eligibleCount: validOrders.length,
      excludedOrMissingCount: orders.length - validOrders.length,
      targetText: 'Operational monitor',
      status: roundedAov === null ? 'neutral' : 'healthy',
      interpretation:
        roundedAov === null
          ? 'No valid non-cancelled purchase orders match the active filter.'
          : `Each valid PO averages ${formatCurrency(roundedAov, sym)} across ${validOrders.length} active/completed orders. Low AOV categories may benefit from order consolidation.`,
    },
    {
      id: 'cost-savings',
      name: 'Realized Cost Savings (Baseline-Verified)',
      definition:
        'Net negotiated cost reduction achieved relative to prior contract or baseline unit quotes.',
      calculationMethod:
        'SUM((Baseline Unit Price − Actual Unit Price) × Order Quantity) strictly for valid POs with an explicit Baseline Unit Price > 0.',
      actualValue: totalSavings,
      formattedValue: formatCurrency(totalSavings, sym),
      unit: 'currency',
      eligibleCount: baselineOrders.length,
      excludedOrMissingCount: validOrders.length - baselineOrders.length,
      targetText: 'Positive net variance',
      status:
        totalSavings === null
          ? 'neutral'
          : totalSavings > 0
            ? 'healthy'
            : totalSavings === 0
              ? 'warning'
              : 'critical',
      interpretation:
        totalSavings === null
          ? 'No POs in this filter have a recorded baseline unit price; savings are not claimed without baseline evidence.'
          : totalSavings >= 0
            ? `Verified net savings of ${formatCurrency(totalSavings, sym)} captured across ${baselineOrders.length} baseline-benchmarked POs (${validOrders.length - baselineOrders.length} spot POs lacked baselines and were excluded).`
            : `Net unfavorable price variance of ${formatCurrency(totalSavings, sym)} relative to baselines across ${baselineOrders.length} benchmarked POs; review contract escalations.`,
    },
  ];
}
