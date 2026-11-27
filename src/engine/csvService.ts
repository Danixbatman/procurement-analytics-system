import Papa from 'papaparse';
import {
  CsvImportPreview,
  GoodsReceipt,
  ImportEntityType,
  ImportRowError,
  PO_STATUSES,
  PAYMENT_STATUSES,
  PROCUREMENT_CATEGORIES,
  PurchaseOrder,
  Requisition,
  Supplier,
} from '../types/procurement';
import { isValidISODate } from './dateUtils';
import { roundTo } from './formatters';
import {
  validateGoodsReceipt,
  validatePurchaseOrder,
  validateRequisition,
  validateSupplier,
} from './validation';

export const REQUIRED_COLUMNS: Record<ImportEntityType, string[]> = {
  purchaseOrders: [
    'poNumber',
    'supplierId',
    'supplierName',
    'category',
    'itemDescription',
    'orderQuantity',
    'unitPrice',
    'orderDate',
    'expectedDeliveryDate',
    'poStatus',
    'paymentStatus',
  ],
  suppliers: [
    'supplierId',
    'supplierName',
    'category',
    'contactPerson',
    'location',
    'status',
  ],
  goodsReceipts: [
    'receiptId',
    'poNumber',
    'supplierId',
    'receiptDate',
    'quantityReceived',
    'quantityAccepted',
    'quantityRejected',
    'inspectionStatus',
  ],
  requisitions: [
    'requisitionNumber',
    'requisitionDate',
    'department',
    'requestedBy',
    'category',
    'itemDescription',
    'estimatedBudget',
    'status',
  ],
};

function toOptionalNum(val: string | undefined): number | null {
  if (val === undefined || val === null || val.trim() === '') return null;
  const num = Number(val.trim());
  return Number.isFinite(num) ? num : NaN;
}

function toOptionalStr(val: string | undefined): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
}

