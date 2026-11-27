import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Edit2,
  Eye,
  GitCompare,
  Plus,
  Search,
} from 'lucide-react';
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
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/StateFeedback';
import {
  SupplierStatusBadge,
  SupplierTierBadge,
} from '../components/common/StatusBadge';
import { useProcurement } from '../context/ProcurementContext';
import { formatCurrency, formatDays, formatPercent } from '../engine/formatters';
import { validateSupplier } from '../engine/validation';
import {
  PROCUREMENT_CATEGORIES,
  ProcurementCategory,
  Supplier,
  SupplierPerformanceMetrics,
  SupplierStatus,
  SupplierTier,
} from '../types/procurement';

interface SupplierFormState {
  supplierId: string;
  supplierName: string;
  category: ProcurementCategory;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  manualQualityScore: string;
  contractLeadTimeDays: string;
  status: SupplierStatus;
}

export const SuppliersPage: React.FC = () => {
  const {
    dataset,
    supplierScorecards,
    enrichedOrders,
    addSupplier,
    updateSupplier,
  } = useProcurement();

  const sym = dataset.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProcurementCategory | 'All'>('All');
  const [tierFilter, setTierFilter] = useState<SupplierTier | 'All'>('All');
  const [onlyUnderperforming, setOnlyUnderperforming] = useState(false);
  const [showMethodology, setShowMethodology] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>(() =>
    supplierScorecards.slice(0, 3).map((s) => s.supplier.supplierId)
  );
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<SupplierPerformanceMetrics | null>(
    null
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<SupplierFormState | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const filteredScorecards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return supplierScorecards
      .filter((item) => {
        if (q) {
          const hit =
            item.supplier.supplierName.toLowerCase().includes(q) ||
            item.supplier.supplierId.toLowerCase().includes(q) ||
            item.supplier.location.toLowerCase().includes(q) ||
            item.supplier.contactPerson.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (categoryFilter !== 'All' && item.supplier.category !== categoryFilter) {
          return false;
        }
        if (tierFilter !== 'All' && item.classification !== tierFilter) {
          return false;
        }
        if (onlyUnderperforming && !item.isUnderperforming) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          (b.weightedPerformanceScore ?? -1) - (a.weightedPerformanceScore ?? -1)
      );
  }, [supplierScorecards, search, categoryFilter, tierFilter, onlyUnderperforming]);

  const underperformingCount = useMemo(
    () => supplierScorecards.filter((s) => s.isUnderperforming && s.totalPurchaseOrders > 0).length,
    [supplierScorecards]
  );

  const toggleCompare = (supplierId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(supplierId)) return prev.filter((id) => id !== supplierId);
      if (prev.length >= 4) return [...prev.slice(1), supplierId];
      return [...prev, supplierId];
    });
  };

  const comparedItems = useMemo(
    () =>
      supplierScorecards.filter((s) => compareIds.includes(s.supplier.supplierId)),
    [supplierScorecards, compareIds]
  );

  const openCreateModal = () => {
    const nextNum = dataset.suppliers.length + 1;
    setEditingId(null);
    setFormErrors({});
    setFormState({
      supplierId: `SUP-${String(nextNum).padStart(3, '0')}`,
      supplierName: '',
      category: 'Raw Materials',
      contactPerson: '',
      contactEmail: '',
      contactPhone: '',
      location: '',
      manualQualityScore: '90',
      contractLeadTimeDays: '10',
      status: 'Active',
    });
    setFormOpen(true);
  };

  const openEditModal = (sup: Supplier) => {
    setEditingId(sup.supplierId);
    setFormErrors({});
    setFormState({
      supplierId: sup.supplierId,
      supplierName: sup.supplierName,
      category: sup.category,
      contactPerson: sup.contactPerson,
      contactEmail: sup.contactEmail ?? '',
      contactPhone: sup.contactPhone ?? '',
      location: sup.location,
      manualQualityScore:
        sup.manualQualityScore !== null ? String(sup.manualQualityScore) : '',
      contractLeadTimeDays:
        sup.contractLeadTimeDays !== undefined ? String(sup.contractLeadTimeDays) : '10',
      status: sup.status,
    });
    setFormOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    const manualQual =
      formState.manualQualityScore.trim() === ''
        ? null
        : Number(formState.manualQualityScore);
    const leadDays =
      formState.contractLeadTimeDays.trim() === ''
        ? undefined
        : Number(formState.contractLeadTimeDays);

    const candidate: Supplier = {
      supplierId: formState.supplierId.trim(),
      supplierName: formState.supplierName.trim(),
      category: formState.category,
      contactPerson: formState.contactPerson.trim(),
      contactEmail: formState.contactEmail.trim() || undefined,
      contactPhone: formState.contactPhone.trim() || undefined,
      location: formState.location.trim(),
      manualQualityScore: manualQual,
      contractLeadTimeDays: leadDays,
      status: formState.status,
      isSyntheticDemo: false,
    };

    const res = validateSupplier(candidate, dataset.suppliers, editingId ?? undefined);
    if (!res.valid) {
      setFormErrors(res.errors);
      return;
    }

    if (editingId) {
      updateSupplier(editingId, candidate);
    } else {
      addSupplier(candidate);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Summary & Methodology Header */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Supplier Performance Scorecard Overview
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Weighted Composite = 40% On-Time Delivery + 30% Quality Acceptance + 20%
                PO Fulfilment + 10% Normalized Lead Time (Benchmark:{' '}
                {dataset.settings.benchmarkLeadTimeDays} days).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMethodology((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
            >
              <BookOpen className="h-3.5 w-3.5" />
              {showMethodology ? 'Hide Methodology' : 'Scoring Methodology'}
            </button>
          </div>

          {showMethodology && (
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 sm:grid-cols-2">
              <div>
                <div className="font-semibold text-slate-900">Weighting & Tiers</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>On-Time Delivery Rate (40%): Delivered ≤ Expected Date</li>
                  <li>
                    Quality Acceptance Rate (30%): Calculated from Goods Receipts where
                    inspections exist; otherwise falls back to manually entered QA rating
                    (clearly labeled).
                  </li>
                  <li>PO Fulfilment Rate (20%): Units Received / Units Ordered</li>
                  <li>
                    Lead-Time Performance (10%): Lower lead times score higher; meeting the{' '}
                    {dataset.settings.benchmarkLeadTimeDays}-day benchmark yields 80 pts,
                    faster scales up to 100, slower degrades linearly to 0 at 2.5×
                    benchmark.
                  </li>
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-900">Classification Bands</div>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between rounded bg-white px-2.5 py-1 border border-slate-200">
                    <span className="font-medium text-emerald-700">Excellent</span>
                    <span className="tabular-nums">90 – 100</span>
                  </div>
                  <div className="flex items-center justify-between rounded bg-white px-2.5 py-1 border border-slate-200">
                    <span className="font-medium text-blue-700">Good</span>
                    <span className="tabular-nums">75 – 89</span>
                  </div>
                  <div className="flex items-center justify-between rounded bg-white px-2.5 py-1 border border-slate-200">
                    <span className="font-medium text-amber-700">Average</span>
                    <span className="tabular-nums">60 – 74</span>
                  </div>
                  <div className="flex items-center justify-between rounded bg-white px-2.5 py-1 border border-slate-200">
                    <span className="font-medium text-rose-700">Poor</span>
                    <span className="tabular-nums">Below 60</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <div className="text-sm font-semibold text-amber-950">
                {underperformingCount} Underperforming Supplier
                {underperformingCount === 1 ? '' : 's'}
              </div>
              <p className="mt-1 text-xs text-amber-800">
                Vendors scoring below 75 overall, below 75% OTD, or below 90% quality
                acceptance require review.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnlyUnderperforming((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                onlyUnderperforming
                  ? 'bg-amber-700 text-white'
                  : 'border border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              }`}
            >
              {onlyUnderperforming ? 'Showing Underperforming Only' : 'Filter Underperforming'}
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[230px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier name, ID, contact, or city..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter supplier category"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as ProcurementCategory | 'All')
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="All">All Categories</option>
              {PROCUREMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter supplier tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as SupplierTier | 'All')}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="All">All Tiers</option>
              <option value="Excellent">Excellent (90–100)</option>
              <option value="Good">Good (75–89)</option>
              <option value="Average">Average (60–74)</option>
              <option value="Poor">Poor (&lt;60)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              disabled={comparedItems.length < 2}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare ({comparedItems.length})
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Supplier
            </button>
          </div>
        </div>
      </div>

      {/* Scorecard Table */}
      {filteredScorecards.length === 0 ? (
        <EmptyState
          title="No Suppliers Match Criteria"
          description="Adjust search or tier filters to view supplier scorecards."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-3 text-center">Compare</th>
                  <th className="px-3.5 py-3">Supplier</th>
                  <th className="px-3.5 py-3">Category & Contact</th>
                  <th className="px-3.5 py-3 text-right">POs</th>
                  <th className="px-3.5 py-3 text-right">Total Spend</th>
                  <th className="px-3.5 py-3 text-right">OTD (40%)</th>
                  <th className="px-3.5 py-3 text-right">Quality (30%)</th>
                  <th className="px-3.5 py-3 text-right">Fulfilment (20%)</th>
                  <th className="px-3.5 py-3 text-right">Lead Time (10%)</th>
                  <th className="px-3.5 py-3 text-right">Score</th>
                  <th className="px-3.5 py-3">Tier / Status</th>
                  <th className="px-3.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredScorecards.map((m) => (
                  <tr key={m.supplier.supplierId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select ${m.supplier.supplierName} for comparison`}
                        checked={compareIds.includes(m.supplier.supplierId)}
                        onChange={() => toggleCompare(m.supplier.supplierId)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900">
                        {m.supplier.supplierName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {m.supplier.supplierId} • {m.supplier.location}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-800">{m.supplier.category}</div>
                      <div className="text-[11px] text-slate-500">
                        {m.supplier.contactPerson}
                      </div>
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right font-medium text-slate-800">
                      {m.totalPurchaseOrders}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right font-semibold text-slate-900">
                      {formatCurrency(m.totalProcurementSpend, sym)}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right">
                      {formatPercent(m.onTimeDeliveryRate)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <div className="tabular-nums font-medium text-slate-800">
                        {formatPercent(m.qualityScoreUsed)}
                      </div>
                      <div
                        className={`text-[10px] ${
                          m.qualitySource === 'Goods Receipts (Calculated)'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {m.qualitySource === 'Goods Receipts (Calculated)'
                          ? 'Receipt Calc'
                          : m.qualitySource === 'Manual QA Entry'
                            ? 'Manual Entry'
                            : 'N/A'}
                      </div>
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right">
                      {formatPercent(m.fulfilmentRate)}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right">
                      {formatDays(m.averageLeadTimeDays)}
                    </td>
                    <td className="tabular-nums px-3.5 py-2.5 text-right font-bold text-slate-900">
                      {m.weightedPerformanceScore !== null
                        ? m.weightedPerformanceScore.toFixed(1)
                        : 'N/A'}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex flex-col gap-1">
                        <SupplierTierBadge tier={m.classification} />
                        <SupplierStatusBadge status={m.supplier.status} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedProfile(m)}
                          aria-label={`View profile for ${m.supplier.supplierName}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m.supplier)}
                          aria-label={`Edit ${m.supplier.supplierName}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Supplier Profile Modal */}
      <Modal
        open={selectedProfile !== null}
        onClose={() => setSelectedProfile(null)}
        title={selectedProfile?.supplier.supplierName ?? ''}
        subtitle={
          selectedProfile
            ? `${selectedProfile.supplier.supplierId} • ${selectedProfile.supplier.category} • ${selectedProfile.supplier.location}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedProfile && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-blue-600" />
                <div>
                  <div className="font-semibold text-slate-900">
                    Weighted Composite Score:{' '}
                    {selectedProfile.weightedPerformanceScore !== null
                      ? `${selectedProfile.weightedPerformanceScore.toFixed(1)} / 100`
                      : 'Insufficient Data'}
                  </div>
                  <div className="text-slate-500">
                    Quality Source: {selectedProfile.qualitySource} (Manual QA rating:{' '}
                    {selectedProfile.supplier.manualQualityScore ?? 'Not set'})
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <SupplierTierBadge tier={selectedProfile.classification} />
                <SupplierStatusBadge status={selectedProfile.supplier.status} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">On-Time Delivery (40%)</div>
                <div className="mt-1 tabular-nums text-base font-semibold text-slate-900">
                  {formatPercent(selectedProfile.onTimeDeliveryRate)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">Quality Acceptance (30%)</div>
                <div className="mt-1 tabular-nums text-base font-semibold text-slate-900">
                  {formatPercent(selectedProfile.qualityScoreUsed)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">PO Fulfilment (20%)</div>
                <div className="mt-1 tabular-nums text-base font-semibold text-slate-900">
                  {formatPercent(selectedProfile.fulfilmentRate)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-500">Lead Time Norm (10%)</div>
                <div className="mt-1 tabular-nums text-base font-semibold text-slate-900">
                  {selectedProfile.leadTimeScore !== null
                    ? `${selectedProfile.leadTimeScore.toFixed(1)} pts`
                    : 'N/A'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Avg {formatDays(selectedProfile.averageLeadTimeDays)}
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-semibold text-slate-800">Recent Purchase Orders</h3>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-left text-[11px] text-slate-600">
                    <tr>
                      <th className="px-3 py-2">PO #</th>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Order Date</th>
                      <th className="px-3 py-2 text-right">Value</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrichedOrders
                      .filter(
                        (po) => po.supplierId === selectedProfile.supplier.supplierId
                      )
                      .slice(0, 12)
                      .map((po) => (
                        <tr key={po.poNumber}>
                          <td className="px-3 py-1.5 font-medium">{po.poNumber}</td>
                          <td className="px-3 py-1.5 text-slate-600">
                            {po.itemDescription}
                          </td>
                          <td className="px-3 py-1.5 text-slate-600">{po.orderDate}</td>
                          <td className="tabular-nums px-3 py-1.5 text-right font-medium">
                            {formatCurrency(po.totalOrderValue, sym)}
                          </td>
                          <td className="px-3 py-1.5">{po.delivery.deliveryStatus}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Compare Suppliers Modal */}
      <Modal
        open={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        title="Side-by-Side Supplier Comparison"
        subtitle={`Comparing ${comparedItems.length} selected suppliers across weighted KPI dimensions`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparedItems.map((c) => ({
                  name: c.supplier.supplierName,
                  OTD: c.onTimeDeliveryRate ?? 0,
                  Quality: c.qualityScoreUsed ?? 0,
                  Fulfilment: c.fulfilmentRate ?? 0,
                  Score: c.weightedPerformanceScore ?? 0,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="OTD" fill="#2563eb" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Quality" fill="#10b981" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Fulfilment" fill="#6366f1" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="Score" name="Weighted Score" fill="#0f172a" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Metric</th>
                  {comparedItems.map((c) => (
                    <th key={c.supplier.supplierId} className="px-3 py-2">
                      {c.supplier.supplierName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2 font-medium">Weighted Score</td>
                  {comparedItems.map((c) => (
                    <td key={c.supplier.supplierId} className="tabular-nums px-3 py-2 font-bold">
                      {c.weightedPerformanceScore?.toFixed(1) ?? 'N/A'} ({c.classification})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">Total Spend</td>
                  {comparedItems.map((c) => (
                    <td key={c.supplier.supplierId} className="tabular-nums px-3 py-2">
                      {formatCurrency(c.totalProcurementSpend, sym)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">On-Time Delivery</td>
                  {comparedItems.map((c) => (
                    <td key={c.supplier.supplierId} className="tabular-nums px-3 py-2">
                      {formatPercent(c.onTimeDeliveryRate)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">Quality Score</td>
                  {comparedItems.map((c) => (
                    <td key={c.supplier.supplierId} className="tabular-nums px-3 py-2">
                      {formatPercent(c.qualityScoreUsed)} ({c.qualitySource})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">Average Lead Time</td>
                  {comparedItems.map((c) => (
                    <td key={c.supplier.supplierId} className="tabular-nums px-3 py-2">
                      {formatDays(c.averageLeadTimeDays)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Add / Edit Supplier Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? `Edit Supplier ${editingId}` : 'Add New Supplier'}
        subtitle="Manual QA score is only used if no Goods Receipt inspections exist."
        maxWidthClass="max-w-2xl"
      >
        {formState && (
          <form onSubmit={handleSaveSupplier} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Supplier ID *
                </label>
                <input
                  type="text"
                  value={formState.supplierId}
                  onChange={(e) =>
                    setFormState({ ...formState, supplierId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.supplierId && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.supplierId}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Supplier Name *
                </label>
                <input
                  type="text"
                  value={formState.supplierName}
                  onChange={(e) =>
                    setFormState({ ...formState, supplierName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.supplierName && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.supplierName}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Category *
                </label>
                <select
                  value={formState.category}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      category: e.target.value as ProcurementCategory,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {PROCUREMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Supplier Status *
                </label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      status: e.target.value as SupplierStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="On Probation">On Probation</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Contact Person *
                </label>
                <input
                  type="text"
                  value={formState.contactPerson}
                  onChange={(e) =>
                    setFormState({ ...formState, contactPerson: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.contactPerson && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.contactPerson}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Location *
                </label>
                <input
                  type="text"
                  value={formState.location}
                  onChange={(e) =>
                    setFormState({ ...formState, location: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.location && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.location}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Manual QA Score (0–100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formState.manualQualityScore}
                  onChange={(e) =>
                    setFormState({ ...formState, manualQualityScore: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.manualQualityScore && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.manualQualityScore}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Contract Lead Time (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={formState.contractLeadTimeDays}
                  onChange={(e) =>
                    setFormState({ ...formState, contractLeadTimeDays: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.contractLeadTimeDays && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.contractLeadTimeDays}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                {editingId ? 'Save Changes' : 'Add Supplier'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
