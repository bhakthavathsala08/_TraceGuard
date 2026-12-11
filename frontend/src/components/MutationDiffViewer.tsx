import React from 'react';
import { ArrowRight, Code2 } from 'lucide-react';
import type { MutationItem } from '../types';
import { CategoryBadge } from './StatusBadge';

interface MutationDiffViewerProps {
  mutation: MutationItem;
}

export function MutationDiffViewer({ mutation }: MutationDiffViewerProps) {
  const origLines = mutation.original_code.split('\n');
  const mutLines = mutation.mutated_code.split('\n');
  const maxLen = Math.max(origLines.length, mutLines.length);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-[#0B1628] border border-slate-200 dark:border-slate-800 p-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CategoryBadge category={mutation.category} />
            <span className="text-xs font-mono text-slate-500">Line {mutation.line_number}</span>
            {mutation.outcome_type && (
              <span className="rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 px-2 py-0.5 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                {mutation.outcome_type}
              </span>
            )}
          </div>
          <p className="text-sm text-navy-900 dark:text-slate-200 font-medium">{mutation.description}</p>
        </div>
      </div>

      {/* Exact modified AST node comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1628] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Original AST Node ({mutation.original_ast_node?.type})
          </div>
          <code className="block font-mono text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-lg px-2.5 py-1.5 break-all">
            {mutation.original_snippet}
          </code>
        </div>
        <div className="rounded-xl border border-orange-200 dark:border-orange-900/60 bg-white dark:bg-[#0B1628] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-500 mb-1 flex items-center gap-1">
            <ArrowRight className="h-3 w-3" />
            Mutated AST Node ({mutation.mutated_ast_node?.type})
          </div>
          <code className="block font-mono text-xs text-orange-700 dark:text-orange-300 bg-orange-50/70 dark:bg-orange-950/40 rounded-lg px-2.5 py-1.5 break-all">
            {mutation.mutated_snippet}
          </code>
        </div>
      </div>

      {/* Side-by-side code diff */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0B1628]">
          <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-navy-900 dark:text-slate-200">
            <Code2 className="h-3.5 w-3.5 text-teal-600" />
            Original Program
          </div>
          <div className="p-2 font-mono text-xs overflow-x-auto">
            {Array.from({ length: maxLen }).map((_, idx) => {
              const line = origLines[idx] ?? '';
              const changed = line !== (mutLines[idx] ?? '');
              return (
                <div
                  key={idx}
                  className={`flex gap-3 px-2 py-0.5 rounded ${
                    changed ? 'bg-emerald-50 dark:bg-emerald-950/40 border-l-2 border-emerald-500' : ''
                  }`}
                >
                  <span className="w-6 text-right text-slate-400 select-none">{idx + 1}</span>
                  <pre className="whitespace-pre text-slate-800 dark:text-slate-200">{line}</pre>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0B1628]">
          <div className="flex items-center gap-2 px-3 py-2 bg-orange-50/70 dark:bg-orange-950/30 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-orange-800 dark:text-orange-300">
            <Code2 className="h-3.5 w-3.5 text-orange-600" />
            Mutated Program (Controlled AST Shift)
          </div>
          <div className="p-2 font-mono text-xs overflow-x-auto">
            {Array.from({ length: maxLen }).map((_, idx) => {
              const line = mutLines[idx] ?? '';
              const changed = line !== (origLines[idx] ?? '');
              return (
                <div
                  key={idx}
                  className={`flex gap-3 px-2 py-0.5 rounded ${
                    changed ? 'bg-orange-50 dark:bg-orange-950/50 border-l-2 border-orange-500' : ''
                  }`}
                >
                  <span className="w-6 text-right text-slate-400 select-none">{idx + 1}</span>
                  <pre className="whitespace-pre text-slate-800 dark:text-slate-200">{line}</pre>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
