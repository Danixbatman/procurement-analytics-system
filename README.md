# Procurement Management & Supplier Performance Analytics System (ProcureOps BI)

An enterprise-grade, interactive procurement operations and analytics web application built with React, TypeScript, Tailwind CSS, Recharts, and PapaParse. Designed to demonstrate practical mastery of **Purchase Order Management**, **Supplier Performance Scorecards**, **Spend Analysis**, **Procurement KPI Analytics**, and **Data Governance** for Procurement Operations Associate and Supply Chain Analyst roles.

---

## 1. Project Overview

Medium-sized manufacturing organizations manage hundreds of direct and indirect purchase orders across raw materials, packaging, machinery, MRO maintenance, freight transportation, and office supplies. Spreadsheets alone obscure delayed deliveries, single-supplier spend concentration, price variance across comparable SKUs, and approval bottlenecks.

**ProcureOps BI** unifies transaction management and executive business intelligence in a clean, Power BI-inspired light-theme interface backed by a deterministic calculation engine and `LocalStorage` persistence (wrapped behind a repository interface ready for backend API integration).

> **Synthetic Data Disclosure:** All pre-loaded suppliers, purchase orders, requisitions, and goods receipts are **synthetic demonstration records** generated purely for portfolio and analytical demonstration.

---

## 2. Business Problem & Objectives

### Business Problem
- Delayed supplier deliveries disrupt production schedules and inflate safety-stock requirements.
- Unmonitored multi-vendor unit price differences erode operating margins.
- Fragmented tracking between purchase requisitions, POs, and goods receipts obscures cycle times and quality defects.

### Project Objectives
- Monitor the complete **Requisition → PO → Goods Receipt** lifecycle.
- Quantify supplier reliability using a transparent **weighted performance scorecard** (OTD, Quality, Fulfilment, Lead Time).
- Analyze category and supplier spend concentration alongside **comparable-item cost-saving opportunities**.
- Flag overdue and chronically late suppliers automatically using consistent date arithmetic.
- Support audited **CSV ingestion**, **filtered CSV exports**, and **print-ready executive reports**.

---

## 3. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| Frontend Framework | React 18 + TypeScript | Strictly typed modular UI and state |
| Build & Dev Server | Vite 6 | Fast bundling and HMR |
| Styling | Tailwind CSS 3 | Clean enterprise SaaS responsive UI & `@media print` |
| Data Visualization | Recharts 2 | Interactive trend, bar, composed, and donut charts |
| Icons | Lucide React | Crisp analytical iconography |
| CSV Processing | PapaParse | Client-side CSV parsing, schema validation & export |
| Persistence | LocalStorage (`ProcurementRepository`) | Persistent client-side storage ready for API swap |
| Automated Testing | Vitest | Unit & integration tests for KPI and validation engines |

---

## 4. System Architecture

```text
src/
├── types/                  # Domain models (PO, Supplier, GoodsReceipt, Requisition, Settings)
├── data/                   # Deterministic seeded synthetic dataset generator (24 suppliers, 186 POs)
├── engine/                 # Pure, unit-tested business logic & analytics layer
│   ├── dateUtils.ts        # UTC-safe YYYY-MM-DD date parsing and day differences
│   ├── formatters.ts       # Currency, percentage, duration, safe division helpers
│   ├── validation.ts       # CRUD & schema validation (dates, negative qty, duplicates)
│   ├── kpiEngine.ts        # Dashboard & Performance KPI calculations + missing-data handling
│   ├── supplierScorecard.ts# Weighted 40/30/20/10 scorecard & lead-time normalization
│   ├── spendAnalytics.ts   # Monthly/category/supplier aggregations & price-arbitrage detector
│   ├── insightsEngine.ts   # Deterministic rule-based insights engine (no fabricated AI)
│   └── csvService.ts       # PapaParse import preview, error reporting, template & CSV export
├── services/               # Repository abstraction (LocalStorageProcurementRepository)
├── context/                # Global state provider, live enrichment, filtering & toasts
├── components/             # Layout shell (Sidebar, TopBar) & reusable UI primitives
└── pages/                  # All 9 functional navigation modules
```

---

## 5. Application Modules

