import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/StateFeedback';
import {
  DeliveryStatusBadge,
  PaymentStatusBadge,
  PoStatusBadge,
} from '../components/common/StatusBadge';
import { useProcurement } from '../context/ProcurementContext';
import { exportRowsToCsv } from '../engine/csvService';
import { formatShortDate, isDateWithinRange, todayISO } from '../engine/dateUtils';
import { formatCurrency, roundTo } from '../engine/formatters';
import { validatePurchaseOrder } from '../engine/validation';
import {
  EnrichedPurchaseOrder,
  PAYMENT_STATUSES,
  PaymentStatus,
  PO_STATUSES,
  POStatus,
  PROCUREMENT_CATEGORIES,
  ProcurementCategory,
  PurchaseOrder,
} from '../types/procurement';

type SortField =
  | 'poNumber'
  | 'supplierName'
  | 'category'
  | 'totalOrderValue'
  | 'orderDate'
  | 'expectedDeliveryDate'
  | 'poStatus';

interface PoFormState {
  poNumber: string;
  requisitionNumber: string;
  supplierId: string;
  supplierName: string;
  category: ProcurementCategory;
  itemCode: string;
  itemDescription: string;
  unitOfMeasure: string;
  orderQuantity: string;
  unitPrice: string;
  baselineUnitPrice: string;
  orderDate: string;
  requisitionDate: string;
  poApprovalDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate: string;
  quantityReceived: string;
  poStatus: POStatus;
  paymentStatus: PaymentStatus;
  notes: string;
}

