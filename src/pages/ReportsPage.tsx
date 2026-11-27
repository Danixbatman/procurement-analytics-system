import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { exportRowsToCsv } from '../engine/csvService';
import { todayISO } from '../engine/dateUtils';
import { formatCurrency, formatDays, formatPercent } from '../engine/formatters';
import { calculatePerformanceKpiBreakdown } from '../engine/kpiEngine';
import {
  aggregateMonthlySpend,
  aggregatePoStatusDistribution,
} from '../engine/spendAnalytics';

type ReportKey =
  | 'monthly-spend'
  | 'supplier-performance'
  | 'po-status'
  | 'delayed-pos'
  | 'kpi-summary';

const REPORT_TABS: { id: ReportKey; label: string }[] = [
  { id: 'monthly-spend', label: 'Monthly Procurement Spend' },
  { id: 'supplier-performance', label: 'Supplier Performance' },
  { id: 'po-status', label: 'Purchase Order Status' },
  { id: 'delayed-pos', label: 'Delayed Purchase Orders' },
  { id: 'kpi-summary', label: 'Procurement KPI Summary' },
];

export const ReportsPage: React.FC = () => {
  const { dataset, enrichedOrders, supplierScorecards, asOfDate } = useProcurement();
  const sym = dataset.settings.currencySymbol;
  const [activeReport, setActiveReport] = useState<ReportKey>('monthly-spend');

  const monthlySpend = useMemo(
    () => aggregateMonthlySpend(enrichedOrders),
    [enrichedOrders]
  );

  const poStatusDist = useMemo(
    () => aggregatePoStatusDistribution(enrichedOrders),
    [enrichedOrders]
  );

  const delayedOrders = useMemo(
    () =>
      enrichedOrders
        .filter((po) => po.delivery.isDelayedOrOverdue)
        .sort((a, b) => (b.delivery.delayDays ?? 0) - (a.delivery.delayDays ?? 0)),
    [enrichedOrders]
  );

  const kpiSummary = useMemo(
    () => calculatePerformanceKpiBreakdown(enrichedOrders, dataset.settings, asOfDate),
    [enrichedOrders, dataset.settings, asOfDate]
  );

  const handleDownloadCsv = () => {
    const dateTag = todayISO();
    if (activeReport === 'monthly-spend') {
      exportRowsToCsv(monthlySpend, `monthly_procurement_spend_report_${dateTag}.csv`);
    } else if (activeReport === 'supplier-performance') {
      exportRowsToCsv(
        supplierScorecards.map((s) => ({
          supplierId: s.supplier.supplierId,
          supplierName: s.supplier.supplierName,
          category: s.supplier.category,
          totalOrders: s.totalPurchaseOrders,
          totalSpend: s.totalProcurementSpend,
          onTimeDeliveryRate: s.onTimeDeliveryRate ?? '',
          qualityScore: s.qualityScoreUsed ?? '',
          qualitySource: s.qualitySource,
          fulfilmentRate: s.fulfilmentRate ?? '',
          averageLeadTimeDays: s.averageLeadTimeDays ?? '',
          weightedScore: s.weightedPerformanceScore ?? '',
          classification: s.classification,
        })),
        `supplier_performance_report_${dateTag}.csv`
      );
    } else if (activeReport === 'po-status') {
      exportRowsToCsv(poStatusDist, `purchase_order_status_report_${dateTag}.csv`);
    } else if (activeReport === 'delayed-pos') {
      exportRowsToCsv(
        delayedOrders.map((po) => ({
          poNumber: po.poNumber,
          supplierName: po.supplierName,
          category: po.category,
          itemDescription: po.itemDescription,
          poStatus: po.poStatus,
          expectedDeliveryDate: po.expectedDeliveryDate,
          actualDeliveryDate: po.actualDeliveryDate ?? '',
          deliveryStatus: po.delivery.deliveryStatus,
          delayDays: po.delivery.delayDays ?? 0,
          totalOrderValue: po.totalOrderValue,
        })),
        `delayed_purchase_orders_report_${dateTag}.csv`
      );
    } else {
      exportRowsToCsv(
        kpiSummary.map((k) => ({
          kpi: k.name,
          value: k.formattedValue,
          eligibleRecords: k.eligibleCount,
          excludedOrMissing: k.excludedOrMissingCount,
          target: k.targetText ?? '',
          definition: k.definition,
          interpretation: k.interpretation,
        })),
        `procurement_kpi_summary_${dateTag}.csv`
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Selector & Export Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReport(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                activeReport === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Print-Friendly Report Canvas */}
      <section className="print-container rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {REPORT_TABS.find((t) => t.id === activeReport)?.label} Report
              </h2>
              <p className="text-xs text-slate-500">
                {dataset.settings.companyName} • As of {asOfDate} • Synthetic Demonstration Dataset
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            Generated: {todayISO()}
          </div>
        </div>

        {activeReport === 'monthly-spend' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">Month</th>
                  <th className="px-3.5 py-2.5 text-right">Valid POs</th>
                  <th className="px-3.5 py-2.5 text-right">Delayed / Overdue</th>
                  <th className="px-3.5 py-2.5 text-right">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlySpend.map((m) => (
                  <tr key={m.monthKey}>
                    <td className="px-3.5 py-2 font-medium text-slate-900">{m.monthLabel}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">{m.orderCount}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right text-rose-700">
                      {m.delayedCount}
                    </td>
                    <td className="tabular-nums px-3.5 py-2 text-right font-semibold text-slate-900">
                      {formatCurrency(m.spend, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === 'supplier-performance' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-right">POs</th>
                  <th className="px-3 py-2.5 text-right">Total Spend</th>
                  <th className="px-3 py-2.5 text-right">OTD %</th>
                  <th className="px-3 py-2.5 text-right">Quality %</th>
                  <th className="px-3 py-2.5 text-right">Fulfilment %</th>
                  <th className="px-3 py-2.5 text-right">Avg Lead</th>
                  <th className="px-3 py-2.5 text-right">Score</th>
                  <th className="px-3 py-2.5">Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...supplierScorecards]
                  .sort(
                    (a, b) =>
                      (b.weightedPerformanceScore ?? -1) -
                      (a.weightedPerformanceScore ?? -1)
                  )
                  .map((s) => (
                    <tr key={s.supplier.supplierId}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {s.supplier.supplierName}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{s.supplier.category}</td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {s.totalPurchaseOrders}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {formatCurrency(s.totalProcurementSpend, sym)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {formatPercent(s.onTimeDeliveryRate)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {formatPercent(s.qualityScoreUsed)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {formatPercent(s.fulfilmentRate)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right">
                        {formatDays(s.averageLeadTimeDays)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-bold">
                        {s.weightedPerformanceScore?.toFixed(1) ?? 'N/A'}
                      </td>
                      <td className="px-3 py-2">{s.classification}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === 'po-status' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">PO Status</th>
                  <th className="px-3.5 py-2.5 text-right">Order Count</th>
                  <th className="px-3.5 py-2.5 text-right">Share of Total POs</th>
                  <th className="px-3.5 py-2.5 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {poStatusDist.map((row) => (
                  <tr key={row.status}>
                    <td className="px-3.5 py-2 font-medium text-slate-900">{row.status}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">{row.count}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">
                      {row.sharePct.toFixed(1)}%
                    </td>
                    <td className="tabular-nums px-3.5 py-2 text-right font-semibold">
                      {formatCurrency(row.spend, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === 'delayed-pos' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">PO #</th>
                  <th className="px-3 py-2.5">Supplier</th>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5">Expected</th>
                  <th className="px-3 py-2.5">Actual</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Delay</th>
                  <th className="px-3 py-2.5 text-right">Order Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {delayedOrders.map((po) => (
                  <tr key={po.poNumber}>
                    <td className="px-3 py-2 font-semibold text-slate-900">{po.poNumber}</td>
                    <td className="px-3 py-2">{po.supplierName}</td>
                    <td className="px-3 py-2 text-slate-600">{po.itemDescription}</td>
                    <td className="px-3 py-2">{po.expectedDeliveryDate}</td>
                    <td className="px-3 py-2">{po.actualDeliveryDate ?? 'Pending'}</td>
                    <td className="px-3 py-2">{po.delivery.deliveryStatus}</td>
                    <td className="tabular-nums px-3 py-2 text-right font-semibold text-rose-700">
                      +{po.delivery.delayDays}d
                    </td>
                    <td className="tabular-nums px-3 py-2 text-right">
                      {formatCurrency(po.totalOrderValue, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeReport === 'kpi-summary' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-2.5">KPI Metric</th>
                  <th className="px-3.5 py-2.5 text-right">Actual Value</th>
                  <th className="px-3.5 py-2.5 text-right">Eligible POs</th>
                  <th className="px-3.5 py-2.5">Target / Status</th>
                  <th className="px-3.5 py-2.5">Business Interpretation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kpiSummary.map((k) => (
                  <tr key={k.id}>
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">{k.name}</td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right font-bold text-slate-900">
                      {k.formattedValue}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right">{k.eligibleCount}</td>
                    <td className="px-3.5 py-2.5">{k.targetText ?? '—'}</td>
                    <td className="px-3.5 py-2.5 text-slate-600">{k.interpretation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
