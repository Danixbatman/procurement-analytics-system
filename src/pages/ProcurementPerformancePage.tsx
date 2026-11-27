import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, CheckCircle2, Info } from 'lucide-react';
import { FilterBar } from '../components/common/FilterBar';
import { EmptyState } from '../components/common/StateFeedback';
import { useProcurement } from '../context/ProcurementContext';
import { roundTo } from '../engine/formatters';
import {
  calculatePerformanceKpiBreakdown,
  filterPurchaseOrders,
} from '../engine/kpiEngine';
import { PROCUREMENT_CATEGORIES } from '../types/procurement';

export const ProcurementPerformancePage: React.FC = () => {
  const { dataset, enrichedOrders, filters, asOfDate, resetFilters } = useProcurement();

  const filtered = useMemo(
    () => filterPurchaseOrders(enrichedOrders, filters),
    [enrichedOrders, filters]
  );

  const metrics = useMemo(
    () => calculatePerformanceKpiBreakdown(filtered, dataset.settings, asOfDate),
    [filtered, dataset.settings, asOfDate]
  );

  const categoryPerformance = useMemo(() => {
    return PROCUREMENT_CATEGORIES.map((category) => {
      const catOrders = filtered.filter(
        (po) => po.category === category && po.poStatus !== 'Cancelled'
      );
      const otdElig = catOrders.filter((po) => po.delivery.isEligibleForOtd);
      const otdRate =
        otdElig.length > 0
          ? roundTo(
              (otdElig.filter((po) => po.delivery.isOnTimeDelivered).length /
                otdElig.length) *
                100,
              1
            )
          : 0;

      const leadElig = catOrders.filter(
        (po) => po.delivery.isDelivered && po.delivery.leadTimeDays !== null
      );
      const avgLead =
        leadElig.length > 0
          ? roundTo(
              leadElig.reduce((s, p) => s + p.delivery.leadTimeDays!, 0) / leadElig.length,
              1
            )
          : 0;

      const cycleElig = catOrders.filter((po) => po.delivery.cycleTimeDays !== null);
      const avgCycle =
        cycleElig.length > 0
          ? roundTo(
              cycleElig.reduce((s, p) => s + p.delivery.cycleTimeDays!, 0) /
                cycleElig.length,
              1
            )
          : 0;

      return {
        category,
        otdRate,
        avgLead,
        avgCycle,
      };
    });
  }, [filtered]);

  const toneBadge = {
    healthy: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
    critical: 'border-rose-200 bg-rose-50 text-rose-800',
    neutral: 'border-slate-200 bg-slate-100 text-slate-700',
  };

  return (
    <div className="space-y-6">
      <FilterBar showStatusFilter={true} />

      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <div>
          <span className="font-semibold">Missing Data & Scope Integrity:</span> Every KPI
          below strictly evaluates eligible records only. Records with missing requisition,
          approval, delivery, or baseline price data are explicitly excluded from the
          corresponding metric denominator rather than being coerced to zero.
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Records in Scope"
          description="Adjust your filters to view detailed KPI definitions, formulas, and operational interpretations."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {metrics.map((kpi) => (
              <article
                key={kpi.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">{kpi.name}</h2>
                      {kpi.targetText && (
                        <span className="text-[11px] font-medium text-slate-500">
                          {kpi.targetText}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums text-2xl font-bold text-slate-900">
                        {kpi.formattedValue}
                      </div>
                      <span
                        className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneBadge[kpi.status]}`}
                      >
                        {kpi.status === 'healthy'
                          ? 'On Target'
                          : kpi.status === 'warning'
                            ? 'Watchlist'
                            : kpi.status === 'critical'
                              ? 'Action Required'
                              : 'Insufficient Data'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-700">Definition: </span>
                      <span className="text-slate-600">{kpi.definition}</span>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                        <Calculator className="h-3.5 w-3.5 text-blue-600" />
                        <span>Calculation Method</span>
                      </div>
                      <p className="font-mono text-[11px] leading-relaxed text-slate-700">
                        {kpi.calculationMethod}
                      </p>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-700">
                        Business Interpretation:{' '}
                      </span>
                      <span className="text-slate-600">{kpi.interpretation}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Eligible records: {kpi.eligibleCount}
                  </span>
                  <span>Excluded / missing fields: {kpi.excludedOrMissingCount}</span>
                </div>
              </article>
            ))}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Category-Level Lead Time & Cycle Time Comparison
              </h2>
              <p className="text-xs text-slate-500">
                Average internal cycle days vs external supplier lead time (days) by category
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="avgCycle"
                    name="Avg Cycle Time (days)"
                    fill="#0ea5e9"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="avgLead"
                    name="Avg Supplier Lead Time (days)"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
