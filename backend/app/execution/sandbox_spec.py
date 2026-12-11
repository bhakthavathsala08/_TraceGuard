"""Isolated execution specification & behavioral trace comparison (never executes untrusted code on server)."""

from __future__ import annotations

from typing import Any

from app.analysis.ast_analyzer import analyze_python_code
from app.analysis.test_inputs import extract_definitions_only, synthesize_test_inputs


def build_worker_execution_plan(code: str) -> dict[str, Any]:
    """
    Validate syntax statically and return an isolated Pyodide Web Worker execution bundle.
    Untrusted student code is NEVER executed on the application server.
    """
    ast_summary = analyze_python_code(code)
    if not ast_summary["valid"]:
        return {
            "execution_mode": "pyodide_web_worker",
            "server_execution": False,
            "valid": False,
            "syntax_errors": ast_summary["syntax_errors"],
            "limits": {"timeout_ms": 1500, "max_trace_events": 3000, "restricted_imports": True},
            "definitions_code": "",
            "test_inputs": [],
        }

    return {
        "execution_mode": "pyodide_web_worker",
        "server_execution": False,
        "valid": True,
        "syntax_errors": [],
        "limits": {"timeout_ms": 1500, "max_trace_events": 3000, "restricted_imports": True},
        "definitions_code": extract_definitions_only(code),
        "test_inputs": synthesize_test_inputs(code),
    }


def _norm(val: str | None) -> str:
    return (val or "").strip()


def compare_execution_traces(original_trace: dict[str, Any], mutated_trace: dict[str, Any]) -> dict[str, Any]:
    """Compare original vs mutated Pyodide execution traces deterministically."""
    orig_status = str(original_trace.get("status", "completed"))
    mut_status = str(mutated_trace.get("status", "completed"))
    orig_out = _norm(original_trace.get("stdout"))
    mut_out = _norm(mutated_trace.get("stdout"))
    orig_ret = _norm(original_trace.get("return_value"))
    mut_ret = _norm(mutated_trace.get("return_value"))
    orig_exc = original_trace.get("exception")
    mut_exc = mutated_trace.get("exception")

    diverged = False
    outcome = "Equivalent"
    reason = "Original and mutated traces produced identical outputs and termination status."

    if mut_status in ("timeout", "trace_limit") and orig_status == "completed":
        diverged = True
        outcome = "Non-termination"
        reason = f"Mutated execution hit safety bound ({mut_status}) while original completed."
    elif mut_exc and not orig_exc:
        diverged = True
        outcome = "Runtime Crash"
        reason = f"Mutated execution raised {mut_exc}."
    elif orig_out != mut_out:
        diverged = True
        outcome = "Selective Failure"
        reason = f"Stdout diverged: '{orig_out}' -> '{mut_out}'."
    elif orig_ret != mut_ret:
        diverged = True
        outcome = "Selective Failure"
        reason = f"Return value diverged: '{orig_ret}' -> '{mut_ret}'."
    elif orig_status != mut_status:
        diverged = True
        outcome = "Runtime Crash"
        reason = f"Execution status changed from '{orig_status}' to '{mut_status}'."

    orig_events = original_trace.get("events", []) or []
    mut_events = mutated_trace.get("events", []) or []
    orig_lines = [e.get("line") for e in orig_events if isinstance(e, dict)]
    mut_lines = [e.get("line") for e in mut_events if isinstance(e, dict)]

    return {
        "diverged": diverged,
        "outcome": outcome,
        "reason": reason,
        "original_event_count": int(original_trace.get("event_count", len(orig_events))),
        "mutated_event_count": int(mutated_trace.get("event_count", len(mut_events))),
        "original_lines_sample": orig_lines[:30],
        "mutated_lines_sample": mut_lines[:30],
    }
