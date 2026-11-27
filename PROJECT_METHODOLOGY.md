# Procurement Analytics & Supplier Evaluation Methodology

This document explains the operational procurement workflows, analytical definitions, mathematical formulas, and business logic implemented in **ProcureOps BI**.

---

## 1. End-to-End Procurement Workflow (P2P Cycle)

The application models the core **Requisition-to-Receipt** segment of the Procure-to-Pay (P2P) lifecycle for a medium-sized manufacturing facility:

1. **Need Identification & Purchase Requisition (PR)**
   - Production, Maintenance, Warehouse, or Admin teams submit a requisition (`requisitionNumber`, `requisitionDate`, `department`, `estimatedBudget`).
   - Management reviews and approves the requisition (`approvalDate`), determining internal **Procurement Cycle Time**.
2. **Purchase Order (PO) Issuance**
   - Approved requisitions convert to formal Purchase Orders (`poNumber`, `supplierId`, `orderDate`, `expectedDeliveryDate`, `orderQuantity`, `unitPrice`).
   - PO Lifecycle States: `Pending` → `Approved` → `Ordered` → `Partially Delivered` → `Delivered` (or `Cancelled`).
3. **Goods Receipt & Incoming Quality Inspection (GRN)**
   - Warehouse receiving logs physical quantities arriving (`quantityReceived`) and QA inspection outcomes (`quantityAccepted`, `quantityRejected`, `inspectionStatus`).
   - Receipt records feed **PO Fulfilment Rate** and **Calculated Quality Acceptance Rate**.
4. **Delivery & Payment Settlement**
   - Delivery timeliness is evaluated dynamically by comparing `actualDeliveryDate` (or the current `As-Of` date for open POs) against `expectedDeliveryDate`.
   - Finance tracks settlement (`Unpaid`, `Partially Paid`, `Paid`, `Overdue`).

---

## 2. Supplier Evaluation & Weighted Scorecard Methodology

Suppliers are evaluated across four operational dimensions totaling **100%**:

| Metric | Weight | Data Source & Calculation |
| :--- | :---: | :--- |
| **On-Time Delivery Rate (OTD)** | **40%** | `(Delivered POs with Actual ≤ Expected / Total Eligible Delivered POs) × 100` |
| **Quality Acceptance Rate** | **30%** | **Primary**: `(Accepted Qty / Inspected Qty) × 100` from Goods Receipts.<br>**Fallback**: Manually entered `manualQualityScore` (explicitly tagged as *Manual Entry* in UI & reports). |
| **PO Fulfilment Rate** | **20%** | `(Total Units Received / Total Units Ordered) × 100` across Delivered, Partially Delivered, and due/received Ordered POs. |
| **Lead-Time Performance** | **10%** | Normalized against configurable Benchmark Lead Time ($B$, default 14 days). |

### Lead-Time Normalization Formula
To award higher scores to faster suppliers without distorting extreme outliers:
- When supplier average lead time $L \le B$:
  $$\text{Score} = 80 + 20 \times \frac{B - \max(2, L)}{\max(1, B - 2)}$$
  *(Meeting the 14-day benchmark earns **80.0** points; 2-day lead time earns **100.0** points.)*
- When supplier average lead time $L > B$:
  $$\text{Score} = \max\left(0,\; 80 \times \left(1 - \frac{L - B}{1.5 \times B}\right)\right)$$
  *(Degrades linearly to **0.0** at $2.5 \times B$, i.e., 35 days when benchmark = 14 days.)*

### Supplier Classification Bands
- **Excellent**: `90 – 100` (Preferred / strategic partner candidates)
- **Good**: `75 – 89` (Reliable core supplier base)
- **Average**: `60 – 74` (Performance coaching / secondary monitoring)
- **Poor**: `Below 60` (Formal corrective action / volume reallocation candidates)
- **Insufficient Data**: Displayed whenever any weighted component lacks eligible records rather than substituting arbitrary zeros.

---

## 3. Spend Analysis Methodology

1. **Valid Spend Scope**: Only non-cancelled POs (`poStatus !== 'Cancelled'`) contribute to `Total Procurement Spend` and `Average Purchase Order Value`.
2. **Pareto (ABC) Concentration**: Suppliers are ranked descending by total spend with cumulative share `%` computed to spotlight high-dependency Tier-A vendors.
3. **Category Benchmarking**: Spend is segmented across `Raw Materials`, `Packaging`, `Machinery`, `Maintenance`, `Transportation`, and `Office Supplies` to highlight top 5 budget drivers.
4. **Comparable-Item Cost-Saving Opportunities**:
   - Valid POs sharing the same normalized `itemCode` (or exact item description + UOM) across $\ge 2$ suppliers are grouped.
   - Where unit price spreads exist, `Estimated Savings Potential` = $\sum (\text{Supplier Avg Price} - \text{Lowest Avg Price}) \times \text{Higher-Priced Qty}$.
   - These figures are strictly separated from **Realized Cost Savings** (`baselineUnitPrice` comparisons) so unrealized market arbitrage is never misreported as achieved savings.

---

## 4. Core KPI Formulas & Missing-Data Rules

1. **Delivery Delay & Overdue Rules**
   - Completed delivery: `Delay = Actual Delivery Date − Expected Delivery Date`. Negative values indicate early arrival (counted on-time); positive values indicate late delivery.
   - Open non-cancelled PO: `Overdue Days = Current Date − Expected Delivery Date` **only when** `Current Date > Expected Delivery Date`. Future-dated open orders are labeled `On Track` and never flagged delayed.
2. **Procurement Cycle Time**
   - `AVG(PO Approval Date − Requisition Date)` strictly on orders where both timestamps exist and `Approval ≥ Requisition`. Spot buys missing requisitions are excluded from the denominator and surfaced in missing-field counts.
3. **Delayed Order Rate**
   - `(Late Delivered POs + Open Overdue POs) / (Delivered POs + Open POs with Expected Date ≤ Current Date) × 100`.
4. **Zero-Division & Null Safety**
   - Every ratio uses guarded division returning `null` (`N/A` in UI) when eligible record count is zero.

---

## 5. Business Insights & Recommended Actions

The **Procurement Insights** page applies deterministic business rules (no external AI black box):
- **Single-Vendor Concentration**: Flags suppliers exceeding 20% of spend for dual-sourcing evaluation.
- **Schedule Reliability Risk**: Identifies the lowest OTD vendor and suppliers with $\ge 2$ delayed/overdue POs for SCAR reviews and MRP lead-time adjustments.
- **Open Overdue Exposure**: Quantifies open overdue dollar value requiring immediate buyer expediting.
- **Cross-Vendor Price Arbitrage**: Ranks comparable SKUs where reallocating volume from higher-cost vendors to qualified lowest-cost vendors unlocks measurable savings.
