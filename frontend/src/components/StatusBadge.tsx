import React from 'react';
import { CheckCircle2, AlertTriangle, Clock, ShieldAlert, Sparkles } from 'lucide-react';

export function UnderstandingBadge({ status }: { status: string | null | undefined }) {
  if (!status || status === 'pending_viva') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
        <Clock className="h-3.5 w-3.5 text-slate-500" />
        Pending Viva
      </span>
    );
  }
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        VERIFIED
      </span>
    );
  }
  if (status === 'CONCEPT GAP IDENTIFIED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5 text-orange-500" />
        CONCEPT GAP IDENTIFIED
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-2.5 py-1 text-xs font-semibold text-orange-700 dark:text-orange-300">
      <ShieldAlert className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
      ORAL SPOT-CHECK RECOMMENDED
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  const styles: Record<string, string> = {
    'Boundary Shift': 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    'Update Perturbation': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    'Condition Inversion': 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    'Accumulator Shift': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    'Accumulator / Bound Shift': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    'Loop-Bound Change': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    'Comparison Operator Change': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${styles[category] ?? 'bg-slate-100 text-slate-700 border-slate-200'}`}>
      <Sparkles className="h-3 w-3" />
      {category}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: string }) {
  if (verdict === 'Correct Understanding') {
    return <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{verdict}</span>;
  }
  if (verdict === 'Partially Correct Understanding') {
    return <span className="rounded-full bg-amber-100 dark:bg-amber-900/50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">{verdict}</span>;
  }
  if (verdict === 'Conceptual Misunderstanding') {
    return <span className="rounded-full bg-orange-100 dark:bg-orange-900/50 px-2.5 py-0.5 text-xs font-semibold text-orange-800 dark:text-orange-300">{verdict}</span>;
  }
  return <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">{verdict}</span>;
}
