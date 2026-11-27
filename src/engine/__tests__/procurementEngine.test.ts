import { describe, expect, it } from 'vitest';
import { generateSyntheticDemoDataset } from '../../data/demoData';
import { parseAndValidateCsv } from '../csvService';
import { diffDaysISO, isValidISODate, monthKeyFromISO } from '../dateUtils';
import { generateRuleBasedInsights } from '../insightsEngine';
import {
  calculateDashboardKpis,
  calculatePerformanceKpiBreakdown,
  computeDeliveryInfo,
  enrichPurchaseOrders,
} from '../kpiEngine';
import {
  aggregateSpendByCategory,
  identifyCostSavingOpportunities,
} from '../spendAnalytics';
import {
  calculateSupplierScorecards,
  classifySupplierScore,
  normalizeLeadTimeScore,
} from '../supplierScorecard';
import { validatePurchaseOrder } from '../validation';
import { PurchaseOrder } from '../../types/procurement';

describe('Date & Delivery Calculation Rules', () => {
  it('computes exact UTC day differences without timezone drift', () => {
    expect(diffDaysISO('2026-11-25', '2026-11-20')).toBe(5);
    expect(diffDaysISO('2026-11-18', '2026-11-20')).toBe(-2);
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2024-02-29')).toBe(true);
  });

  it('never marks pending/open orders as delayed when expected date has not passed', () => {
    const futurePo: PurchaseOrder = {
      poNumber: 'PO-TEST-1',
      requisitionNumber: 'REQ-1',
      supplierId: 'SUP-001',
      supplierName: 'Precision Alloys Ltd',
      category: 'Raw Materials',
      itemDescription: 'Steel Sheet',
      orderQuantity: 10,
      unitPrice: 100,
      totalOrderValue: 1000,
      orderDate: '2026-11-15',
      expectedDeliveryDate: '2026-12-10',
      actualDeliveryDate: null,
      poStatus: 'Ordered',
      paymentStatus: 'Unpaid',
    };

    const info = computeDeliveryInfo(futurePo, '2026-11-25');
    expect(info.isDelayedOrOverdue).toBe(false);
    expect(info.overdueDays).toBe(0);
    expect(info.deliveryStatus).toBe('On Track');
    expect(info.isDelivered).toBe(false);
    expect(info.isEligibleForOtd).toBe(false);
  });

  it('calculates overdue days from current date for undelivered past-due orders', () => {
    const overduePo: PurchaseOrder = {
      poNumber: 'PO-TEST-2',
      requisitionNumber: 'REQ-2',
      supplierId: 'SUP-004',
      supplierName: 'Horizon Metals Corp',
      category: 'Raw Materials',
      itemDescription: 'Aluminum Plate',
      orderQuantity: 5,
      unitPrice: 200,
      totalOrderValue: 1000,
      orderDate: '2026-11-01',
      expectedDeliveryDate: '2026-11-18',
      actualDeliveryDate: null,
      poStatus: 'Partially Delivered',
      paymentStatus: 'Partially Paid',
    };

    const info = computeDeliveryInfo(overduePo, '2026-11-25');
    expect(info.isDelayedOrOverdue).toBe(true);
    expect(info.overdueDays).toBe(7);
    expect(info.delayDays).toBe(7);
    expect(info.deliveryStatus).toBe('Overdue');
    expect(info.isDelivered).toBe(false);
  });

  it('handles delivered early, on-time, and late orders accurately', () => {
    const base: PurchaseOrder = {
      poNumber: 'PO-TEST-3',
      requisitionNumber: 'REQ-3',
      supplierId: 'SUP-001',
      supplierName: 'Precision Alloys Ltd',
      category: 'Raw Materials',
      itemDescription: 'Copper Wire',
      orderQuantity: 10,
      unitPrice: 100,
      totalOrderValue: 1000,
      orderDate: '2026-11-01',
      expectedDeliveryDate: '2026-11-12',
      actualDeliveryDate: '2026-11-10',
      poStatus: 'Delivered',
      paymentStatus: 'Paid',
    };

    const early = computeDeliveryInfo(base, '2026-11-25');
    expect(early.delayDays).toBe(-2);
    expect(early.isOnTimeDelivered).toBe(true);
    expect(early.deliveryStatus).toBe('Delivered Early');
    expect(early.leadTimeDays).toBe(9);

    const late = computeDeliveryInfo(
      { ...base, actualDeliveryDate: '2026-11-16' },
      '2026-11-25'
    );
    expect(late.delayDays).toBe(4);
    expect(late.isOnTimeDelivered).toBe(false);
    expect(late.isDelayedOrOverdue).toBe(true);
    expect(late.deliveryStatus).toBe('Delivered Late');
  });
});

