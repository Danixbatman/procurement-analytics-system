import React, { useState } from 'react';
import { Database, RotateCcw, Save } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useProcurement } from '../context/ProcurementContext';
import { AppSettings } from '../types/procurement';

const CURRENCIES: { code: AppSettings['currencyCode']; symbol: string; label: string }[] = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
];

export const SettingsPage: React.FC = () => {
  const { dataset, updateSettings, resetDemoData } = useProcurement();
  const [form, setForm] = useState<AppSettings>({ ...dataset.settings });
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      ...form,
      benchmarkLeadTimeDays: Math.max(1, Number(form.benchmarkLeadTimeDays) || 14),
      otdTargetPct: Math.min(100, Math.max(1, Number(form.otdTargetPct) || 88)),
      qualityTargetPct: Math.min(100, Math.max(1, Number(form.qualityTargetPct) || 95)),
      fulfilmentTargetPct: Math.min(100, Math.max(1, Number(form.fulfilmentTargetPct) || 95)),
      delayedRateAlertPct: Math.min(100, Math.max(1, Number(form.delayedRateAlertPct) || 15)),
      referenceDateOverride: form.referenceDateOverride?.trim() || null,
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Procurement Benchmarks & Workspace Preferences
          </h2>
          <p className="text-xs text-slate-500">
            Changes immediately recalculate Supplier Scorecards, Lead Time normalization, and KPI
            threshold statuses.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Organization / Portfolio Workspace Name
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Currency</label>
            <select
              value={form.currencyCode}
              onChange={(e) => {
                const chosen = CURRENCIES.find((c) => c.code === e.target.value);
                if (chosen) {
                  setForm({
                    ...form,
                    currencyCode: chosen.code,
                    currencySymbol: chosen.symbol,
                  });
                }
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Benchmark Lead Time (Days)
            </label>
            <input
              type="number"
              min="3"
              max="90"
              value={form.benchmarkLeadTimeDays}
              onChange={(e) =>
                setForm({ ...form, benchmarkLeadTimeDays: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              On-Time Delivery Target (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.otdTargetPct}
              onChange={(e) => setForm({ ...form, otdTargetPct: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Quality Acceptance Target (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.qualityTargetPct}
              onChange={(e) =>
                setForm({ ...form, qualityTargetPct: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              PO Fulfilment Target (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.fulfilmentTargetPct}
              onChange={(e) =>
                setForm({ ...form, fulfilmentTargetPct: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Delayed Order Alert Threshold (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.delayedRateAlertPct}
              onChange={(e) =>
                setForm({ ...form, delayedRateAlertPct: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              As-Of Date Override (Optional)
            </label>
            <input
              type="date"
              value={form.referenceDateOverride ?? ''}
              onChange={(e) =>
                setForm({ ...form, referenceDateOverride: e.target.value || null })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Leave blank to use today&apos;s live system date.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            Save Settings
          </button>
        </div>
      </form>

      {/* Persistence & Data Storage Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 text-slate-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                LocalStorage Persistence & Synthetic Demo Dataset
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                All edits, additions, deletions, and CSV imports persist automatically in your
                browser&apos;s LocalStorage behind a backend-ready repository interface.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-slate-500">Purchase Orders</div>
            <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">
              {dataset.purchaseOrders.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-slate-500">Suppliers</div>
            <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">
              {dataset.suppliers.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-slate-500">Goods Receipts</div>
            <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">
              {dataset.goodsReceipts.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-slate-500">Requisitions</div>
            <div className="mt-1 tabular-nums text-lg font-bold text-slate-900">
              {dataset.requisitions.length}
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmResetOpen(false);
        }}
        title="Reset Synthetic Demonstration Data"
        message="Restore all Purchase Orders, Suppliers, Goods Receipts, Requisitions, and Settings back to the default synthetic dataset?"
        confirmLabel="Reset Data"
      />
    </div>
  );
};
