import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
      <Inbox className="h-5 w-5" />
    </div>
    <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div
    role="alert"
    className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
  >
    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
    <span>{message}</span>
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Calculating procurement analytics...',
}) => (
  <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white py-12 text-sm text-slate-600">
    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
    <span>{label}</span>
  </div>
);