export const PurchaseOrdersPage: React.FC = () => {
  const {
    dataset,
    enrichedOrders,
    addPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
  } = useProcurement();

  const sym = dataset.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<POStatus | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<ProcurementCategory | 'All'>('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortField, setSortField] = useState<SortField>('orderDate');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPoNumber, setEditingPoNumber] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formState, setFormState] = useState<PoFormState | null>(null);

  const [detailPo, setDetailPo] = useState<EnrichedPurchaseOrder | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedOrders
      .filter((po) => {
        if (q) {
          const hit =
            po.poNumber.toLowerCase().includes(q) ||
            po.supplierName.toLowerCase().includes(q) ||
            po.supplierId.toLowerCase().includes(q) ||
            po.itemDescription.toLowerCase().includes(q) ||
            po.requisitionNumber.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (supplierFilter !== 'All' && po.supplierId !== supplierFilter) return false;
        if (statusFilter !== 'All' && po.poStatus !== statusFilter) return false;
        if (categoryFilter !== 'All' && po.category !== categoryFilter) return false;
        if ((startDate || endDate) && !isDateWithinRange(po.orderDate, startDate, endDate)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'totalOrderValue') {
          cmp = a.totalOrderValue - b.totalOrderValue;
        } else {
          cmp = String(a[sortField]).localeCompare(String(b[sortField]));
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [
    enrichedOrders,
    search,
    supplierFilter,
    statusFilter,
    categoryFilter,
    startDate,
    endDate,
    sortField,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedOrders = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const openCreateModal = () => {
    const firstSup = dataset.suppliers[0];
    const nextIdx = dataset.purchaseOrders.length + 101;
    const today = todayISO();
    setEditingPoNumber(null);
    setFormErrors({});
    setFormState({
      poNumber: `PO-${today.slice(0, 4)}-${nextIdx}`,
      requisitionNumber: `REQ-${today.slice(0, 4)}-${nextIdx}`,
      supplierId: firstSup?.supplierId ?? '',
      supplierName: firstSup?.supplierName ?? '',
      category: firstSup?.category ?? 'Raw Materials',
      itemCode: '',
      itemDescription: '',
      unitOfMeasure: 'unit',
      orderQuantity: '10',
      unitPrice: '100',
      baselineUnitPrice: '',
      orderDate: today,
      requisitionDate: '',
      poApprovalDate: '',
      expectedDeliveryDate: today,
      actualDeliveryDate: '',
      quantityReceived: '',
      poStatus: 'Pending',
      paymentStatus: 'Unpaid',
      notes: '',
    });
    setFormModalOpen(true);
  };

  const openEditModal = (po: EnrichedPurchaseOrder) => {
    setEditingPoNumber(po.poNumber);
    setFormErrors({});
    setFormState({
      poNumber: po.poNumber,
      requisitionNumber: po.requisitionNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      category: po.category,
      itemCode: po.itemCode ?? '',
      itemDescription: po.itemDescription,
      unitOfMeasure: po.unitOfMeasure ?? 'unit',
      orderQuantity: String(po.orderQuantity),
      unitPrice: String(po.unitPrice),
      baselineUnitPrice:
        po.baselineUnitPrice !== null && po.baselineUnitPrice !== undefined
          ? String(po.baselineUnitPrice)
          : '',
      orderDate: po.orderDate,
      requisitionDate: po.requisitionDate ?? '',
      poApprovalDate: po.poApprovalDate ?? '',
      expectedDeliveryDate: po.expectedDeliveryDate,
      actualDeliveryDate: po.actualDeliveryDate ?? '',
      quantityReceived:
        po.quantityReceived !== null && po.quantityReceived !== undefined
          ? String(po.quantityReceived)
          : '',
      poStatus: po.poStatus,
      paymentStatus: po.paymentStatus,
      notes: po.notes ?? '',
    });
    setFormModalOpen(true);
  };

  const handleSavePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;

    const qty = Number(formState.orderQuantity);
    const price = Number(formState.unitPrice);
    const baseline =
      formState.baselineUnitPrice.trim() === '' ? null : Number(formState.baselineUnitPrice);
    const qtyRec =
      formState.quantityReceived.trim() === '' ? null : Number(formState.quantityReceived);

    const candidate: PurchaseOrder = {
      poNumber: formState.poNumber.trim(),
      requisitionNumber: formState.requisitionNumber.trim(),
      supplierId: formState.supplierId.trim(),
      supplierName: formState.supplierName.trim(),
      category: formState.category,
      itemCode: formState.itemCode.trim() || undefined,
      itemDescription: formState.itemDescription.trim(),
      unitOfMeasure: formState.unitOfMeasure.trim() || 'unit',
      orderQuantity: qty,
      unitPrice: price,
      baselineUnitPrice: baseline,
      totalOrderValue:
        Number.isFinite(qty) && Number.isFinite(price) ? roundTo(qty * price, 2) : 0,
      orderDate: formState.orderDate,
      requisitionDate: formState.requisitionDate.trim() || null,
      poApprovalDate: formState.poApprovalDate.trim() || null,
      expectedDeliveryDate: formState.expectedDeliveryDate,
      actualDeliveryDate: formState.actualDeliveryDate.trim() || null,
      quantityReceived: qtyRec,
      poStatus: formState.poStatus,
      paymentStatus: formState.paymentStatus,
      notes: formState.notes.trim() || undefined,
      isSyntheticDemo: false,
    };

    const result = validatePurchaseOrder(
      candidate,
      dataset.purchaseOrders,
      editingPoNumber ?? undefined
    );
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }

    if (editingPoNumber) {
      updatePurchaseOrder(editingPoNumber, candidate);
    } else {
      addPurchaseOrder(candidate);
    }
    setFormModalOpen(false);
  };

  const handleExportFiltered = () => {
    const rows = filtered.map((po) => ({
      poNumber: po.poNumber,
      requisitionNumber: po.requisitionNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      category: po.category,
      itemDescription: po.itemDescription,
      orderQuantity: po.orderQuantity,
      unitPrice: po.unitPrice,
      totalOrderValue: po.totalOrderValue,
      orderDate: po.orderDate,
      expectedDeliveryDate: po.expectedDeliveryDate,
      actualDeliveryDate: po.actualDeliveryDate ?? '',
      poStatus: po.poStatus,
      paymentStatus: po.paymentStatus,
      deliveryStatus: po.delivery.deliveryStatus,
      delayOrOverdueDays: po.delivery.delayDays ?? 0,
    }));
    exportRowsToCsv(rows, `purchase_orders_filtered_${todayISO()}.csv`);
  };

  const liveOrderTotal = useMemo(() => {
    if (!formState) return 0;
    const q = Number(formState.orderQuantity);
    const p = Number(formState.unitPrice);
    if (!Number.isFinite(q) || !Number.isFinite(p) || q < 0 || p < 0) return 0;
    return roundTo(q * p, 2);
  }, [formState]);

  return (
    <div className="space-y-5">
      {/* Controls & Search */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search PO number, supplier, requisition, or item..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportFiltered}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered CSV ({filtered.length})
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Purchase Order
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter by supplier"
            value={supplierFilter}
            onChange={(e) => {
              setSupplierFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          >
            <option value="All">All Suppliers</option>
            {[...dataset.suppliers]
              .sort((a, b) => a.supplierName.localeCompare(b.supplierName))
              .map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierName}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as POStatus | 'All');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          >
            <option value="All">All Statuses</option>
            {PO_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as ProcurementCategory | 'All');
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          >
            <option value="All">All Categories</option>
            {PROCUREMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Order date from"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          />

          <input
            type="date"
            aria-label="Order date to"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
          />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No Purchase Orders Found"
          description="No records matched your search or filters. Clear your search terms or create a new purchase order."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('poNumber')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      PO / Req # <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('supplierName')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Supplier <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Category & Item <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3 text-right">Qty × Price</th>
                  <th className="px-3.5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalOrderValue')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Total Value <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('orderDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Dates <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('poStatus')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      PO Status <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-3.5 py-3">Payment</th>
                  <th className="px-3.5 py-3">Delivery Status</th>
                  <th className="px-3.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {pagedOrders.map((po) => (
                  <tr key={po.poNumber} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <div className="font-semibold text-slate-900">{po.poNumber}</div>
                      <div className="text-[11px] text-slate-500">
                        {po.requisitionNumber || 'No Requisition'}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-900">{po.supplierName}</div>
                      <div className="text-[11px] text-slate-500">{po.supplierId}</div>
                    </td>
                    <td className="max-w-[220px] px-3.5 py-2.5">
                      <div className="font-medium text-slate-800">{po.category}</div>
                      <div className="truncate text-[11px] text-slate-500" title={po.itemDescription}>
                        {po.itemDescription}
                      </div>
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 text-right text-slate-600">
                      {po.orderQuantity.toLocaleString()} × {formatCurrency(po.unitPrice, sym)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-3.5 py-2.5 text-right font-semibold text-slate-900">
                      {formatCurrency(po.totalOrderValue, sym)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-[11px] text-slate-600">
                      <div>Ord: {po.orderDate}</div>
                      <div>Exp: {po.expectedDeliveryDate}</div>
                      <div>Act: {po.actualDeliveryDate ?? '—'}</div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <PoStatusBadge status={po.poStatus} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <PaymentStatusBadge status={po.paymentStatus} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <DeliveryStatusBadge
                        status={po.delivery.deliveryStatus}
                        days={po.delivery.delayDays}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailPo(po)}
                          aria-label={`View ${po.poNumber}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(po)}
                          aria-label={`Edit ${po.poNumber}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(po.poNumber)}
                          aria-label={`Delete ${po.poNumber}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} purchase
              orders
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-2 tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit PO Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingPoNumber ? `Edit Purchase Order ${editingPoNumber}` : 'Create Purchase Order'}
        subtitle="Total order value and delivery delay metrics update automatically."
        maxWidthClass="max-w-3xl"
      >
        {formState && (
          <form onSubmit={handleSavePo} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  PO Number *
                </label>
                <input
                  type="text"
                  value={formState.poNumber}
                  onChange={(e) =>
                    setFormState({ ...formState, poNumber: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.poNumber && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.poNumber}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Requisition Number
                </label>
                <input
                  type="text"
                  value={formState.requisitionNumber}
                  onChange={(e) =>
                    setFormState({ ...formState, requisitionNumber: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Supplier *
                </label>
                <select
                  value={formState.supplierId}
                  onChange={(e) => {
                    const sup = dataset.suppliers.find(
                      (s) => s.supplierId === e.target.value
                    );
                    setFormState({
                      ...formState,
                      supplierId: e.target.value,
                      supplierName: sup?.supplierName ?? '',
                      category: sup?.category ?? formState.category,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {dataset.suppliers.map((s) => (
                    <option key={s.supplierId} value={s.supplierId}>
                      {s.supplierName} ({s.supplierId})
                    </option>
                  ))}
                </select>
                {formErrors.supplierId && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.supplierId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Item Description *
                </label>
                <input
                  type="text"
                  value={formState.itemDescription}
                  onChange={(e) =>
                    setFormState({ ...formState, itemDescription: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.itemDescription && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.itemDescription}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Order Quantity *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={formState.orderQuantity}
                  onChange={(e) =>
                    setFormState({ ...formState, orderQuantity: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
                />
                {formErrors.orderQuantity && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.orderQuantity}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Unit Price ({sym}) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formState.unitPrice}
                  onChange={(e) =>
                    setFormState({ ...formState, unitPrice: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
                />
                {formErrors.unitPrice && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.unitPrice}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Baseline Unit Price (Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Optional"
                  value={formState.baselineUnitPrice}
                  onChange={(e) =>
                    setFormState({ ...formState, baselineUnitPrice: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
                />
                {formErrors.baselineUnitPrice && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.baselineUnitPrice}</p>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Calculated Total Value
                </div>
                <div className="tabular-nums text-sm font-semibold text-slate-900">
                  {formatCurrency(liveOrderTotal, sym)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Order Date *
                </label>
                <input
                  type="date"
                  value={formState.orderDate}
                  onChange={(e) =>
                    setFormState({ ...formState, orderDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.orderDate && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.orderDate}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Expected Delivery Date *
                </label>
                <input
                  type="date"
                  value={formState.expectedDeliveryDate}
                  onChange={(e) =>
                    setFormState({ ...formState, expectedDeliveryDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.expectedDeliveryDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.expectedDeliveryDate}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Actual Delivery Date
                </label>
                <input
                  type="date"
                  value={formState.actualDeliveryDate}
                  onChange={(e) =>
                    setFormState({ ...formState, actualDeliveryDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.actualDeliveryDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.actualDeliveryDate}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  PO Status *
                </label>
                <select
                  value={formState.poStatus}
                  onChange={(e) =>
                    setFormState({ ...formState, poStatus: e.target.value as POStatus })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {PO_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Payment Status *
                </label>
                <select
                  value={formState.paymentStatus}
                  onChange={(e) =>
                    setFormState({
                      ...formState,
                      paymentStatus: e.target.value as PaymentStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Qty Received
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Optional"
                  value={formState.quantityReceived}
                  onChange={(e) =>
                    setFormState({ ...formState, quantityReceived: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.quantityReceived && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.quantityReceived}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Req Date (Cycle Time)
                </label>
                <input
                  type="date"
                  value={formState.requisitionDate}
                  onChange={(e) =>
                    setFormState({ ...formState, requisitionDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  PO Approval Date
                </label>
                <input
                  type="date"
                  value={formState.poApprovalDate}
                  onChange={(e) =>
                    setFormState({ ...formState, poApprovalDate: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                {formErrors.poApprovalDate && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.poApprovalDate}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={formState.notes}
                  onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                {editingPoNumber ? 'Save Changes' : 'Create Purchase Order'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* PO Detail Modal */}
      <Modal
        open={detailPo !== null}
        onClose={() => setDetailPo(null)}
        title={detailPo ? `Purchase Order ${detailPo.poNumber}` : ''}
        subtitle={detailPo ? `${detailPo.supplierName} (${detailPo.supplierId})` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {detailPo && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <PoStatusBadge status={detailPo.poStatus} />
              <PaymentStatusBadge status={detailPo.paymentStatus} />
              <DeliveryStatusBadge
                status={detailPo.delivery.deliveryStatus}
                days={detailPo.delivery.delayDays}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-500">Item Description</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {detailPo.itemDescription}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Category</div>
                <div className="mt-0.5 font-medium text-slate-900">{detailPo.category}</div>
              </div>
              <div>
                <div className="text-slate-500">Requisition #</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {detailPo.requisitionNumber || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Order Qty / Received</div>
                <div className="mt-0.5 tabular-nums font-medium text-slate-900">
                  {detailPo.orderQuantity.toLocaleString()} /{' '}
                  {detailPo.effectiveQuantityReceived.toLocaleString()}{' '}
                  {detailPo.unitOfMeasure ?? 'units'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Unit Price</div>
                <div className="mt-0.5 tabular-nums font-medium text-slate-900">
                  {formatCurrency(detailPo.unitPrice, sym)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Total Order Value</div>
                <div className="mt-0.5 tabular-nums font-semibold text-slate-900">
                  {formatCurrency(detailPo.totalOrderValue, sym)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Order Date</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatShortDate(detailPo.orderDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Expected Delivery</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatShortDate(detailPo.expectedDeliveryDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Actual Delivery</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {formatShortDate(detailPo.actualDeliveryDate)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Lead Time</div>
                <div className="mt-0.5 tabular-nums font-medium text-slate-900">
                  {detailPo.delivery.leadTimeDays !== null
                    ? `${detailPo.delivery.leadTimeDays} days`
                    : 'Pending completion'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Cycle Time</div>
                <div className="mt-0.5 tabular-nums font-medium text-slate-900">
                  {detailPo.delivery.cycleTimeDays !== null
                    ? `${detailPo.delivery.cycleTimeDays} days`
                    : 'Not tracked'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Baseline Savings</div>
                <div className="mt-0.5 tabular-nums font-medium text-slate-900">
                  {detailPo.realizedSavings !== null
                    ? formatCurrency(detailPo.realizedSavings, sym)
                    : 'No baseline price'}
                </div>
              </div>
            </div>

            {detailPo.notes && (
              <div className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Notes:</span> {detailPo.notes}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deletePurchaseOrder(deleteTarget);
          setDeleteTarget(null);
        }}
        title="Delete Purchase Order"
        message={`Are you sure you want to permanently delete purchase order ${deleteTarget}? Any linked goods receipts for this PO will also be removed.`}
        confirmLabel="Delete PO"
      />
    </div>
  );
};
