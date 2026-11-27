import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useProcurement } from '../context/ProcurementContext';
import {
  downloadTextFile,
  exportRowsToCsv,
  parseAndValidateCsv,
  REQUIRED_COLUMNS,
  SAMPLE_CSV_TEMPLATES,
} from '../engine/csvService';
import { todayISO } from '../engine/dateUtils';
import {
  aggregateSpendByCategory,
  aggregateSpendBySupplier,
} from '../engine/spendAnalytics';
import { CsvImportPreview, ImportEntityType } from '../types/procurement';

const ENTITY_LABELS: Record<ImportEntityType, string> = {
  purchaseOrders: 'Purchase Orders',
  suppliers: 'Suppliers',
  goodsReceipts: 'Goods Receipts',
  requisitions: 'Requisitions',
};

export const ImportDataPage: React.FC = () => {
  const {
    dataset,
    enrichedOrders,
    supplierScorecards,
    importEntities,
    resetDemoData,
    pushToast,
  } = useProcurement();

  const [selectedEntity, setSelectedEntity] =
    useState<ImportEntityType>('purchaseOrders');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [preview, setPreview] = useState<CsvImportPreview<any> | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseAndValidateCsv(
        text,
        file.name,
        selectedEntity,
        importMode === 'replace' ? [] : dataset.purchaseOrders,
        importMode === 'replace' ? [] : dataset.suppliers
      );
      setPreview(result);
    } catch {
      pushToast('error', 'Failed to read selected CSV file.');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = () => {
    if (!preview || preview.validRows.length === 0) return;
    importEntities(preview.entityType, preview.validRows, importMode);
    setPreview(null);
  };

  const handleCancelImport = () => {
    setPreview(null);
  };

  const exportPurchaseOrders = () => {
    exportRowsToCsv(
      enrichedOrders.map((po) => ({
        poNumber: po.poNumber,
        requisitionNumber: po.requisitionNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        category: po.category,
        itemCode: po.itemCode ?? '',
        itemDescription: po.itemDescription,
        unitOfMeasure: po.unitOfMeasure ?? 'unit',
        orderQuantity: po.orderQuantity,
        unitPrice: po.unitPrice,
        baselineUnitPrice: po.baselineUnitPrice ?? '',
        totalOrderValue: po.totalOrderValue,
        orderDate: po.orderDate,
        requisitionDate: po.requisitionDate ?? '',
        poApprovalDate: po.poApprovalDate ?? '',
        expectedDeliveryDate: po.expectedDeliveryDate,
        actualDeliveryDate: po.actualDeliveryDate ?? '',
        quantityReceived: po.effectiveQuantityReceived,
        poStatus: po.poStatus,
        paymentStatus: po.paymentStatus,
        deliveryStatus: po.delivery.deliveryStatus,
      })),
      `purchase_orders_export_${todayISO()}.csv`
    );
  };

  const exportSuppliers = () => {
    exportRowsToCsv(
      dataset.suppliers,
      `suppliers_export_${todayISO()}.csv`
    );
  };

  const exportSpendReport = () => {
    const byCategory = aggregateSpendByCategory(enrichedOrders);
    const bySupplier = aggregateSpendBySupplier(enrichedOrders);
    const rows = [
      ...byCategory.map((c) => ({
        section: 'Category',
        name: c.category,
        orderCount: c.orderCount,
        totalSpend: c.spend,
        sharePct: c.sharePct,
      })),
      ...bySupplier.map((s) => ({
        section: 'Supplier',
        name: s.supplierName,
        orderCount: s.orderCount,
        totalSpend: s.spend,
        sharePct: s.sharePct,
      })),
    ];
    exportRowsToCsv(rows, `procurement_spend_report_${todayISO()}.csv`);
  };

  const exportSupplierPerformance = () => {
    exportRowsToCsv(
      supplierScorecards.map((s) => ({
        supplierId: s.supplier.supplierId,
        supplierName: s.supplier.supplierName,
        category: s.supplier.category,
        status: s.supplier.status,
        totalOrders: s.totalPurchaseOrders,
        totalSpend: s.totalProcurementSpend,
        onTimeDeliveryRate: s.onTimeDeliveryRate ?? '',
        qualityScoreUsed: s.qualityScoreUsed ?? '',
        qualitySource: s.qualitySource,
        fulfilmentRate: s.fulfilmentRate ?? '',
        averageLeadTimeDays: s.averageLeadTimeDays ?? '',
        weightedPerformanceScore: s.weightedPerformanceScore ?? '',
        classification: s.classification,
      })),
      `supplier_performance_report_${todayISO()}.csv`
    );
  };

  return (
    <div className="space-y-6">
      {/* CSV Upload Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              CSV Data Import & Schema Validation
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload CSV files for Purchase Orders, Suppliers, Goods Receipts, or Requisitions.
              Headers, required columns, dates, negative numbers, and duplicate PO numbers are
              validated prior to importing.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              1. Dataset Type
            </label>
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value as ImportEntityType);
                setPreview(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {(Object.keys(ENTITY_LABELS) as ImportEntityType[]).map((key) => (
                <option key={key} value={key}>
                  {ENTITY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              2. Import Mode
            </label>
            <select
              value={importMode}
              onChange={(e) => {
                setImportMode(e.target.value as 'append' | 'replace');
                setPreview(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="append">Append to Existing Records</option>
              <option value="replace">Replace Existing Records</option>
            </select>
          </div>

          <div className="flex items-end">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelected}
              className="hidden"
              id="csv-upload-input"
            />
            <label
              htmlFor="csv-upload-input"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Upload className="h-4 w-4" />
              Select {ENTITY_LABELS[selectedEntity]} CSV
            </label>
          </div>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="font-semibold text-slate-700">
            Required Columns for {ENTITY_LABELS[selectedEntity]}:
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-600">
            {REQUIRED_COLUMNS[selectedEntity].join(', ')}
          </p>
        </div>

        {/* Sample CSV Templates */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-slate-700">
            Download Sample CSV Templates:
          </div>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ENTITY_LABELS) as ImportEntityType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() =>
                  downloadTextFile(
                    SAMPLE_CSV_TEMPLATES[key],
                    `${key}_template.csv`,
                    'text/csv;charset=utf-8;'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                {ENTITY_LABELS[key]} Template
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Preview & Validation Feedback */}
      {preview && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Import Preview: {preview.fileName} ({ENTITY_LABELS[preview.entityType]})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Total parsed rows: {preview.totalRows} • Valid rows ready:{' '}
                <span className="font-semibold text-emerald-700">
                  {preview.validRows.length}
                </span>{' '}
                • Errors:{' '}
                <span className="font-semibold text-rose-700">
                  {preview.errors.length}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelImport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Import
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={preview.validRows.length === 0 || preview.missingHeaders.length > 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm Import ({preview.validRows.length} rows)
              </button>
            </div>
          </div>

          {preview.errors.length > 0 && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-rose-800">
                <AlertCircle className="h-4 w-4" />
                <span>Validation Issues Found ({preview.errors.length})</span>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 text-xs text-rose-700">
                {preview.errors.map((err, i) => (
                  <div key={i}>
                    Row {err.rowNumber} [{err.field}]: {err.message}
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.previewSample.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Preview (first {preview.previewSample.length} raw CSV rows):
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      {preview.headers.slice(0, 8).map((h) => (
                        <th key={h} className="px-3 py-2">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.previewSample.map((row, idx) => (
                      <tr key={idx}>
                        {preview.headers.slice(0, 8).map((h) => (
                          <td key={h} className="whitespace-nowrap px-3 py-1.5 text-slate-700">
                            {row[h] ?? ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Export Center */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-blue-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Data Export Center (CSV)
            </h2>
            <p className="text-xs text-slate-500">
              Export live application tables and analytical datasets
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={exportPurchaseOrders}
            className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
          >
            <span className="text-xs font-semibold text-slate-900">Purchase Orders CSV</span>
            <span className="mt-1 text-[11px] text-slate-500">
              {dataset.purchaseOrders.length} POs with delivery status
            </span>
          </button>

          <button
            type="button"
            onClick={exportSuppliers}
            className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
          >
            <span className="text-xs font-semibold text-slate-900">Supplier Directory CSV</span>
            <span className="mt-1 text-[11px] text-slate-500">
              {dataset.suppliers.length} suppliers & QA metadata
            </span>
          </button>

          <button
            type="button"
            onClick={exportSpendReport}
            className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
          >
            <span className="text-xs font-semibold text-slate-900">
              Procurement Spend Report
            </span>
            <span className="mt-1 text-[11px] text-slate-500">
              Category & supplier expenditure breakdown
            </span>
          </button>

          <button
            type="button"
            onClick={exportSupplierPerformance}
            className="flex flex-col items-start rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
          >
            <span className="text-xs font-semibold text-slate-900">
              Supplier Performance Report
            </span>
            <span className="mt-1 text-[11px] text-slate-500">
              Weighted scorecards, OTD, quality & lead time
            </span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setPreview(null);
          setConfirmResetOpen(false);
        }}
        title="Reset Synthetic Demonstration Data"
        message="This will clear any custom edits or CSV imports stored in your browser and restore the default 24 suppliers, 186 purchase orders, requisitions, and goods receipts."
        confirmLabel="Reset Demo Data"
      />
    </div>
  );
};
