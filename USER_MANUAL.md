# ProcureOps BI — End-User Manual

**Application:** Procurement Management & Supplier Performance Analytics System  
**Audience:** Procurement Buyers, Supply Chain Analysts, Operations Managers, Receiving/QA Teams  
**Data Notice:** All pre-loaded records in the default workspace are **synthetic demonstration data** created for training and portfolio demonstration.

---

## Table of Contents
1. [Getting Started & Launching the App](#1-getting-started--launching-the-app)
2. [Understanding the Workspace Layout](#2-understanding-the-workspace-layout)
3. [Module 1: Dashboard](#3-module-1-dashboard)
4. [Module 2: Purchase Orders](#4-module-2-purchase-orders)
5. [Module 3: Suppliers & Scorecard](#5-module-3-suppliers--scorecard)
6. [Module 4: Spend Analysis](#6-module-4-spend-analysis)
7. [Module 5: Procurement Performance (KPI Audit)](#7-module-5-procurement-performance-kpi-audit)
8. [Module 6: Procurement Insights](#8-module-6-procurement-insights)
9. [Module 7: Import Data & Export Center](#9-module-7-import-data--export-center)
10. [Module 8: Reports & Printing](#10-module-8-reports--printing)
11. [Module 9: Settings & Data Persistence](#11-module-9-settings--data-persistence)
12. [Common Workflows & Troubleshooting](#12-common-workflows--troubleshooting)
13. [Quick Glossary of Terms](#13-quick-glossary-of-terms)

---

## 1. Getting Started & Launching the App

### Starting Locally
Open your terminal and run:
```bash
export PATH="$HOME/.local/node/bin:$PATH"
cd /Users/danixbatman/.gemini/antigravity/scratch/procurement-analytics-system
npm run dev
```
Open the URL shown in your terminal (by default `http://localhost:5173`) in any modern desktop or mobile browser.

### First Launch Behavior
- On first open, the system automatically loads the synthetic demonstration dataset (**186 Purchase Orders**, **24 Suppliers**, **162 Goods Receipts**, and **174 Requisitions**) spanning 13 months and 6 procurement categories.
- All changes you make (creating/editing POs, adding suppliers, importing CSV files, changing settings) save automatically inside your browser (`LocalStorage`). Refreshing the browser keeps your updates.

---

## 2. Understanding the Workspace Layout

- **Left Sidebar (Navigation):** Switch between all **9 modules**. On mobile or narrow screens, tap the **menu icon (`☰`)** in the top-left corner to open the navigation drawer.
- **Top Header Bar:**
  - Displays the active module name and workspace title.
  - **`Synthetic Demo Data` badge:** Appears whenever demonstration records are present so synthetic figures are never mistaken for live company transactions.
  - **`As of YYYY-MM-DD` pill:** Shows the exact reference date used to determine whether open orders are **On Track** or **Overdue**.

---

## 3. Module 1: Dashboard

The **Dashboard** provides an instant executive overview of procurement spend, order status, and delivery risk.

### Using Analytical Filters
At the top of the Dashboard, you can filter by:
- **Order Date From / To:** Narrow KPIs and charts to any date window.
- **Category:** Focus on `Raw Materials`, `Packaging`, `Machinery`, `Maintenance`, `Transportation`, or `Office Supplies`.
- **Supplier:** Inspect performance for a single supplier.
- **PO Status:** Isolate `Pending`, `Approved`, `Ordered`, `Partially Delivered`, `Delivered`, or `Cancelled` orders.
- **Reset Filters:** Restores the full date range and clears all category/supplier/status filters.

> Every KPI card and chart updates immediately when any filter changes.

### Reading the 8 KPI Cards
Hover over or tap the **`?`** icon on any card to read its business explanation and exact formula:
1. **Total Procurement Spend:** Total value (`Order Qty × Unit Price`) of valid non-cancelled POs.
2. **Total Purchase Orders:** Count of POs matching your filters, showing active vs. cancelled split.
3. **Pending Purchase Orders:** Orders awaiting approval (never counted as delivered).
4. **Delivered Purchase Orders:** Completed deliveries with a valid `Actual Delivery Date`.
5. **Delayed Purchase Orders:** Sum of deliveries completed after `Expected Delivery Date` **plus** open non-cancelled orders whose `Expected Delivery Date` has already passed.
6. **Supplier On-Time Delivery:** Percentage of delivered orders arriving on or before `Expected Delivery Date`.
7. **Avg Procurement Cycle Time:** Average days between `Requisition Date` and `PO Approval Date` (for orders having both dates).
8. **Cost Savings (Baseline):** Verified negotiated savings (`(Baseline Price − Unit Price) × Qty`) calculated only on POs that have a recorded baseline price.

### Reading the 6 Dashboard Visuals
- **Monthly Procurement Spend Trend:** Area chart comparing spend across active months.
- **Procurement Spend by Category:** Horizontal bar breakdown across all 6 categories.
- **Supplier Performance Comparison:** Grouped bar chart comparing **On-Time Delivery %**, **Quality Score %**, and **Fulfilment Rate %**.
- **Purchase Order Status Distribution:** Donut chart + count breakdown across all 6 statuses.
- **Procurement Spend by Supplier (Top 10):** Dark blue bars highlight high-spend Tier-A concentration vendors.
- **Delayed Purchase Orders Analysis:** Table showing each supplier's delayed PO count, late vs. overdue split, average delay duration, max delay, and a **Frequent Delay** warning badge for repeat offenders (`≥ 2` delays).

---

## 4. Module 2: Purchase Orders

Use **Purchase Orders** to create, search, review, edit, delete, and export individual PO records.

### Searching, Filtering & Sorting
- Type in the **Search** box to match `PO Number`, `Supplier Name`, `Supplier ID`, `Item Description`, or `Requisition Number`.
- Filter using the **Supplier**, **Status**, **Category**, and **Date From / Date To** controls.
- Click column headers (`PO / Req #`, `Supplier`, `Category & Item`, `Total Value`, `Dates`, `PO Status`) to toggle ascending/descending sort.

### Creating a New Purchase Order
1. Click **New Purchase Order**.
2. Fill in required fields marked `*`:
   - `PO Number` (must be unique — duplicates are blocked)
   - `Supplier` (auto-fills `Supplier Name` and default `Category`)
   - `Item Description`, `Order Quantity` (`> 0`), `Unit Price` (`≥ 0`)
   - `Order Date` and `Expected Delivery Date` (`Expected Delivery Date` cannot precede `Order Date`)
   - `PO Status` and `Payment Status`
3. Optional fields: `Requisition Number`, `Baseline Unit Price` (used for verified savings), `Actual Delivery Date` (required if `PO Status = Delivered`), `Qty Received`, `Req Date`, `PO Approval Date`, and `Notes`.
4. Watch **Calculated Total Value** update live as `Order Quantity × Unit Price`.
5. Click **Create Purchase Order**.

### Understanding Delivery Status Badges
- **Delivered Early (`Early (-Xd)`):** Arrived before `Expected Delivery Date` (counts as On-Time).
- **Delivered On Time:** Arrived exactly on `Expected Delivery Date`.
- **Delivered Late (`Late (+Xd)`):** Arrived after `Expected Delivery Date`.
- **Overdue (`Overdue (+Xd)`):** Still undelivered (`Pending`/`Approved`/`Ordered`/`Partially Delivered`) and past `Expected Delivery Date`.
- **On Track:** Undelivered order whose `Expected Delivery Date` is today or in the future (never flagged delayed).
- **Cancelled:** Order cancelled; excluded from spend and delay KPIs.

### Viewing, Editing, Deleting & Exporting
- **View (`👁` icon):** Opens the PO Detail window with cycle time, lead time, received vs. ordered quantities, and baseline savings.
- **Edit (`✎` icon):** Modify status (e.g., update `Ordered` → `Delivered` and enter `Actual Delivery Date`), prices, or quantities.
- **Delete (`🗑` icon):** Prompts for confirmation before permanently removing the PO and its linked goods receipts.
- **Export Filtered CSV:** Downloads a CSV containing only the rows currently matching your search and filters.

---

## 5. Module 3: Suppliers & Scorecard

Use **Suppliers** to manage supplier contact records, inspect weighted performance scores, compare vendors side-by-side, and flag underperforming suppliers.

### Reading the Weighted Scorecard
Click **Scoring Methodology** at the top to view the formula anytime:
- **On-Time Delivery Rate (40%)**
- **Quality Acceptance Rate (30%)**
- **PO Fulfilment Rate (20%)**
- **Lead-Time Performance (10%)** — Normalized against the Benchmark Lead Time in Settings (default `14 days` = `80 pts`; faster lead times score up to `100`, slower lead times drop toward `0`).

**Classifications:**
- **Excellent:** `90 – 100`
- **Good:** `75 – 89`
- **Average:** `60 – 74`
- **Poor:** `Below 60`
- **Insufficient Data:** Shown when a supplier lacks completed orders/inspections for a component.

### Receipt-Calculated Quality vs. Manual QA Entry
Look directly below each supplier's **Quality (30%)** percentage:
- **`Receipt Calc` (Green):** Calculated automatically from Goods Receipts (`Accepted Qty / Inspected Qty × 100`).
- **`Manual Entry` (Amber):** Uses the supplier's manually entered QA score because no inspection receipts exist for that vendor.

### Key Actions
- **Filter Underperforming:** Highlights suppliers classified `Average`/`Poor` or falling below `75% OTD` / `90% Quality`.
- **Compare Suppliers:** Tick the checkboxes on **2 to 4 suppliers** and click **Compare** to open a visual bar chart and side-by-side KPI table.
- **View Profile (`👁`):** View a supplier's full 4-component breakdown and recent PO history.
- **Add / Edit Supplier:** Add new vendors or update contact info, status (`Active`, `On Probation`, `Inactive`), contract lead time, or manual QA score.

---

## 6. Module 4: Spend Analysis

Use **Spend Analysis** to answer *"Where is our money going, who holds our spend concentration, and where can we negotiate better unit prices?"*

- **Top KPIs:** Total Procurement Expenditure, Average PO Value, Highest Spending Supplier, and Cross-Vendor Savings Potential.
- **Monthly Spend & PO Volume:** Compare dollar spend bars against order volume line to spot low-value high-frequency purchasing.
- **Top Five Procurement Categories:** Visual progress bars ranking your biggest budget categories.
- **Supplier Spend Concentration Table:** Shows each vendor's `% Share` and **Cumulative % (`Cum. %`)** for Pareto (80/20) analysis.
- **Comparable-Product Price Variance & Cost-Saving Opportunities:** Lists items (matched by `Item Code`) purchased from multiple suppliers at different average unit prices. It shows the lowest-cost supplier, highest-cost supplier, `% spread`, and estimated consolidation savings potential.

---

## 7. Module 5: Procurement Performance (KPI Audit)

Use **Procurement Performance** when you need complete transparency into how every procurement metric is computed:
- Covers all **7 KPIs**:
  1. On-Time Delivery Rate (OTD)
  2. Average Procurement Cycle Time
  3. Average Supplier Lead Time
  4. Purchase Order Fulfilment Rate
  5. Delayed Order Rate
  6. Average Purchase Order Value (AOV)
  7. Realized Cost Savings (Baseline-Verified)
- Each card shows its **Definition**, **Calculation Method**, **Actual Value**, **Target Status badge**, **Business Interpretation**, and **Eligible vs. Excluded/Missing counts**.
- Includes a **Category-Level Lead Time & Cycle Time Comparison** bar chart at the bottom.

---

## 8. Module 6: Procurement Insights

**Procurement Insights** translates your live dataset into prioritized operational takeaways using deterministic business rules (no external AI model is used):
- Filter cards using the top buttons: **All**, **Critical**, **Warnings**, **Opportunities**, **Summary**.
- Each card states the key finding, dollar/percentage impact, a **Recommended Procurement Action**, and the exact calculation rule used at the bottom.

---

## 9. Module 7: Import Data & Export Center

### Importing CSV Files Safely
1. Select the **Dataset Type**: `Purchase Orders`, `Suppliers`, `Goods Receipts`, or `Requisitions`.
2. (Optional) Click one of the **Sample CSV Templates** buttons to download a valid template with the exact column headers.
3. Choose **Import Mode**:
   - **Append to Existing Records:** Adds new rows while rejecting any PO/Supplier/Receipt/Requisition ID already in your dataset.
   - **Replace Existing Records:** Replaces the selected table with your uploaded CSV.
4. Click **Select CSV** and pick your `.csv` file.
5. **Inspect the Preview:**
   - Check **Total parsed rows**, **Valid rows ready**, and **Errors**.
   - Any missing required headers, invalid dates (`YYYY-MM-DD`), negative numbers, or duplicate PO numbers are listed with exact row numbers.
   - Review the sample preview table.
6. Click **Confirm Import** to apply valid rows, or **Cancel Import** to discard without making changes.

### Exporting & Resetting
- **Data Export Center:** One-click CSV downloads for Purchase Orders, Supplier Directory, Procurement Spend Report, and Supplier Performance Report.
- **Reset Demo Data:** Restores the original demonstration dataset after confirmation.

---

## 10. Module 8: Reports & Printing

1. Select one of the **5 built-in reports**:
   - **Monthly Procurement Spend**
   - **Supplier Performance**
   - **Purchase Order Status**
   - **Delayed Purchase Orders**
   - **Procurement KPI Summary**
2. Click **Export CSV** to save the table for Excel or Tableau.
3. Click **Print / Save PDF** to open your browser's print dialog—navigation menus and toolbars hide automatically for a clean executive printout.

---

## 11. Module 9: Settings & Data Persistence

- **Organization Name:** Customize the workspace subtitle in the header and printed reports.
- **Currency:** Switch symbol formatting between `USD ($)`, `EUR (€)`, `GBP (£)`, and `INR (₹)`.
- **Benchmark Lead Time (Days):** Adjust the target lead time (default `14` days). Saving immediately updates normalized Lead-Time scores on the Supplier Scorecard.
- **KPI Targets & Alert Threshold:** Set target percentages for OTD, Quality, Fulfilment, and Delayed Order alerts.
- **As-Of Date Override:** Leave blank to evaluate overdue POs against today's live date, or pick a specific date for historical/scenario testing.
- **Storage Diagnostics:** View live record counts (`Purchase Orders`, `Suppliers`, `Goods Receipts`, `Requisitions`) or click **Reset Demo Data**.

---

## 12. Common Workflows & Troubleshooting

| Question / Issue | Solution |
| :--- | :--- |
| **"My newly added PO isn't showing in the Dashboard."** | Check the **Analytical Filters** on the Dashboard (especially **Order Date To** or **Category**) or click **Reset Filters**. |
| **"Why is Cost Savings showing N/A or excluding some POs?"** | Cost Savings is strictly calculated only on POs that have a valid **Baseline Unit Price > 0**. Spot buys without baselines are excluded so savings are never fabricated. |
| **"Why isn't a Pending or Ordered PO marked Delayed?"** | By design, open orders are only marked **Overdue** after their `Expected Delivery Date` has strictly passed the **As-Of Date**. |
| **"CSV import rejected my file."** | Verify column headers match the downloadable template, dates follow `YYYY-MM-DD`, quantities are `> 0`, and `poNumber` values do not duplicate existing POs in `Append` mode. |
| **"I want to undo my edits and start fresh."** | Go to **Import Data** or **Settings** and click **Reset Demo Data**. |

---

## 13. Quick Glossary of Terms

- **PO (Purchase Order):** Formal commercial order issued to an approved supplier specifying item, quantity, unit price, and promised delivery date.
- **PR (Purchase Requisition):** Internal request for goods/services submitted for budget approval before creating a PO.
- **GRN (Goods Receipt Note):** Warehouse confirmation logging units physically received, accepted, and rejected during inspection.
- **OTD (On-Time Delivery Rate):** Percentage of completed deliveries arriving on or before the promised expected delivery date.
- **Cycle Time:** Internal time from Requisition submission to PO approval.
- **Lead Time:** External vendor fulfilment time from PO order date to actual physical delivery.
- **Pareto Concentration:** Measuring how small groups of Tier-A suppliers account for a large cumulative share of total spend.
