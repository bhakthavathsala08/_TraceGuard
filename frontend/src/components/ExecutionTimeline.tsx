import React from 'react';
import { Activity, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { ExecutionTraceResult } from '../types';

interface ExecutionTimelineProps {
  originalTrace: ExecutionTraceResult;
  mutatedTrace: ExecutionTraceResult;
}

function TraceColumn({
  title,
  trace,
  variant,
}: {
  title: string;
  trace: ExecutionTraceResult;
  variant: 'original' | 'mutated';
}) {
  const isOrig = variant === 'original';
  const events = trace?.events ?? [];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1628] overflow-hidden">
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 ${
          isOrig ? 'bg-teal-50/70 dark:bg-teal-950/30' : 'bg-orange-50/70 dark:bg-orange-950/30'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold text-navy-900 dark:text-slate-100">
          <Activity className={`h-4 w-4 ${isOrig ? 'text-teal-600' : 'text-orange-600'}`} />
          {title}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
          <span>{trace?.event_count ?? 0} events</span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {trace?.duration_ms ?? 0}ms
          </span>
        </div>
      </div>

      {/* Output & Status Summary */}
      <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
        <div>
          <div className="text-[11px] text-slate-400 font-medium">Execution Status</div>
          <div className="mt-0.5 font-semibold flex items-center gap-1">
            {trace?.status === 'completed' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-orange-600" />
            )}
            <span className="capitalize">{trace?.status ?? 'unknown'}</span>
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400 font-medium">Stdout / Return</div>
          <div className="mt-0.5 font-mono text-navy-900 dark:text-slate-100 truncate">
            {trace?.exception
              ? trace.exception
              : trace?.stdout?.trim() || trace?.return_value || '(none)'}
          </div>
        </div>
      </div>

      {/* Step-by-step sys.settrace timeline */}
      <div className="max-h-64 overflow-y-auto p-3 space-y-1.5">
        {events.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No line events recorded.</p>
        ) : (
          events.slice(0, 60).map((ev, idx) => {
            const localPairs = Object.entries(ev.locals || {}).slice(0, 4);
            return (
              <div
                key={`${ev.step}-${idx}`}
                className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-900/50 px-2.5 py-1.5 text-[11px] font-mono"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400">#{ev.step}</span>
                  <span className="rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 font-semibold text-navy-900 dark:text-slate-200">
                    L{ev.line}
                  </span>
                  <span className={ev.event === 'exception' ? 'text-orange-600 font-semibold' : 'text-teal-700 dark:text-teal-300'}>
                    {ev.event}
                  </span>
                </div>
                <div className="text-right text-slate-600 dark:text-slate-300 truncate">
                  {localPairs.map(([k, v]) => `${k}=${v}`).join(', ') || '—'}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ExecutionTimeline({ originalTrace, mutatedTrace }: ExecutionTimelineProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <TraceColumn title="Original Execution Trace (sys.settrace)" trace={originalTrace} variant="original" />
      <TraceColumn title="Mutated Execution Trace (sys.settrace)" trace={mutatedTrace} variant="mutated" />
    </div>
  );
}