describe('Synthetic Dataset & KPI Calculations', () => {
  const asOf = '2026-11-25';
  const dataset = generateSyntheticDemoDataset(asOf);
  const enriched = enrichPurchaseOrders(
    dataset.purchaseOrders,
    dataset.goodsReceipts,
    dataset.requisitions,
    asOf
  );

  it('satisfies portfolio dataset scale and diversity requirements', () => {
    expect(dataset.purchaseOrders.length).toBeGreaterThanOrEqual(150);
    expect(dataset.suppliers.length).toBeGreaterThanOrEqual(20);
    const categories = new Set(dataset.purchaseOrders.map((p) => p.category));
    expect(categories.size).toBe(6);
    const months = new Set(dataset.purchaseOrders.map((p) => monthKeyFromISO(p.orderDate)));
    expect(months.size).toBeGreaterThanOrEqual(12);
  });

  it('calculates KPIs without division-by-zero on empty datasets and excludes missing baselines', () => {
    const emptyKpis = calculateDashboardKpis([]);
    expect(emptyKpis.totalProcurementSpend).toBe(0);
    expect(emptyKpis.onTimeDeliveryRate).toBeNull();
    expect(emptyKpis.averageProcurementCycleTime).toBeNull();
    expect(emptyKpis.costSavings).toBeNull();
    expect(emptyKpis.averagePurchaseOrderValue).toBeNull();

    const kpis = calculateDashboardKpis(enriched);
    expect(kpis.totalProcurementSpend).toBeGreaterThan(0);
    expect(kpis.onTimeDeliveryRate).not.toBeNull();
    expect(kpis.onTimeDeliveryRate!).toBeGreaterThan(50);
    expect(kpis.onTimeDeliveryRate!).toBeLessThan(100);
    expect(kpis.costSavingsBaselineCount).toBeLessThan(kpis.validPurchaseOrdersCount);

    const breakdown = calculatePerformanceKpiBreakdown(enriched, dataset.settings, asOf);
    expect(breakdown).toHaveLength(7);
  });

  it('computes weighted supplier scorecards and identifies savings opportunities', () => {
    const cards = calculateSupplierScorecards(
      dataset.suppliers,
      enriched,
      dataset.goodsReceipts,
      dataset.settings,
      asOf
    );

    const precision = cards.find((c) => c.supplier.supplierId === 'SUP-001')!;
    const horizon = cards.find((c) => c.supplier.supplierId === 'SUP-004')!;
    expect(precision.weightedPerformanceScore).not.toBeNull();
    expect(horizon.weightedPerformanceScore).not.toBeNull();
    expect(precision.weightedPerformanceScore!).toBeGreaterThan(
      horizon.weightedPerformanceScore!
    );

    const inactiveManual = cards.find((c) => c.supplier.supplierId === 'SUP-024')!;
    expect(inactiveManual.qualitySource).toBe('Manual QA Entry');
    expect(precision.qualitySource).toBe('Goods Receipts (Calculated)');

    const opportunities = identifyCostSavingOpportunities(enriched);
    expect(opportunities.length).toBeGreaterThan(0);

    const catSpend = aggregateSpendByCategory(enriched);
    expect(catSpend).toHaveLength(6);

    const insights = generateRuleBasedInsights(enriched, cards, dataset.settings);
    expect(insights.length).toBeGreaterThanOrEqual(7);
  });

  it('normalizes lead time scores and classifies tiers correctly', () => {
    expect(normalizeLeadTimeScore(14, 14)).toBe(80);
    expect(normalizeLeadTimeScore(5, 14)!).toBeGreaterThan(90);
    expect(normalizeLeadTimeScore(35, 14)).toBe(0);
    expect(classifySupplierScore(92)).toBe('Excellent');
    expect(classifySupplierScore(82)).toBe('Good');
    expect(classifySupplierScore(65)).toBe('Average');
    expect(classifySupplierScore(52)).toBe('Poor');
    expect(classifySupplierScore(null)).toBe('Insufficient Data');
  });
});

describe('Validation & CSV Import Guardrails', () => {
  const dataset = generateSyntheticDemoDataset('2026-11-25');

  it('rejects duplicate PO numbers, negative prices, and invalid date orders', () => {
    const existingPo = dataset.purchaseOrders[0];
    const invalid = validatePurchaseOrder(
      {
        ...existingPo,
        orderQuantity: -5,
        unitPrice: -10,
        expectedDeliveryDate: '2020-01-01',
      },
      dataset.purchaseOrders
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.poNumber).toBeTruthy();
    expect(invalid.errors.orderQuantity).toBeTruthy();
    expect(invalid.errors.unitPrice).toBeTruthy();
    expect(invalid.errors.expectedDeliveryDate).toBeTruthy();
  });

  it('validates CSV headers, detects duplicate PO numbers, and parses valid rows', () => {
    const missingHeaderCsv = 'poNumber,supplierId\nPO-99,SUP-001';
    const badHeaders = parseAndValidateCsv(
      missingHeaderCsv,
      'bad.csv',
      'purchaseOrders',
      dataset.purchaseOrders,
      dataset.suppliers
    );
    expect(badHeaders.missingHeaders.length).toBeGreaterThan(0);
    expect(badHeaders.validRows).toHaveLength(0);

    const sampleCsv = [
      'poNumber,requisitionNumber,supplierId,supplierName,category,itemDescription,orderQuantity,unitPrice,orderDate,expectedDeliveryDate,actualDeliveryDate,poStatus,paymentStatus',
      'PO-NEW-1001,REQ-1,SUP-001,Precision Alloys Ltd,Raw Materials,Steel Plate,20,150,2026-11-01,2026-11-12,2026-11-11,Delivered,Paid',
      'PO-NEW-1001,REQ-2,SUP-001,Precision Alloys Ltd,Raw Materials,Steel Plate,10,150,2026-11-02,2026-11-12,2026-11-11,Delivered,Paid',
    ].join('\n');

    const result = parseAndValidateCsv(
      sampleCsv,
      'good_with_dup.csv',
      'purchaseOrders',
      dataset.purchaseOrders,
      dataset.suppliers
    );
    expect(result.validRows).toHaveLength(1);
    expect(result.duplicateIds).toEqual(['PO-NEW-1001']);
    expect(result.errors).toHaveLength(1);
  });
});
