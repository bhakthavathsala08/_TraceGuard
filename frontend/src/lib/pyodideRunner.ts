import type { ExecutionTraceResult } from '../types';

const WORKER_EXEC_TIMEOUT_MS = 1500;
const MAX_TRACE_EVENTS = 3000;

class PyodideTracerRunner {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private msgId = 0;

  private spawnWorker(): Promise<void> {
    this.terminate();
    const w = new Worker('/pyodide-worker.js');
    this.worker = w;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const id = ++this.msgId;
      const bootTimeout = window.setTimeout(() => {
        reject(new Error('Pyodide WebAssembly initialization timed out.'));
      }, 25000);

      const onMsg = (ev: MessageEvent) => {
        if (ev.data?.id !== id) return;
        window.clearTimeout(bootTimeout);
        w.removeEventListener('message', onMsg);
        if (ev.data?.type === 'ready') {
          resolve();
        } else {
          reject(new Error(ev.data?.error || 'Failed to initialize Pyodide worker'));
        }
      };
      w.addEventListener('message', onMsg);
      w.postMessage({ id, type: 'init' });
    });

    return this.readyPromise;
  }

  async ensureReady(): Promise<void> {
    if (this.worker && this.readyPromise) {
      return this.readyPromise;
    }
    return this.spawnWorker();
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
    }
  }

  async runTraced(
    code: string,
    setupCode = '',
    callCode = ''
  ): Promise<ExecutionTraceResult> {
    await this.ensureReady();

    return new Promise<ExecutionTraceResult>((resolve) => {
      const w = this.worker;
      if (!w) {
        resolve({
          status: 'error',
          stdout: '',
          return_value: null,
          exception: 'Worker unavailable',
          event_count: 0,
          duration_ms: 0,
          truncated: false,
          events: [],
        });
        return;
      }

      const id = ++this.msgId;
      const start = performance.now();

      const timer = window.setTimeout(() => {
        // Hard 1500ms worker timeout: terminate runaway execution immediately
        w.removeEventListener('message', onMsg);
        this.terminate();
        resolve({
          status: 'timeout',
          stdout: '',
          return_value: null,
          exception: `Hard Worker Timeout: execution exceeded ${WORKER_EXEC_TIMEOUT_MS} ms limit`,
          event_count: MAX_TRACE_EVENTS,
          duration_ms: WORKER_EXEC_TIMEOUT_MS,
          truncated: true,
          events: [],
        });
      }, WORKER_EXEC_TIMEOUT_MS);

      const onMsg = (ev: MessageEvent) => {
        if (ev.data?.id !== id) return;
        window.clearTimeout(timer);
        w.removeEventListener('message', onMsg);
        if (ev.data?.type === 'result') {
          resolve(ev.data.result as ExecutionTraceResult);
        } else {
          resolve({
            status: 'error',
            stdout: '',
            return_value: null,
            exception: 'Unexpected worker response',
            event_count: 0,
            duration_ms: Math.round(performance.now() - start),
            truncated: false,
            events: [],
          });
        }
      };

      w.addEventListener('message', onMsg);
      w.postMessage({
        id,
        type: 'run',
        code,
        setupCode,
        callCode,
        maxEvents: MAX_TRACE_EVENTS,
      });
    });
  }
}

export const pyodideRunner = new PyodideTracerRunner();