export function parseAndValidateCsv(
  csvText: string,
  fileName: string,
  entityType: ImportEntityType,
  existingPOs: PurchaseOrder[],
  existingSuppliers: Supplier[]
): CsvImportPreview<PurchaseOrder | Supplier | GoodsReceipt | Requisition> {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const headers = parsed.meta.fields ?? [];
  const required = REQUIRED_COLUMNS[entityType];
  const missingHeaders = required.filter((col) => !headers.includes(col));

  const errors: ImportRowError[] = [];
  const duplicateIds: string[] = [];
  const validRows: (PurchaseOrder | Supplier | GoodsReceipt | Requisition)[] = [];

  if (parsed.errors.length > 0) {
    for (const err of parsed.errors) {
      errors.push({
        rowNumber: (err.row ?? 0) + 2,
        field: 'CSV',
        message: err.message,
      });
    }
  }

  if (missingHeaders.length > 0) {
    return {
      entityType,
      fileName,
      headers,
      missingHeaders,
      totalRows: parsed.data.length,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          field: 'Headers',
          message: `Missing required columns: ${missingHeaders.join(', ')}`,
        },
        ...errors,
      ],
      duplicateIds: [],
      previewSample: parsed.data.slice(0, 10),
    };
  }

  const seenIds = new Set<string>();
  const existingPoSet = new Set(existingPOs.map((p) => p.poNumber.toLowerCase()));
  const existingSupplierSet = new Set(existingSuppliers.map((s) => s.supplierId.toLowerCase()));

  parsed.data.forEach((row, index) => {
    const rowNumber = index + 2;

    if (entityType === 'purchaseOrders') {
      const poNumber = (row.poNumber ?? '').trim();
      if (poNumber) {
        const lower = poNumber.toLowerCase();
        if (seenIds.has(lower) || existingPoSet.has(lower)) {
          duplicateIds.push(poNumber);
          errors.push({
            rowNumber,
            field: 'poNumber',
            message: seenIds.has(lower)
              ? `Duplicate PO Number "${poNumber}" inside CSV file.`
              : `PO Number "${poNumber}" already exists in current dataset.`,
          });
          return;
        }
        seenIds.add(lower);
      }

      const qty = Number((row.orderQuantity ?? '').trim());
      const unitPrice = Number((row.unitPrice ?? '').trim());
      const baseline = toOptionalNum(row.baselineUnitPrice);
      const qtyReceived = toOptionalNum(row.quantityReceived);

      if (baseline !== null && Number.isNaN(baseline)) {
        errors.push({ rowNumber, field: 'baselineUnitPrice', message: 'Invalid numeric baselineUnitPrice.' });
        return;
      }
      if (qtyReceived !== null && Number.isNaN(qtyReceived)) {
        errors.push({ rowNumber, field: 'quantityReceived', message: 'Invalid numeric quantityReceived.' });
        return;
      }

      const po: PurchaseOrder = {
        poNumber,
        requisitionNumber: (row.requisitionNumber ?? '').trim(),
        supplierId: (row.supplierId ?? '').trim(),
        supplierName: (row.supplierName ?? '').trim(),
        category: row.category?.trim() as PurchaseOrder['category'],
        itemCode: row.itemCode?.trim() || undefined,
        itemDescription: (row.itemDescription ?? '').trim(),
        unitOfMeasure: row.unitOfMeasure?.trim() || 'unit',
        orderQuantity: qty,
        unitPrice,
        baselineUnitPrice: baseline,
        totalOrderValue:
          Number.isFinite(qty) && Number.isFinite(unitPrice) ? roundTo(qty * unitPrice, 2) : 0,
        orderDate: (row.orderDate ?? '').trim(),
        requisitionDate: toOptionalStr(row.requisitionDate),
        poApprovalDate: toOptionalStr(row.poApprovalDate),
        expectedDeliveryDate: (row.expectedDeliveryDate ?? '').trim(),
        actualDeliveryDate: toOptionalStr(row.actualDeliveryDate),
        quantityReceived: qtyReceived,
        poStatus: row.poStatus?.trim() as PurchaseOrder['poStatus'],
        paymentStatus: row.paymentStatus?.trim() as PurchaseOrder['paymentStatus'],
        notes: row.notes?.trim() || undefined,
        isSyntheticDemo: false,
      };

      const check = validatePurchaseOrder(po, []);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, message]) => {
          errors.push({ rowNumber, field, message });
        });
        return;
      }
      validRows.push(po);
    } else if (entityType === 'suppliers') {
      const supplierId = (row.supplierId ?? '').trim();
      if (supplierId) {
        const lower = supplierId.toLowerCase();
        if (seenIds.has(lower) || existingSupplierSet.has(lower)) {
          duplicateIds.push(supplierId);
          errors.push({
            rowNumber,
            field: 'supplierId',
            message: `Duplicate Supplier ID "${supplierId}".`,
          });
          return;
        }
        seenIds.add(lower);
      }

      const manualQual = toOptionalNum(row.manualQualityScore);
      if (manualQual !== null && Number.isNaN(manualQual)) {
        errors.push({ rowNumber, field: 'manualQualityScore', message: 'Invalid numeric manualQualityScore.' });
        return;
      }

      const contractLead = toOptionalNum(row.contractLeadTimeDays);

      const sup: Supplier = {
        supplierId,
        supplierName: (row.supplierName ?? '').trim(),
        category: row.category?.trim() as Supplier['category'],
        contactPerson: (row.contactPerson ?? '').trim(),
        contactEmail: row.contactEmail?.trim() || undefined,
        contactPhone: row.contactPhone?.trim() || undefined,
        location: (row.location ?? '').trim(),
        manualQualityScore: manualQual,
        contractLeadTimeDays:
          contractLead !== null && Number.isFinite(contractLead) ? contractLead : undefined,
        status: (row.status?.trim() as Supplier['status']) || 'Active',
        isSyntheticDemo: false,
      };

      const check = validateSupplier(sup, []);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, message]) => {
          errors.push({ rowNumber, field, message });
        });
        return;
      }
      validRows.push(sup);
    } else if (entityType === 'goodsReceipts') {
      const receiptId = (row.receiptId ?? '').trim();
      if (receiptId) {
        const lower = receiptId.toLowerCase();
        if (seenIds.has(lower)) {
          duplicateIds.push(receiptId);
          errors.push({ rowNumber, field: 'receiptId', message: `Duplicate Receipt ID "${receiptId}".` });
          return;
        }
        seenIds.add(lower);
      }

      const gr: GoodsReceipt = {
        receiptId,
        poNumber: (row.poNumber ?? '').trim(),
        supplierId: (row.supplierId ?? '').trim(),
        receiptDate: (row.receiptDate ?? '').trim(),
        quantityReceived: Number((row.quantityReceived ?? '').trim()),
        quantityAccepted: Number((row.quantityAccepted ?? '').trim()),
        quantityRejected: Number((row.quantityRejected ?? '').trim()),
        inspectionStatus: row.inspectionStatus?.trim() as GoodsReceipt['inspectionStatus'],
        qualityNotes: row.qualityNotes?.trim() || undefined,
        isSyntheticDemo: false,
      };

      const check = validateGoodsReceipt(gr);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, message]) => {
          errors.push({ rowNumber, field, message });
        });
        return;
      }
      validRows.push(gr);
    } else if (entityType === 'requisitions') {
      const requisitionNumber = (row.requisitionNumber ?? '').trim();
      if (requisitionNumber) {
        const lower = requisitionNumber.toLowerCase();
        if (seenIds.has(lower)) {
          duplicateIds.push(requisitionNumber);
          errors.push({
            rowNumber,
            field: 'requisitionNumber',
            message: `Duplicate Requisition Number "${requisitionNumber}".`,
          });
          return;
        }
        seenIds.add(lower);
      }

      const req: Requisition = {
        requisitionNumber,
        requisitionDate: (row.requisitionDate ?? '').trim(),
        approvalDate: toOptionalStr(row.approvalDate),
        department: (row.department ?? '').trim(),
        requestedBy: (row.requestedBy ?? '').trim(),
        category: row.category?.trim() as Requisition['category'],
        itemDescription: (row.itemDescription ?? '').trim(),
        estimatedBudget: Number((row.estimatedBudget ?? '').trim()),
        status: (row.status?.trim() as Requisition['status']) || 'Pending Approval',
        linkedPoNumber: toOptionalStr(row.linkedPoNumber),
        isSyntheticDemo: false,
      };

      if (!PROCUREMENT_CATEGORIES.includes(req.category)) {
        errors.push({ rowNumber, field: 'category', message: `Invalid category "${row.category}".` });
        return;
      }
      const check = validateRequisition(req);
      if (!check.valid) {
        Object.entries(check.errors).forEach(([field, message]) => {
          errors.push({ rowNumber, field, message });
        });
        return;
      }
      validRows.push(req);
    }
  });

  // Ensure constants used cleanly for tree-shaking / type safety
  void PO_STATUSES;
  void PAYMENT_STATUSES;
  void isValidISODate;

  return {
    entityType,
    fileName,
    headers,
    missingHeaders,
    totalRows: parsed.data.length,
    validRows,
    errors,
    duplicateIds,
    previewSample: parsed.data.slice(0, 12),
  };
}

