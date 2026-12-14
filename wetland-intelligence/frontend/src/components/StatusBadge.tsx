import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalized = status.toLowerCase();
  let classes =
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  if (
    ['healthy', 'active', 'validated', 'completed', 'low', 'resolved', 'clean / oligotrophic'].includes(
      normalized
    )
  ) {
    classes =
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
  } else if (['moderate', 'moderately impacted', 'medium', 'under review', 'acknowledged', 'partial'].includes(normalized)) {
    classes =
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
  } else if (['degraded', 'high', 'polluted'].includes(normalized)) {
    classes =
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800';
  } else if (['critical', 'severely polluted', 'failed'].includes(normalized)) {
    classes =
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      {status}
    </span>
  );
};
