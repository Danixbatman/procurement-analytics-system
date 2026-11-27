import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Hourglass,
  PiggyBank,
  Truck,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { formatCurrency, formatDays, formatPercent } from '../engine/formatters';
import { calculateDashboardKpis, filterPurchaseOrders } from '../engine/kpiEngine';
import {
  aggregateDelayedOrdersBySupplier,
  aggregateMonthlySpend,
  aggregatePoStatusDistribution,
  aggregateSpendByCategory,
  aggregateSpendBySupplier,
} from '../engine/spendAnalytics';
import { calculateSupplierScorecards } from '../engine/supplierScorecard';
import { FilterBar } from '../components/common/FilterBar';
import { KpiCard } from '../components/common/KpiCard';
import { EmptyState } from '../components/common/StateFeedback';

const STATUS_COLORS: Record<string, string> = {
  Delivered: '#10b981',
  Ordered: '#3b82f6',
  'Partially Delivered': '#8b5cf6',
  Approved: '#0ea5e9',
  Pending: '#f59e0b',
  Cancelled: '#94a3b8',
};

const CATEGORY_COLORS = ['#2563eb', '#0d9488', '#4f46e5', '#d97706', '#059669', '#64748b'];

export const DashboardPage: React.FC = () => {
  const { dataset, enrichedOrders, filters, asOfDate, resetFilters } = useProcurement();
  const sym = dataset.settings.currencySymbol;

  const filteredOrders = useMemo(
    () => filterPurchaseOrders(enrichedOrders, filters),
    [enrichedOrders, filters]
  );

  const kpis = useMemo(() => calculateDashboardKpis(filteredOrders), [filteredOrders]);

  const monthlySpend = useMemo(
    () => aggregateMonthlySpend(filteredOrders),
    [filteredOrders]
  );

  const categorySpend = useMemo(
    () => aggregateSpendByCategory(filteredOrders),
    [filteredOrders]
  );

  const supplierSpend = useMemo(
    () => aggregateSpendBySupplier(filteredOrders).slice(0, 10),
    [filteredOrders]
  );

  const statusDist = useMemo(
    () => aggregatePoStatusDistribution(filteredOrders),
    [filteredOrders]
  );

  const delayedSuppliers = useMemo(
    () => aggregateDelayedOrdersBySupplier(filteredOrders),
    [filteredOrders]
  );

  const filteredScorecards = useMemo(() => {
    const cards = calculateSupplierScorecards(
      dataset.suppliers,
      filteredOrders,
      dataset.goodsReceipts,
      dataset.settings,
      asOfDate
    );
    return cards
      .filter((s) => s.activePurchaseOrders > 0 && s.onTimeDeliveryRate !== null)
      .sort((a, b) => (b.weightedPerformanceScore ?? 0) - (a.weightedPerformanceScore ?? 0))
      .slice(0, 8)
      .map((s) => ({
        name:
          s.supplier.supplierName.length > 18
            ? `${s.supplier.supplierName.slice(0, 16)}…`
            : s.supplier.supplierName,
        fullName: s.supplier.supplierName,
        otd: s.onTimeDeliveryRate ?? 0,
        quality: s.qualityScoreUsed ?? 0,
        fulfilment: s.fulfilmentRate ?? 0,
      }));
  }, [dataset.suppliers, dataset.goodsReceipts, dataset.settings, filteredOrders, asOfDate]);

  return (
    <div className="space-y-6">
      <FilterBar showStatusFilter={true} />

      {/* 8 Required Calculated KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Procurement Spend"
          value={formatCurrency(kpis.totalProcurementSpend, sym, true)}
          subtitle={`${formatCurrency(kpis.totalProcurementSpend, sym)} across ${kpis.validPurchaseOrdersCount} valid POs`}
          icon={<DollarSign className="h-4 w-4 text-blue-600" />}
          tooltipContent="Sum of Total Order Value (Quantity × Unit Price) across all non-cancelled purchase orders matching active filters."
          tooltipFormula="SUM(Order Qty × Unit Price) where PO Status ≠ Cancelled"
        />

        <KpiCard
          title="Total Purchase Orders"
          value={kpis.totalPurchaseOrders.toLocaleString()}
          subtitle={`${kpis.validPurchaseOrdersCount} active/completed • ${kpis.cancelledOrdersCount} cancelled`}
          icon={<FileText className="h-4 w-4 text-slate-600" />}
          tooltipContent="Total count of purchase orders in the filtered date range and criteria."
        />

        <KpiCard
          title="Pending Purchase Orders"
          value={kpis.pendingPurchaseOrders.toLocaleString()}
          subtitle={`${kpis.inFlightOrdersCount} approved/ordered/partial in flight`}
          badgeText={kpis.pendingPurchaseOrders > 0 ? 'Awaiting Approval' : 'Clear'}
          badgeTone={kpis.pendingPurchaseOrders > 5 ? 'warning' : 'neutral'}
          icon={<Hourglass className="h-4 w-4 text-amber-600" />}
          tooltipContent="Orders currently in Pending status awaiting procurement approval; never counted as delivered."
        />

        <KpiCard
          title="Delivered Purchase Orders"
          value={kpis.deliveredPurchaseOrders.toLocaleString()}
          subtitle={`Out of ${kpis.validPurchaseOrdersCount} non-cancelled POs`}
          badgeTone="positive"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
          tooltipContent="Count of completed purchase orders with PO Status = Delivered and valid Actual Delivery Date."
        />

        <KpiCard
          title="Delayed Purchase Orders"
          value={kpis.delayedPurchaseOrders.toLocaleString()}
          subtitle="Late deliveries + overdue open POs"
          badgeText={kpis.delayedPurchaseOrders > 0 ? 'Attention' : 'On Schedule'}
          badgeTone={kpis.delayedPurchaseOrders > 0 ? 'critical' : 'positive'}
          icon={<AlertTriangle className="h-4 w-4 text-rose-600" />}
          tooltipContent="Counts delivered POs where Actual Delivery > Expected Delivery, plus undelivered non-cancelled POs whose Expected Delivery Date has strictly passed today."
          tooltipFormula="Actual > Expected OR (!Delivered && AsOf > Expected)"
        />

        <KpiCard
          title="Supplier On-Time Delivery"
          value={formatPercent(kpis.onTimeDeliveryRate)}
          subtitle={`Based on ${kpis.otdEligibleCount} eligible delivered POs`}
          badgeText={`Target ≥ ${dataset.settings.otdTargetPct}%`}
          badgeTone={
            kpis.onTimeDeliveryRate === null
              ? 'neutral'
              : kpis.onTimeDeliveryRate >= dataset.settings.otdTargetPct
                ? 'positive'
                : 'warning'
          }
          icon={<Truck className="h-4 w-4 text-indigo-600" />}
          tooltipContent="Share of eligible delivered orders arriving on or before the promised expected delivery date."
          tooltipFormula="(On-Time Delivered POs / Eligible Delivered POs) × 100"
        />

        <KpiCard
          title="Avg Procurement Cycle Time"
          value={formatDays(kpis.averageProcurementCycleTime)}
          subtitle={`Calculated across ${kpis.cycleTimeEligibleCount} POs with dates`}
          icon={<Clock className="h-4 w-4 text-cyan-600" />}
          tooltipContent="Average days elapsed from Requisition Date to PO Approval Date, excluding records missing either date."
          tooltipFormula="AVG(PO Approval Date − Requisition Date)"
        />

        <KpiCard
          title="Cost Savings (Baseline)"
          value={formatCurrency(kpis.costSavings, sym, true)}
          subtitle={
            kpis.costSavingsBaselineCount > 0
              ? `Verified across ${kpis.costSavingsBaselineCount} baseline POs`
              : 'No baseline prices in filtered POs'
          }
          badgeTone={
            kpis.costSavings === null
              ? 'neutral'
              : kpis.costSavings >= 0
                ? 'positive'
                : 'critical'
          }
          icon={<PiggyBank className="h-4 w-4 text-emerald-600" />}
          tooltipContent="Negotiated cost savings calculated strictly where a valid prior contract or quote baseline unit price exists."
          tooltipFormula="SUM((Baseline Price − Unit Price) × Qty) where Baseline > 0"
        />
      </div>

      {filteredOrders.length === 0 ? (
        <EmptyState
          title="No Purchase Orders Match Active Filters"
          description="Try widening your date range or resetting category, supplier, and status filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Reset All Filters
            </button>
          }
        />
      ) : (
        <>
          {/* Row 1: A. Monthly Spend Trend + B. Spend by Category */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Monthly Procurement Spend Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Monthly non-cancelled PO expenditure ({monthlySpend.length} active months)
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlySpend} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `${sym}${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatCurrency(value, sym), 'Spend']}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="spend"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fill="url(#spendFill)"
                      name="Monthly Spend"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Procurement Spend by Category
                </h2>
                <p className="text-xs text-slate-500">
                  Expenditure distribution across all 6 categories
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categorySpend}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => `${sym}${Math.round(v / 1000)}k`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={108}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatCurrency(value, sym), 'Spend']}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="spend" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {categorySpend.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Row 2: C. Supplier Performance Comparison + D. PO Status Distribution */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-7">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Supplier Performance Comparison
                </h2>
                <p className="text-xs text-slate-500">
                  On-Time Delivery %, Quality Score %, and PO Fulfilment % (top 8 active vendors)
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={filteredScorecards}
                    margin={{ top: 8, right: 16, left: 0, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                      height={54}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => `${v}%`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number, name: string) => [`${val.toFixed(1)}%`, name]}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="otd" name="On-Time Delivery %" fill="#2563eb" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="quality" name="Quality Score %" fill="#10b981" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="fulfilment" name="Fulfilment Rate %" fill="#6366f1" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Purchase Order Status Distribution
                </h2>
                <p className="text-xs text-slate-500">
                  Order counts across all 6 lifecycle statuses
                </p>
              </div>
              <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDist.filter((s) => s.count > 0)}
                        dataKey="count"
                        nameKey="status"
                        innerRadius={48}
                        outerRadius={80}
                        paddingAngle={2}
                        isAnimationActive={false}
                      >
                        {statusDist
                          .filter((s) => s.count > 0)
                          .map((entry) => (
                            <Cell
                              key={entry.status}
                              fill={STATUS_COLORS[entry.status] ?? '#64748b'}
                            />
                          ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number, name: string) => [`${val} POs`, name]}
                        contentStyle={{
                          borderRadius: '8px',
                          borderColor: '#cbd5e1',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {statusDist.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[item.status] ?? '#64748b' }}
                        />
                        <span className="font-medium text-slate-700">{item.status}</span>
                      </div>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {item.count} ({item.sharePct.toFixed(0)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Row 3: E. Spend by Supplier + F. Delayed Purchase Orders Analysis */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Procurement Spend by Supplier (Top 10)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Blue bars highlight high-spend Tier-A concentration suppliers
                  </p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={supplierSpend}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(v: number) => `${sym}${Math.round(v / 1000)}k`}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="supplierName"
                      width={150}
                      tick={{ fontSize: 11, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatCurrency(val, sym), 'Total Spend']}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#cbd5e1',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="spend" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                      {supplierSpend.map((entry) => (
                        <Cell
                          key={entry.supplierId}
                          fill={entry.isHighSpend ? '#1d4ed8' : '#94a3b8'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Delayed Purchase Orders Analysis
                  </h2>
                  <p className="text-xs text-slate-500">
                    Late & overdue orders by supplier, delay duration, and repeat offender flag
                  </p>
                </div>
              </div>

              {delayedSuppliers.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                  No delayed or overdue purchase orders found in the active filter.
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="sticky top-0 bg-slate-50">
                      <tr className="text-left font-semibold text-slate-600">
                        <th className="px-3 py-2.5">Supplier</th>
                        <th className="px-3 py-2.5 text-right">Delayed POs</th>
                        <th className="px-3 py-2.5 text-right">Avg Delay</th>
                        <th className="px-3 py-2.5 text-right">Max Delay</th>
                        <th className="px-3 py-2.5 text-right">Risk Flag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {delayedSuppliers.map((row) => (
                        <tr key={row.supplierId} className="hover:bg-slate-50">
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">{row.supplierName}</div>
                            <div className="text-[11px] text-slate-500">
                              {row.lateDeliveredCount} late delivered • {row.overdueOpenCount} open overdue
                            </div>
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-semibold text-slate-900">
                            {row.delayedCount} / {row.totalSupplierOrders}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right text-rose-700">
                            +{row.avgDelayDays.toFixed(1)}d
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right text-slate-700">
                            +{row.maxDelayDays}d
                          </td>
                          <td className="px-3 py-2 text-right">
                            {row.delayedCount >= 2 ? (
                              <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                                Frequent Delay
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                Single Delay
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
