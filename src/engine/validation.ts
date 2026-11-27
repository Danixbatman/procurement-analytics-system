import {
  GoodsReceipt,
  PO_STATUSES,
  PAYMENT_STATUSES,
  PROCUREMENT_CATEGORIES,
  PurchaseOrder,
  Requisition,
  Supplier,
} from '../types/procurement';
import { isValidISODate } from './dateUtils';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validatePurchaseOrder(
  po: Partial<PurchaseOrder>,
  existingPOs: PurchaseOrder[],
  editingPoNumber?: string
): ValidationResult {
  const errors: Record<string, string> = {};

  const poNum = (po.poNumber ?? '').trim();
  if (!poNum) {
    errors.poNumber = 'PO Number is required.';
  } else {
    const duplicate = existingPOs.some(
      (item) =>
        item.poNumber.toLowerCase() === poNum.toLowerCase() &&
        item.poNumber.toLowerCase() !== (editingPoNumber ?? '').toLowerCase()
    );
    if (duplicate) {
      errors.poNumber = `PO Number "${poNum}" already exists.`;
    }
  }

  if (!po.supplierId || !po.supplierName?.trim()) {
    errors.supplierId = 'A valid supplier is required.';
  }

  if (!po.category || !PROCUREMENT_CATEGORIES.includes(po.category)) {
    errors.category = 'Valid procurement category is required.';
  }

  if (!po.itemDescription?.trim()) {
    errors.itemDescription = 'Item description is required.';
  }

  if (po.orderQuantity === undefined || !Number.isFinite(po.orderQuantity) || po.orderQuantity <= 0) {
    errors.orderQuantity = 'Order quantity must be greater than 0.';
  }

  if (po.unitPrice === undefined || !Number.isFinite(po.unitPrice) || po.unitPrice < 0) {
    errors.unitPrice = 'Unit price cannot be negative.';
  }

  if (
    po.baselineUnitPrice !== undefined &&
    po.baselineUnitPrice !== null &&
    (!Number.isFinite(po.baselineUnitPrice) || po.baselineUnitPrice < 0)
  ) {
    errors.baselineUnitPrice = 'Baseline unit price cannot be negative.';
  }

  if (!po.orderDate || !isValidISODate(po.orderDate)) {
    errors.orderDate = 'Valid Order Date (YYYY-MM-DD) is required.';
  }

  if (!po.expectedDeliveryDate || !isValidISODate(po.expectedDeliveryDate)) {
    errors.expectedDeliveryDate = 'Valid Expected Delivery Date (YYYY-MM-DD) is required.';
  } else if (
    po.orderDate &&
    isValidISODate(po.orderDate) &&
    po.expectedDeliveryDate < po.orderDate
  ) {
    errors.expectedDeliveryDate = 'Expected Delivery Date cannot precede Order Date.';
  }

  if (po.requisitionDate && !isValidISODate(po.requisitionDate)) {
    errors.requisitionDate = 'Requisition Date must be YYYY-MM-DD.';
  }

  if (po.poApprovalDate) {
    if (!isValidISODate(po.poApprovalDate)) {
      errors.poApprovalDate = 'Approval Date must be YYYY-MM-DD.';
    } else if (
      po.requisitionDate &&
      isValidISODate(po.requisitionDate) &&
      po.poApprovalDate < po.requisitionDate
    ) {
      errors.poApprovalDate = 'PO Approval Date cannot precede Requisition Date.';
    }
  }

  if (po.actualDeliveryDate) {
    if (!isValidISODate(po.actualDeliveryDate)) {
      errors.actualDeliveryDate = 'Actual Delivery Date must be YYYY-MM-DD.';
    } else if (
      po.orderDate &&
      isValidISODate(po.orderDate) &&
      po.actualDeliveryDate < po.orderDate
    ) {
      errors.actualDeliveryDate = 'Actual Delivery Date cannot precede Order Date.';
    }
  }

  if (po.poStatus === 'Delivered' && !po.actualDeliveryDate) {
    errors.actualDeliveryDate = 'Actual Delivery Date is required when PO Status is Delivered.';
  }

  if (
    po.quantityReceived !== undefined &&
    po.quantityReceived !== null &&
    (!Number.isFinite(po.quantityReceived) || po.quantityReceived < 0)
  ) {
    errors.quantityReceived = 'Quantity received cannot be negative.';
  }

  if (!po.poStatus || !PO_STATUSES.includes(po.poStatus)) {
    errors.poStatus = 'Valid PO status is required.';
  }

  if (!po.paymentStatus || !PAYMENT_STATUSES.includes(po.paymentStatus)) {
    errors.paymentStatus = 'Valid payment status is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSupplier(
  supplier: Partial<Supplier>,
  existingSuppliers: Supplier[],
  editingSupplierId?: string
): ValidationResult {
  const errors: Record<string, string> = {};
  const id = (supplier.supplierId ?? '').trim();

  if (!id) {
    errors.supplierId = 'Supplier ID is required.';
  } else {
    const dup = existingSuppliers.some(
      (s) =>
        s.supplierId.toLowerCase() === id.toLowerCase() &&
        s.supplierId.toLowerCase() !== (editingSupplierId ?? '').toLowerCase()
    );
    if (dup) {
      errors.supplierId = `Supplier ID "${id}" already exists.`;
    }
  }

  if (!supplier.supplierName?.trim()) {
    errors.supplierName = 'Supplier Name is required.';
  }

  if (!supplier.category || !PROCUREMENT_CATEGORIES.includes(supplier.category)) {
    errors.category = 'Valid Supplier Category is required.';
  }

  if (!supplier.contactPerson?.trim()) {
    errors.contactPerson = 'Contact Person is required.';
  }

  if (!supplier.location?.trim()) {
    errors.location = 'Location is required.';
  }

  if (
    supplier.manualQualityScore !== undefined &&
    supplier.manualQualityScore !== null &&
    (!Number.isFinite(supplier.manualQualityScore) ||
      supplier.manualQualityScore < 0 ||
      supplier.manualQualityScore > 100)
  ) {
    errors.manualQualityScore = 'Manual quality score must be between 0 and 100.';
  }

  if (
    supplier.contractLeadTimeDays !== undefined &&
    (!Number.isFinite(supplier.contractLeadTimeDays) || supplier.contractLeadTimeDays < 1)
  ) {
    errors.contractLeadTimeDays = 'Contract lead time must be at least 1 day.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateGoodsReceipt(gr: Partial<GoodsReceipt>): ValidationResult {
  const errors: Record<string, string> = {};
  if (!gr.receiptId?.trim()) errors.receiptId = 'Receipt ID is required.';
  if (!gr.poNumber?.trim()) errors.poNumber = 'PO Number is required.';
  if (!gr.supplierId?.trim()) errors.supplierId = 'Supplier ID is required.';
  if (!gr.receiptDate || !isValidISODate(gr.receiptDate)) {
    errors.receiptDate = 'Valid Receipt Date (YYYY-MM-DD) is required.';
  }
  if (
    gr.quantityReceived === undefined ||
    !Number.isFinite(gr.quantityReceived) ||
    gr.quantityReceived < 0
  ) {
    errors.quantityReceived = 'Quantity received must be 0 or greater.';
  }
  if (
    gr.quantityAccepted === undefined ||
    !Number.isFinite(gr.quantityAccepted) ||
    gr.quantityAccepted < 0
  ) {
    errors.quantityAccepted = 'Quantity accepted must be 0 or greater.';
  }
  if (
    gr.quantityRejected === undefined ||
    !Number.isFinite(gr.quantityRejected) ||
    gr.quantityRejected < 0
  ) {
    errors.quantityRejected = 'Quantity rejected must be 0 or greater.';
  }
  if (
    gr.quantityReceived !== undefined &&
    gr.quantityAccepted !== undefined &&
    gr.quantityRejected !== undefined &&
    gr.quantityAccepted + gr.quantityRejected > gr.quantityReceived
  ) {
    errors.quantityAccepted = 'Accepted + Rejected cannot exceed Quantity Received.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateRequisition(req: Partial<Requisition>): ValidationResult {
  const errors: Record<string, string> = {};
  if (!req.requisitionNumber?.trim()) {
    errors.requisitionNumber = 'Requisition Number is required.';
  }
  if (!req.requisitionDate || !isValidISODate(req.requisitionDate)) {
    errors.requisitionDate = 'Valid Requisition Date (YYYY-MM-DD) is required.';
  }
  if (req.approvalDate) {
    if (!isValidISODate(req.approvalDate)) {
      errors.approvalDate = 'Valid Approval Date (YYYY-MM-DD) is required.';
    } else if (req.requisitionDate && req.approvalDate < req.requisitionDate) {
      errors.approvalDate = 'Approval Date cannot precede Requisition Date.';
    }
  }
  if (
    req.estimatedBudget === undefined ||
    !Number.isFinite(req.estimatedBudget) ||
    req.estimatedBudget < 0
  ) {
    errors.estimatedBudget = 'Estimated budget cannot be negative.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
