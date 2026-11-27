import React from 'react';
import { InfoTooltip } from './InfoTooltip';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  badgeText?: string;
  badgeTone?: 'neutral' | 'positive' | 'warning' | 'critical' | 'info';
  icon?: React.ReactNode;
  tooltipContent?: string;
  tooltipFormula?: string;
}

const TONE_MAP: Record<NonNullable<KpiCardProps['badgeTone']>, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  positive: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border border-amber-200',
  critical: 'bg-rose-50 text-rose-700 border border-rose-200',
  info: 'bg-blue-50 text-blue-700 border border-blue-200',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  badgeText,
  badgeTone = 'neutral',
  icon,
  tooltipContent,
  tooltipFormula,
}) => {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {title}
          </span>
          {tooltipContent && (
            <InfoTooltip title={title} content={tooltipContent} formula={tooltipFormula} />
          )}
        </div>
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <div className="tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
          {value}
        </div>
        {badgeText && (
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE_MAP[badgeTone]}`}
          >
            {badgeText}
          </span>
        )}
      </div>

      {subtitle && <p className="mt-2 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
};
