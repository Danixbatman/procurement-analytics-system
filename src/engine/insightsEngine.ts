import {
  AppSettings,
  EnrichedPurchaseOrder,
  ProcurementInsight,
  SupplierPerformanceMetrics,
} from '../types/procurement';
import { formatCurrency, formatPercent } from './formatters';
import {
  aggregateDelayedOrdersBySupplier,
  aggregateMonthlySpend,
  aggregateSpendByCategory,
  aggregateSpendBySupplier,
  identifyCostSavingOpportunities,
} from './spendAnalytics';

export function generateRuleBasedInsights(
  orders: EnrichedPurchaseOrder[],
  scorecards: SupplierPerformanceMetrics[],
  settings: AppSettings
): ProcurementInsight[] {
  const insights: ProcurementInsight[] = [];
  const sym = settings.currencySymbol;
  const validOrders = orders.filter((po) => po.poStatus !== 'Cancelled');

  if (validOrders.length === 0) {
    return [
      {
        id: 'empty-dataset',
        severity: 'info',
        category: 'Cycle & Operations',
        title: 'No Active Purchase Orders in Scope',
        summary: 'Adjust active filters or import purchase orders to generate operational insights.',
        metricValue: '0 POs',
        recommendation: 'Reset date/category filters or load sample records from Import Data.',
        ruleExplanation: 'Triggered when valid (non-cancelled) PO count == 0.',
      },
    ];
  }

  const supplierSpend = aggregateSpendBySupplier(orders);
  const categorySpend = aggregateSpendByCategory(orders);
  const monthlySpend = aggregateMonthlySpend(orders);
  const delayedBySupplier = aggregateDelayedOrdersBySupplier(orders);
  const savingsOpportunities = identifyCostSavingOpportunities(orders);

  // 1. Highest procurement spend supplier
  if (supplierSpend.length > 0) {
    const topSup = supplierSpend[0];
    const top3Share = supplierSpend
      .slice(0, 3)
      .reduce((sum, s) => sum + s.sharePct, 0)
      .toFixed(1);
    insights.push({
      id: 'highest-spend-supplier',
      severity: topSup.sharePct >= 20 ? 'warning' : 'info',
      category: 'Spend Concentration',
      title: `Highest Spend Supplier: ${topSup.supplierName}`,
      summary: `${topSup.supplierName} accounts for ${formatCurrency(topSup.spend, sym)} (${topSup.sharePct.toFixed(1)}% of total spend across ${topSup.orderCount} POs). The top 3 suppliers represent ${top3Share}% of procurement expenditure.`,
      metricValue: `${formatCurrency(topSup.spend, sym)} (${topSup.sharePct.toFixed(1)}%)`,
      recommendation:
        topSup.sharePct >= 20
          ? 'Evaluate dual-sourcing or volume rebate tiers to mitigate single-supplier concentration risk.'
          : 'Leverage consolidated annual volume during upcoming contract renewal negotiations.',
      ruleExplanation:
        'Rule: Rank non-cancelled POs summed by Supplier ID; flag single-vendor concentration ≥ 20% as warning.',
    });
  }

  // 2. Lowest On-Time Delivery rate supplier
  const otdEvaluated = scorecards
    .filter((s) => s.onTimeDeliveryRate !== null && s.otdEligibleCount >= 2)
    .sort((a, b) => a.onTimeDeliveryRate! - b.onTimeDeliveryRate!);

  if (otdEvaluated.length > 0) {
    const worstOtd = otdEvaluated[0];
    insights.push({
      id: 'lowest-otd-supplier',
      severity: worstOtd.onTimeDeliveryRate! < 70 ? 'critical' : 'warning',
      category: 'Delivery Risk',
      title: `Lowest On-Time Delivery: ${worstOtd.supplier.supplierName}`,
      summary: `${worstOtd.supplier.supplierName} achieved only ${formatPercent(worstOtd.onTimeDeliveryRate)} OTD across ${worstOtd.otdEligibleCount} completed deliveries, trailing the ${settings.otdTargetPct}% target.`,
      metricValue: formatPercent(worstOtd.onTimeDeliveryRate),
      recommendation:
        'Schedule a corrective action review, tighten buffer lead times in MRP, and shift urgent orders to higher-scoring backup suppliers.',
      ruleExplanation:
        'Rule: Minimum OTD among suppliers with ≥ 2 eligible delivered orders.',
    });
  }

  // 3. Highest budget-consuming category
  if (categorySpend.length > 0) {
    const topCat = categorySpend[0];
    insights.push({
      id: 'top-budget-category',
      severity: 'info',
      category: 'Category Budget',
      title: `Largest Budget Category: ${topCat.category}`,
      summary: `${topCat.category} consumes ${formatCurrency(topCat.spend, sym)} (${topCat.sharePct.toFixed(1)}% of total spend across ${topCat.orderCount} orders, average PO ${formatCurrency(topCat.avgOrderValue, sym)}).`,
      metricValue: `${topCat.sharePct.toFixed(1)}% of spend`,
      recommendation:
        'Prioritize should-cost modeling, blanket purchase agreements, and quarterly price indexing within this category.',
      ruleExplanation: 'Rule: Sum valid PO value grouped by procurement category and rank descending.',
    });
  }

  // 4. Overdue open purchase orders
  const overdueOpen = validOrders.filter(
    (po) => !po.delivery.isDelivered && po.delivery.overdueDays > 0
  );
  const overdueSpend = overdueOpen.reduce((sum, po) => sum + po.totalOrderValue, 0);
  const maxOverdue = overdueOpen.reduce(
    (max, po) => Math.max(max, po.delivery.overdueDays),
    0
  );
  insights.push({
    id: 'overdue-pos',
    severity: overdueOpen.length >= 8 ? 'critical' : overdueOpen.length > 0 ? 'warning' : 'positive',
    category: 'Delivery Risk',
    title:
      overdueOpen.length > 0
        ? `${overdueOpen.length} Open Purchase Orders Are Overdue`
        : 'Zero Open Purchase Orders Overdue',
    summary:
      overdueOpen.length > 0
        ? `${overdueOpen.length} open POs totaling ${formatCurrency(overdueSpend, sym)} have passed their expected delivery date (maximum ${maxOverdue} days overdue).`
        : 'All open active purchase orders are currently within their promised delivery schedules.',
    metricValue: `${overdueOpen.length} overdue`,
    recommendation:
      overdueOpen.length > 0
        ? 'Expedite open overdue POs immediately and verify critical component inventory buffers.'
        : 'Maintain routine weekly expediting cadence.',
    ruleExplanation:
      'Rule: Count non-cancelled undelivered POs where Reference Date > Expected Delivery Date.',
  });

  // 5. Suppliers with repeated delivery delays
  const repeatDelayers = delayedBySupplier.filter((d) => d.delayedCount >= 2);
  if (repeatDelayers.length > 0) {
    const names = repeatDelayers
      .slice(0, 3)
      .map((d) => `${d.supplierName} (${d.delayedCount} late/overdue, avg +${d.avgDelayDays}d)`)
      .join('; ');
    insights.push({
      id: 'repeat-delay-suppliers',
      severity: 'critical',
      category: 'Delivery Risk',
      title: `${repeatDelayers.length} Suppliers Have Repeated Delivery Delays`,
      summary: `Recurring schedule misses detected: ${names}.`,
      metricValue: `${repeatDelayers.length} suppliers`,
      recommendation:
        'Apply SLA penalty clauses or reallocate volume for critical SKUs away from repeat-delay vendors.',
      ruleExplanation:
        'Rule: Identify suppliers with ≥ 2 delayed or overdue purchase orders.',
    });
  }

  // 6. Peak expenditure month(s)
  if (monthlySpend.length > 0) {
    const sortedMonths = [...monthlySpend].sort((a, b) => b.spend - a.spend);
    const peak = sortedMonths[0];
    const avgMonthly =
      monthlySpend.reduce((sum, m) => sum + m.spend, 0) / monthlySpend.length;
    const spikePct = avgMonthly > 0 ? ((peak.spend - avgMonthly) / avgMonthly) * 100 : 0;
    insights.push({
      id: 'peak-spend-month',
      severity: spikePct > 35 ? 'warning' : 'info',
      category: 'Spend Concentration',
      title: `Peak Expenditure Month: ${peak.monthLabel}`,
      summary: `${peak.monthLabel} recorded the highest spend at ${formatCurrency(peak.spend, sym)} across ${peak.orderCount} POs (${spikePct.toFixed(1)}% above the ${formatCurrency(avgMonthly, sym)} monthly average).`,
      metricValue: formatCurrency(peak.spend, sym),
      recommendation:
        'Audit seasonal demand spikes and capital machinery purchases to smooth cash-flow commitments and avoid rush freight premiums.',
      ruleExplanation:
        'Rule: Compare maximum monthly valid spend against mean monthly spend across active months.',
    });
  }

  // 7. Suppliers needing performance improvement review
  const reviewCandidates = scorecards
    .filter((s) => s.isUnderperforming && s.totalPurchaseOrders > 0)
    .sort(
      (a, b) =>
        (a.weightedPerformanceScore ?? 999) - (b.weightedPerformanceScore ?? 999)
    );

  if (reviewCandidates.length > 0) {
    const listed = reviewCandidates
      .slice(0, 4)
      .map(
        (s) =>
          `${s.supplier.supplierName} (${
            s.weightedPerformanceScore !== null
              ? `${s.weightedPerformanceScore.toFixed(1)} — ${s.classification}`
              : 'Low OTD/Quality'
          })`
      )
      .join(', ');
    insights.push({
      id: 'suppliers-to-review',
      severity: 'warning',
      category: 'Cycle & Operations',
      title: `${reviewCandidates.length} Suppliers Flagged for Performance Review`,
      summary: `Vendors classified as Poor/Average or below target thresholds (${settings.otdTargetPct}% OTD / ${settings.qualityTargetPct}% Quality): ${listed}.`,
      metricValue: `${reviewCandidates.length} flagged`,
      recommendation:
        'Place chronic Poor-tier vendors on formal Supplier Corrective Action Requests (SCAR) or Probation status.',
      ruleExplanation:
        'Rule: Flag suppliers with Weighted Score < 75 (Poor/Average), OTD < 75%, or Quality < 90%.',
    });
  }

  // 8. Comparable-item cost-saving opportunity (only when backed by actual price variance)
  if (savingsOpportunities.length > 0) {
    const totalOpportunity = savingsOpportunities.reduce(
      (sum, o) => sum + o.estimatedSavingsPotential,
      0
    );
    const topOpp = savingsOpportunities[0];
    insights.push({
      id: 'comparable-price-savings',
      severity: 'positive',
      category: 'Cost Savings',
      title: `Potential Cost Savings Across ${savingsOpportunities.length} Comparable Items`,
      summary: `Consolidating multi-vendor purchases toward lowest-cost qualified suppliers reveals up to ${formatCurrency(totalOpportunity, sym)} in potential savings. Top opportunity: "${topOpp.itemDescription}" (${formatCurrency(topOpp.lowestAvgUnitPrice, sym)} at ${topOpp.lowestSupplierName} vs ${formatCurrency(topOpp.highestAvgUnitPrice, sym)} at ${topOpp.highestSupplierName}).`,
      metricValue: formatCurrency(totalOpportunity, sym),
      recommendation:
        'Verify quality equivalence and capacity at the lower-cost supplier before shifting PO allocation.',
      ruleExplanation:
        'Rule: Group valid POs by normalized Item Code; compute (Higher Avg Price − Lowest Avg Price) × Higher-Priced Qty where ≥ 2 suppliers supply the same item.',
    });
  }

  return insights;
}
