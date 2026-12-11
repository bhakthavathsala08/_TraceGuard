import { apiRequest } from './api';
import { pyodideRunner } from '../lib/pyodideRunner';
import type { ExecutionTraceResult } from '../types';

export const executionService = {
  prepareWorkerPlan: (code: string) =>
    apiRequest<{
      execution_mode: string;
      server_execution: boolean;
      valid: boolean;
      limits: { timeout_ms: number; max_trace_events: number; restricted_imports: boolean };
    }>('/api/code/execute', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  compareTraces: (original_trace: ExecutionTraceResult, mutated_trace: ExecutionTraceResult) =>
    apiRequest<{
      diverged: boolean;
      outcome: string;
      reason: string;
      original_event_count: number;
      mutated_event_count: number;
    }>('/api/code/compare', {
      method: 'POST',
      body: JSON.stringify({ original_trace, mutated_trace }),
    }),

  runInPyodideWorker: (code: string, setupCode = '', callCode = '') =>
    pyodideRunner.runTraced(code, setupCode, callCode),

  ensurePyodideReady: () => pyodideRunner.ensureReady(),
};
