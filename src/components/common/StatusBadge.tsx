import React from 'react';
import {
  DeliveryStatus,
  PaymentStatus,
  POStatus,
  SupplierStatus,
  SupplierTier,
} from '../../types/procurement';

const BASE_BADGE =
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap';

export const PoStatusBadge: React.FC<{ status: POStatus }> = ({ status }) => {
  const styles: Record<POStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800 border border-amber-200',
    Approved: 'bg-sky-50 text-sky-800 border border-sky-200',
    Ordered: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
    'Partially Delivered': 'bg-purple-50 text-purple-800 border border-purple-200',
    Delivered: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    Cancelled: 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  return <span className={`${BASE_BADGE} ${styles[status]}`}>{status}</span>;
};

export const DeliveryStatusBadge: React.FC<{
  status: DeliveryStatus;
  days?: number | null;
}> = ({ status, days }) => {
  const styles: Record<DeliveryStatus, string> = {
    'Delivered On Time': 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    'Delivered Early': 'bg-teal-50 text-teal-700 border border-teal-200',
    'Delivered Late': 'bg-rose-50 text-rose-700 border border-rose-200',
    Overdue: 'bg-red-100 text-red-800 border border-red-300',
    'On Track': 'bg-blue-50 text-blue-700 border border-blue-200',
    Cancelled: 'bg-slate-100 text-slate-500 border border-slate-200',
  };

  let label: string = status;
  if (status === 'Delivered Late' && days && days > 0) {
    label = `Late (+${days}d)`;
  } else if (status === 'Delivered Early' && days && days < 0) {
    label = `Early (${days}d)`;
  } else if (status === 'Overdue' && days && days > 0) {
    label = `Overdue (+${days}d)`;
  }

  return <span className={`${BASE_BADGE} ${styles[status]}`}>{label}</span>;
};

export const PaymentStatusBadge: React.FC<{ status: PaymentStatus }> = ({ status }) => {
  const styles: Record<PaymentStatus, string> = {
    Paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    'Partially Paid': 'bg-blue-50 text-blue-700 border border-blue-200',
    Unpaid: 'bg-slate-100 text-slate-700 border border-slate-200',
    Overdue: 'bg-rose-50 text-rose-700 border border-rose-200',
  };
  return <span className={`${BASE_BADGE} ${styles[status]}`}>{status}</span>;
};

export const SupplierStatusBadge: React.FC<{ status: SupplierStatus }> = ({ status }) => {
  const styles: Record<SupplierStatus, string> = {
    Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    'On Probation': 'bg-amber-50 text-amber-800 border border-amber-200',
    Inactive: 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  return <span className={`${BASE_BADGE} ${styles[status]}`}>{status}</span>;
};

export const SupplierTierBadge: React.FC<{ tier: SupplierTier }> = ({ tier }) => {
  const styles: Record<SupplierTier, string> = {
    Excellent: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    Good: 'bg-blue-50 text-blue-800 border border-blue-200',
    Average: 'bg-amber-50 text-amber-800 border border-amber-200',
    Poor: 'bg-rose-50 text-rose-800 border border-rose-200',
    'Insufficient Data': 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  return <span className={`${BASE_BADGE} ${styles[tier]}`}>{tier}</span>;
};
