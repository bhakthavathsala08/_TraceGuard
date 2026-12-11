/* TraceGuard Isolated Pyodide Execution & sys.settrace Worker */

let pyodideReady = false;
let pyodide = null;

async function ensurePyodide() {
  if (pyodideReady && pyodide) return pyodide;
  importScripts('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
  pyodide = await loadPyodide({
    indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
  });
  pyodideReady = true;
  return pyodide;
}

const TRACE_RUNNER_PY = `
import sys
import io
import json
import math
import random
import collections
import itertools
import functools
import heapq
import bisect
import string
import re

class _TraceLimitExceeded(Exception):
    pass

_ALLOWED_IMPORTS = {
    'math': math,
    'random': random,
    'collections': collections,
    'itertools': itertools,
    'functools': functools,
    'heapq': heapq,
    'bisect': bisect,
    'string': string,
    're': re,
}

def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = name.split('.')[0]
    if root in _ALLOWED_IMPORTS:
        return __import__(name, globals, locals, fromlist, level)
    raise ImportError(f"Import of '{name}' is restricted inside TraceGuard sandbox")

def _safe_repr(val, max_len=60):
    try:
        r = repr(val)
        if len(r) > max_len:
            return r[:max_len - 3] + '...'
        return r
    except Exception:
        return '<unprintable>'

def _run_traced(user_code, setup_code='', call_code='', max_events=3000):
    events = []
    stdout_buf = io.StringIO()
    status = 'completed'
    exception_msg = None
    return_value = None

    safe_builtins = {
        'abs': abs, 'all': all, 'any': any, 'bin': bin, 'bool': bool,
        'chr': chr, 'dict': dict, 'divmod': divmod, 'enumerate': enumerate,
        'filter': filter, 'float': float, 'format': format, 'frozenset': frozenset,
        'hex': hex, 'int': int, 'isinstance': isinstance, 'len': len,
        'list': list, 'map': map, 'max': max, 'min': min, 'next': next,
        'oct': oct, 'ord': ord, 'pow': pow, 'range': range, 'repr': repr,
        'reversed': reversed, 'round': round, 'set': set, 'slice': slice,
        'sorted': sorted, 'str': str, 'sum': sum, 'tuple': tuple, 'type': type,
        'zip': zip,
        'Exception': Exception, 'ValueError': ValueError, 'TypeError': TypeError,
        'IndexError': IndexError, 'KeyError': KeyError, 'ZeroDivisionError': ZeroDivisionError,
        'RuntimeError': RuntimeError,
        '__import__': _safe_import,
    }

    def _safe_print(*args, **kwargs):
        sep = kwargs.get('sep', ' ')
        end = kwargs.get('end', '\\n')
        stdout_buf.write(sep.join(str(a) for a in args) + end)

    safe_builtins['print'] = _safe_print

    namespace = {'__builtins__': safe_builtins, '__name__': '__main__'}

    full_source = user_code
    user_line_count = len(user_code.splitlines())
    harness_prefix_lines = 0
    if setup_code.strip():
        full_source = setup_code.strip() + '\\n' + full_source
        harness_prefix_lines = len(setup_code.strip().splitlines())
    if call_code.strip():
        full_source = full_source + '\\n' + call_code.strip()

    target_filename = '<traceguard_student>'
    last_return_val = None

    def tracer(frame, event, arg):
        nonlocal last_return_val
        if frame.f_code.co_filename != target_filename:
            return None
        if event not in ('line', 'call', 'return', 'exception'):
            return tracer

        if len(events) >= max_events:
            raise _TraceLimitExceeded(f"Exceeded {max_events} traced events limit")

        raw_lineno = frame.f_lineno
        mapped_line = raw_lineno - harness_prefix_lines
        if mapped_line < 1 or mapped_line > user_line_count:
            # Still count call/return inside student harness if relevant, skip out-of-range setup lines
            if event == 'return' and frame.f_code.co_name != '<module>':
                last_return_val = _safe_repr(arg)
            return tracer

        safe_locals = {}
        for k, v in frame.f_locals.items():
            if k.startswith('__') or callable(v):
                continue
            safe_locals[k] = _safe_repr(v)

        entry = {
            'step': len(events) + 1,
            'line': mapped_line,
            'event': event,
            'func': frame.f_code.co_name,
            'locals': safe_locals,
        }
        if event == 'return' and frame.f_code.co_name != '<module>':
            entry['return_val'] = _safe_repr(arg)
            last_return_val = entry['return_val']
        elif event == 'exception' and arg:
            entry['exception'] = f"{arg[0].__name__}: {arg[1]}"

        events.append(entry)
        return tracer

    compiled = None
    try:
        compiled = compile(full_source, target_filename, 'exec')
    except SyntaxError as se:
        return json.dumps({
            'status': 'error',
            'stdout': '',
            'return_value': None,
            'exception': f"SyntaxError: {se.msg} (line {se.lineno})",
            'event_count': 0,
            'truncated': False,
            'events': [],
        })

    old_trace = sys.gettrace()
    sys.settrace(tracer)
    try:
        exec(compiled, namespace, namespace)
        if '__tg_result__' in namespace:
            return_value = _safe_repr(namespace['__tg_result__'])
        elif last_return_val is not None:
            return_value = last_return_val
    except _TraceLimitExceeded as tle:
        status = 'trace_limit'
        exception_msg = str(tle)
    except Exception as exc:
        status = 'error'
        exception_msg = f"{type(exc).__name__}: {exc}"
    finally:
        sys.settrace(old_trace)

    return json.dumps({
        'status': status,
        'stdout': stdout_buf.getvalue(),
        'return_value': return_value,
        'exception': exception_msg,
        'event_count': len(events),
        'truncated': len(events) >= max_events,
        'events': events[:400],  # cap serialized payload size while keeping exact event_count
    })
`;

self.onmessage = async (event) => {
  const { id, type, code, setupCode, callCode, maxEvents } = event.data || {};
  if (type === 'init') {
    try {
      await ensurePyodide();
      pyodide.runPython(TRACE_RUNNER_PY);
      self.postMessage({ id, type: 'ready' });
    } catch (err) {
      self.postMessage({ id, type: 'init_error', error: String(err) });
    }
    return;
  }

  if (type === 'run') {
    const start = performance.now();
    try {
      await ensurePyodide();
      if (!pyodide.globals.get('_run_traced')) {
        pyodide.runPython(TRACE_RUNNER_PY);
      }
      pyodide.globals.set('__tg_user_code__', code || '');
      pyodide.globals.set('__tg_setup_code__', setupCode || '');
      pyodide.globals.set('__tg_call_code__', callCode || '');
      pyodide.globals.set('__tg_max_events__', maxEvents || 3000);

      const jsonStr = pyodide.runPython(
        `_run_traced(__tg_user_code__, __tg_setup_code__, __tg_call_code__, __tg_max_events__)`
      );
      const parsed = JSON.parse(jsonStr);
      parsed.duration_ms = Math.round(performance.now() - start);
      self.postMessage({ id, type: 'result', result: parsed });
    } catch (err) {
      self.postMessage({
        id,
        type: 'result',
        result: {
          status: 'error',
          stdout: '',
          return_value: null,
          exception: String(err),
          event_count: 0,
          duration_ms: Math.round(performance.now() - start),
          truncated: false,
          events: [],
        },
      });
    }
  }
};