export function exportRowsToCsv<T extends object>(rows: T[], fileName: string): void {
  const csv = Papa.unparse(rows);
  downloadTextFile(csv, fileName, 'text/csv;charset=utf-8;');
}

export function downloadTextFile(
  content: string,
  fileName: string,
  mimeType = 'text/plain;charset=utf-8;'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const SAMPLE_CSV_TEMPLATES: Record<ImportEntityType, string> = {
  purchaseOrders: [
    'poNumber,requisitionNumber,supplierId,supplierName,category,itemCode,itemDescription,unitOfMeasure,orderQuantity,unitPrice,baselineUnitPrice,orderDate,requisitionDate,poApprovalDate,expectedDeliveryDate,actualDeliveryDate,quantityReceived,poStatus,paymentStatus,notes',
    'PO-2026-9001,REQ-2026-8001,SUP-001,Precision Alloys Ltd,Raw Materials,RM-SS304,304 Stainless Steel Sheet (4x8 ft),sheet,50,142.00,152.00,2026-10-05,2026-10-01,2026-10-03,2026-10-18,2026-10-17,50,Delivered,Paid,Sample import row',
    'PO-2026-9002,REQ-2026-8002,SUP-005,Apex Corrugated Packaging,Packaging,PK-CTN-LG,Heavy-Duty Corrugated Shipping Cartons,box,1200,2.45,2.75,2026-11-10,2026-11-08,2026-11-09,2026-12-05,,,Ordered,Unpaid,Open future delivery',
  ].join('\n'),
  suppliers: [
    'supplierId,supplierName,category,contactPerson,contactEmail,contactPhone,location,manualQualityScore,contractLeadTimeDays,status',
    'SUP-091,Midwest Precision Stampings,Raw Materials,Elena Vance,evance@midweststamp.example,+1-312-555-0148,Chicago IL,93,10,Active',
    'SUP-092,Pacific Rim Freight Logistics,Transportation,Marcus Chen,mchen@pacificfreight.example,+1-206-555-0192,Seattle WA,78,12,Active',
  ].join('\n'),
  goodsReceipts: [
    'receiptId,poNumber,supplierId,receiptDate,quantityReceived,quantityAccepted,quantityRejected,inspectionStatus,qualityNotes',
    'GRN-9001,PO-2026-9001,SUP-001,2026-10-17,50,50,0,Passed,Zero surface defects on incoming QA inspection',
  ].join('\n'),
  requisitions: [
    'requisitionNumber,requisitionDate,approvalDate,department,requestedBy,category,itemDescription,estimatedBudget,status,linkedPoNumber',
    'REQ-2026-8001,2026-10-01,2026-10-03,Production Line A,R. Kowalski,Raw Materials,304 Stainless Steel Sheet (4x8 ft),7500,Converted to PO,PO-2026-9001',
    'REQ-2026-8002,2026-11-08,2026-11-09,Fulfilment & Packing,M. Patel,Packaging,Heavy-Duty Corrugated Shipping Cartons,3100,Converted to PO,PO-2026-9002',
  ].join('\n'),
};
