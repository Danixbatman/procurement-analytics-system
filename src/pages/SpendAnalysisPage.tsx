import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DollarSign, Layers, PiggyBank, ShoppingBag, TrendingUp } from 'lucide-react';
import { FilterBar } from '../components/common/FilterBar';
import { KpiCard } from '../components/common/KpiCard';
import { EmptyState } from '../components/common/StateFeedback';
import { useProcurement } from '../context/ProcurementContext';
import { formatCurrency } from '../engine/formatters';
import { calculateDashboardKpis, filterPurchaseOrders } from '../engine/kpiEngine';
import {
  aggregateMonthlySpend,
  aggregateSpendByCategory,
  aggregateSpendBySupplier,
  identifyCostSavingOpportunities,
} from '../engine/spendAnalytics';

export const SpendAnalysisPage: React.FC = () => {
  const { dataset, enrichedOrders, filters, resetFilters } = useProcurement();
  const sym = dataset.settings.currencySymbol;

  const filtered = useMemo(
    () => filterPurchaseOrders(enrichedOrders, filters),
    [enrichedOrders, filters]
  );

  const kpis = useMemo(() => calculateDashboardKpis(filtered), [filtered]);
  const monthlySpend = useMemo(() => aggregateMonthlySpend(filtered), [filtered]);
  const categorySpend = useMemo(() => aggregateSpendByCategory(filtered), [filtered]);
  const top5Categories = useMemo(
    () => categorySpend.filter((c) => c.spend > 0).slice(0, 5),
    [categorySpend]
  );
  const supplierSpend = useMemo(() => aggregateSpendBySupplier(filtered), [filtered]);
  const opportunities = useMemo(
    () => identifyCostSavingOpportunities(filtered),
    [filtered]
  );

  const totalOpportunity = useMemo(
    () => opportunities.reduce((sum, o) => sum + o.estimatedSavingsPotential, 0),
    [opportunities]
  );

  const topSupplier = supplierSpend[0];

  return (
    <div className="space-y-6">
      <FilterBar showStatusFilter={true} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Procurement Expenditure"
          value={formatCurrency(kpis.totalProcurementSpend, sym, true)}
          subtitle={`${formatCurrency(kpis.totalProcurementSpend, sym)} (${kpis.validPurchaseOrdersCount} valid POs)`}
          icon={<DollarSign className="h-4 w-4 text-blue-600" />}
          tooltipContent="Total non-cancelled PO spend in the active filter selection."
        />
        <KpiCard
          title="Average Purchase Order Value"
          value={formatCurrency(kpis.averagePurchaseOrderValue, sym)}
          subtitle={`Across ${kpis.validPurchaseOrdersCount} valid POs`}
          icon={<ShoppingBag className="h-4 w-4 text-indigo-600" />}
          tooltipContent="Total procurement expenditure divided by the count of valid (non-cancelled) purchase orders."
        />
        <KpiCard
          title="Highest Spending Supplier"
          value={topSupplier ? formatCurrency(topSupplier.spend, sym, true) : 'N/A'}
          subtitle={
            topSupplier
              ? `${topSupplier.supplierName} (${topSupplier.sharePct.toFixed(1)}% share)`
              : 'No active spend'
          }
          icon={<TrendingUp className="h-4 w-4 text-slate-700" />}
        />
        <KpiCard
          title="Savings Potential (Cross-Vendor)"
          value={
            opportunities.length > 0 ? formatCurrency(totalOpportunity, sym, true) : '$0.00'
          }
          subtitle={`${opportunities.length} comparable multi-supplier items`}
          badgeText={opportunities.length > 0 ? 'Arbitrage Opportunity' : 'None Detected'}
          badgeTone={opportunities.length > 0 ? 'positive' : 'neutral'}
          icon={<PiggyBank className="h-4 w-4 text-emerald-600" />}
          tooltipContent="Estimated potential savings from shifting multi-supplier SKUs to the lowest-priced qualified supplier. Not counted as realized savings."
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Spend Records Match Filters"
          description="Modify your date range, supplier, category, or status filters to inspect spend distribution."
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
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Monthly Spend & Order Volume */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-7">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Monthly Spend & Purchase Order Volume
                </h2>
                <p className="text-xs text-slate-500">
                  Total expenditure vs PO count by month
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlySpend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      yAxisId="left"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => `${sym}${Math.round(v / 1000)}k`}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip
                      formatter={(val: number, name: string) =>
                        name === 'Spend'
                          ? [formatCurrency(val, sym), name]
                          : [val, name]
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar
                      yAxisId="left"
                      dataKey="spend"
                      name="Spend"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="orderCount"
                      name="PO Count"
                      stroke="#0f172a"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Top 5 Categories */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
              <div className="mb-4 flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-600" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Top Five Procurement Categories
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ranked by expenditure share and average PO size
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {top5Categories.map((cat, idx) => (
                  <div
                    key={cat.category}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        #{idx + 1} {cat.category}
                      </span>
                      <span className="tabular-nums font-bold text-slate-900">
                        {formatCurrency(cat.spend, sym)} ({cat.sharePct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${Math.min(100, cat.sharePct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                      <span>{cat.orderCount} POs</span>
                      <span className="tabular-nums">
                        Avg PO: {formatCurrency(cat.avgOrderValue, sym)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Spend by Supplier (Pareto / High-Spending Suppliers) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-6">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Highest Spending Suppliers (Top 12)
                </h2>
                <p className="text-xs text-slate-500">
                  Blue bars denote high-concentration suppliers driving the majority of spend
                </p>
              </div>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={supplierSpend.slice(0, 12)}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => `${sym}${Math.round(v / 1000)}k`}
                    />
                    <YAxis
                      type="category"
                      dataKey="supplierName"
                      width={155}
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatCurrency(val, sym), 'Spend']}
                    />
                    <Bar dataKey="spend" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {supplierSpend.slice(0, 12).map((s) => (
                        <Cell
                          key={s.supplierId}
                          fill={s.isHighSpend ? '#1d4ed8' : '#94a3b8'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-6">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Supplier Spend Concentration Table
                </h2>
                <p className="text-xs text-slate-500">
                  Cumulative spend Pareto breakdown across {supplierSpend.length} suppliers
                </p>
              </div>
              <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Rank / Supplier</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2 text-right">POs</th>
                      <th className="px-3 py-2 text-right">Total Spend</th>
                      <th className="px-3 py-2 text-right">Share</th>
                      <th className="px-3 py-2 text-right">Cum. %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {supplierSpend.map((s, idx) => (
                      <tr key={s.supplierId} className="hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-900">
                            #{idx + 1} {s.supplierName}
                          </div>
                          {s.isHighSpend && (
                            <span className="text-[10px] font-medium text-blue-700">
                              High-Spend Tier
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{s.category}</td>
                        <td className="tabular-nums px-3 py-2 text-right">{s.orderCount}</td>
                        <td className="tabular-nums px-3 py-2 text-right font-semibold text-slate-900">
                          {formatCurrency(s.spend, sym)}
                        </td>
                        <td className="tabular-nums px-3 py-2 text-right">
                          {s.sharePct.toFixed(1)}%
                        </td>
                        <td className="tabular-nums px-3 py-2 text-right text-slate-600">
                          {s.cumulativeSharePct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Comparable Product Cost-Saving Opportunities */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Comparable-Product Price Variance & Cost-Saving Opportunities
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Identifies items bought from multiple suppliers at different unit prices.
                  Reported strictly as potential consolidation opportunities — never claimed as
                  realized savings without baseline price records.
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 tabular-nums">
                Total Potential: {formatCurrency(totalOpportunity, sym)}
              </span>
            </div>

            {opportunities.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No multi-supplier price discrepancies found for comparable items in the
                filtered selection.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3.5 py-2.5">Item / Code</th>
                      <th className="px-3.5 py-2.5">Category</th>
                      <th className="px-3.5 py-2.5">Lowest-Price Supplier</th>
                      <th className="px-3.5 py-2.5">Highest-Price Supplier</th>
                      <th className="px-3.5 py-2.5 text-right">Spread %</th>
                      <th className="px-3.5 py-2.5 text-right">Higher-Price Qty</th>
                      <th className="px-3.5 py-2.5 text-right">Savings Potential</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {opportunities.map((opp) => (
                      <tr key={opp.itemCode} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {opp.itemDescription}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {opp.itemCode} • UOM: {opp.unitOfMeasure}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{opp.category}</td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-emerald-700">
                            {opp.lowestSupplierName}
                          </div>
                          <div className="tabular-nums text-[11px] text-slate-600">
                            Avg {formatCurrency(opp.lowestAvgUnitPrice, sym)} / {opp.unitOfMeasure}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-rose-700">
                            {opp.highestSupplierName}
                          </div>
                          <div className="tabular-nums text-[11px] text-slate-600">
                            Avg {formatCurrency(opp.highestAvgUnitPrice, sym)} / {opp.unitOfMeasure}
                          </div>
                        </td>
                        <td className="tabular-nums px-3.5 py-2.5 text-right font-medium text-amber-700">
                          +{opp.priceSpreadPct.toFixed(1)}%
                        </td>
                        <td className="tabular-nums px-3.5 py-2.5 text-right">
                          {opp.higherPriceQuantity.toLocaleString()}
                        </td>
                        <td className="tabular-nums px-3.5 py-2.5 text-right font-bold text-emerald-700">
                          {formatCurrency(opp.estimatedSavingsPotential, sym)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
