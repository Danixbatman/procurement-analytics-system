import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Info,
  Lightbulb,
} from 'lucide-react';
import { useProcurement } from '../context/ProcurementContext';
import { generateRuleBasedInsights } from '../engine/insightsEngine';
import { ProcurementInsight } from '../types/procurement';

export const InsightsPage: React.FC = () => {
  const { dataset, enrichedOrders, supplierScorecards } = useProcurement();
  const [severityFilter, setSeverityFilter] = useState<
    ProcurementInsight['severity'] | 'all'
  >('all');

  const insights = useMemo(
    () =>
      generateRuleBasedInsights(
        enrichedOrders,
        supplierScorecards,
        dataset.settings
      ),
    [enrichedOrders, supplierScorecards, dataset.settings]
  );

  const visibleInsights = useMemo(
    () =>
      severityFilter === 'all'
        ? insights
        : insights.filter((i) => i.severity === severityFilter),
    [insights, severityFilter]
  );

  const counts = useMemo(
    () => ({
      critical: insights.filter((i) => i.severity === 'critical').length,
      warning: insights.filter((i) => i.severity === 'warning').length,
      positive: insights.filter((i) => i.severity === 'positive').length,
      info: insights.filter((i) => i.severity === 'info').length,
    }),
    [insights]
  );

  const cardStyle = (severity: ProcurementInsight['severity']) => {
    switch (severity) {
      case 'critical':
        return {
          border: 'border-rose-200',
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          icon: <AlertOctagon className="h-5 w-5 text-rose-600" />,
          label: 'Critical Risk',
        };
      case 'warning':
        return {
          border: 'border-amber-200',
          badge: 'bg-amber-50 text-amber-800 border-amber-200',
          icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
          label: 'Attention',
        };
      case 'positive':
        return {
          border: 'border-emerald-200',
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
          label: 'Opportunity',
        };
      default:
        return {
          border: 'border-blue-200',
          badge: 'bg-blue-50 text-blue-700 border-blue-200',
          icon: <Info className="h-5 w-5 text-blue-600" />,
          label: 'Analytical Summary',
        };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Deterministic Rule-Based Procurement Insights
            </h2>
            <p className="text-xs text-slate-500">
              Automatically computed directly from active purchase orders, supplier scorecards,
              and spend variance rules. No external AI model is connected or fabricated.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ['all', `All (${insights.length})`],
              ['critical', `Critical (${counts.critical})`],
              ['warning', `Warnings (${counts.warning})`],
              ['positive', `Opportunities (${counts.positive})`],
              ['info', `Summary (${counts.info})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSeverityFilter(key)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                severityFilter === key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visibleInsights.map((insight) => {
          const style = cardStyle(insight.severity);
          return (
            <article
              key={insight.id}
              className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-sm ${style.border}`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">{style.icon}</div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          {insight.category}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${style.badge}`}
                        >
                          {style.label}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">
                        {insight.title}
                      </h3>
                    </div>
                  </div>

                  <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 tabular-nums text-xs font-bold text-slate-900">
                    {insight.metricValue}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {insight.summary}
                </p>

                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                    <span>Recommended Procurement Action</span>
                  </div>
                  <p className="mt-1 text-slate-600">{insight.recommendation}</p>
                </div>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-500">
                {insight.ruleExplanation}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