1. **Dashboard**: 8 calculated KPI cards (with beginner-friendly formula tooltips) and 6 interactive Recharts visualizations driven by live date, category, supplier, and PO status filters.
2. **Purchase Orders**: Full CRUD table with search, multi-criteria filtering, column sorting, pagination, detailed PO modal, automatic `Order Quantity × Unit Price` totals, automatic delay/overdue calculation, and filtered CSV export.
3. **Suppliers**: Weighted performance scorecard, expandable methodology guide, clear distinction between receipt-calculated quality vs. manual QA entry, side-by-side comparison modal, underperforming vendor filter, and supplier add/edit workflows.
4. **Spend Analysis**: Filterable spend KPIs, monthly trajectory, Top 5 categories, Pareto supplier concentration table, and comparable-product cross-supplier cost-saving opportunity detector.
5. **Procurement Performance**: Detailed breakdown cards for all 7 procurement KPIs including definitions, calculation formulas, eligible vs. excluded record counts, and automated operational interpretations.
6. **Procurement Insights**: Deterministic rule-based diagnostic cards highlighting spend concentration, worst OTD vendor, budget drivers, overdue exposure, repeat delayers, peak months, and savings opportunities.
7. **Import Data**: CSV uploader for Purchase Orders, Suppliers, Goods Receipts, and Requisitions with header verification, duplicate PO checks, row-level error diagnostics, preview table, cancel/confirm controls, sample CSV templates, bulk exports, and Reset Demo Data.
8. **Reports**: 5 executive reports (Monthly Spend, Supplier Performance, PO Status, Delayed POs, KPI Summary) with CSV download and print-friendly PDF layout.
9. **Settings**: Configurable benchmark lead time, target thresholds, currency selector, optional reference date override, storage diagnostics, and Reset Demo Data.

---

## 6. Procurement KPI Definitions

- **On-Time Delivery Rate**: `(Eligible Delivered Orders with Actual ≤ Expected / Eligible Delivered Orders) × 100`.
- **Average Procurement Cycle Time**: `AVG(PO Approval Date − Requisition Date)` across non-cancelled POs where both dates exist.
- **Average Supplier Lead Time**: `AVG(Actual Delivery Date − Order Date)` across completed deliveries.
- **Purchase Order Fulfilment Rate**: `(Quantity Received / Quantity Ordered) × 100` across Delivered, Partially Delivered, and due/received Ordered POs.
- **Delayed Order Rate**: `(Late Delivered POs + Overdue Open POs / Total Orders Due in Period) × 100`. Future-dated open orders are never marked delayed.
- **Average Purchase Order Value (AOV)**: `Total Valid Spend / Count of Valid (Non-Cancelled) POs`.
- **Realized Cost Savings**: `SUM((Baseline Unit Price − Unit Price) × Order Quantity)` strictly for POs with an explicit `Baseline Unit Price > 0`.

---

## 7. Dataset Structure

Pre-seeded synthetic files are also saved in [`sample-data/`](./sample-data):
- `sample-data/purchase_orders_sample.csv` (186 POs across 12+ months & 6 categories)
- `sample-data/suppliers_sample.csv` (24 suppliers across 6 categories)
- `sample-data/goods_receipts_sample.csv` (Incoming QA inspection records)
- `sample-data/requisitions_sample.csv` (Purchase requisitions & approval timestamps)

---

## 8. Installation & Running Locally

### Prerequisites
- **Node.js 18+** (or 20+/22+ LTS) and **npm**

### Setup & Launch
```bash
cd procurement-analytics-system
npm install
npm run dev
```
Open the local Vite URL (typically `http://localhost:5173`) in your browser.

### Running Tests & Production Build
```bash
# Run automated calculation, scorecard & CSV validation tests
npm test

# Type-check and build production bundle
npm run build
```

---

## 9. Sample Screenshots Section

> Add captured screenshots from your live running session here for portfolio presentation:
> - `docs/screenshots/dashboard-overview.png` — Main KPI cards & 6 interactive charts
> - `docs/screenshots/purchase-orders.png` — Purchase Order Management & detail modal
> - `docs/screenshots/supplier-scorecard.png` — Weighted 40/30/20/10 Supplier Scorecard & Comparison
> - `docs/screenshots/spend-savings.png` — Spend Analysis & Comparable-Item Savings Opportunities

---

## 10. Project Limitations & Future Enhancements

### Current Limitations
- Data persistence uses browser `LocalStorage`, meaning state is scoped to the current browser profile rather than a shared multi-user database.
- Currency changes update formatting symbols across figures without applying FX conversion rates to historical transaction values.
- All pre-populated records are synthetic demonstration data.

### Planned Future Enhancements
- Connect `ProcurementRepository` to a REST/PostgreSQL backend with user authentication and role-based approval workflows.
- Add multi-currency FX rate tables and automated 3-way invoice matching (`PO ↔ Goods Receipt ↔ Supplier Invoice`).
- Integrate email/webhook SLA alerts when open POs approach expected delivery dates.
