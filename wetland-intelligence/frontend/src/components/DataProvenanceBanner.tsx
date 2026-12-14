import React from 'react';
import { Database, Info } from 'lucide-react';

interface Props {
  isDemonstration?: boolean;
  latestDate?: string | null;
  source?: string;
}

export const DataProvenanceBanner: React.FC<Props> = ({
  isDemonstration = true,
  latestDate,
  source = 'Ramsar RSIS, ESA Sentinel-2 & Global Wetlands Watch Reference Benchmarks',
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
      <div className="flex items-center gap-2">
        <Database className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <span className="font-semibold tracking-wide">
          {isDemonstration ? 'DEMONSTRATION DATA' : 'OBSERVED REGISTRY DATA'}
        </span>
        <span className="text-emerald-800/80 dark:text-emerald-300/80">• {source}</span>
      </div>
      <div className="flex items-center gap-1.5 font-medium">
        <Info className="h-3.5 w-3.5" />
        <span>Latest Dataset Date: {latestDate || '2025-11-29'} (Not claimed as live satellite feed)</span>
      </div>
    </div>
  );
};
