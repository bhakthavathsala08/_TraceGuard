"""Code AST analysis, 6-category mutation generation, isolated execution specification, and trace comparison routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.analysis import analyze_python_code, extract_definitions_only, synthesize_test_inputs
from app.execution import build_worker_execution_plan, compare_execution_traces
from app.mutations import generate_controlled_mutations
from app.schemas.payloads import AnalyzeCodeRequest, CompareTracesRequest, ExecutePlanRequest
from app.security.auth import get_current_user

router = APIRouter(tags=["code"])


def _run_ast_and_mutations(code: str, title: str | None) -> dict[str, Any]:
    ast_summary = analyze_python_code(code)
    if not ast_summary["valid"]:
        return {
            "title": title,
            "ast_summary": ast_summary,
            "mutations": [],
            "test_inputs": [],
            "definitions_code": "",
        }

    mutations = generate_controlled_mutations(code, max_mutations=18)
    test_inputs = synthesize_test_inputs(code)
    definitions_code = extract_definitions_only(code)

    for m in mutations:
        m["definitions_mutated_code"] = extract_definitions_only(m["mutated_code"])

    return {
        "title": title,
        "ast_summary": ast_summary,
        "mutations": mutations,
        "test_inputs": test_inputs,
        "definitions_code": definitions_code,
    }


@router.post("/api/code/analyze")
def code_analyze(req: AnalyzeCodeRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Static AST analysis (syntax, functions, classes, loops, conditionals, variables, imports) + mutations."""
    return _run_ast_and_mutations(req.code, req.title)


@router.post("/api/analysis/ast")
def legacy_analyze_ast(req: AnalyzeCodeRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Backward-compatible alias for /api/code/analyze."""
    return _run_ast_and_mutations(req.code, req.title)


@router.post("/api/code/mutate")
def code_mutate(req: AnalyzeCodeRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Generate controlled AST mutations across all 6 TraceGuard 2.0 categories."""
    ast_summary = analyze_python_code(req.code)
    if not ast_summary["valid"]:
        return {"valid": False, "syntax_errors": ast_summary["syntax_errors"], "mutations": []}
    mutations = generate_controlled_mutations(req.code, max_mutations=18)
    for m in mutations:
        m["definitions_mutated_code"] = extract_definitions_only(m["mutated_code"])
    return {"valid": True, "syntax_errors": [], "mutations": mutations}


@router.post("/api/code/execute")
def code_execute_plan(req: ExecutePlanRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """
    Prepare isolated client-side Pyodide Web Worker execution bundle.
    Untrusted student code is NEVER executed directly on the FastAPI server.
    """
    return build_worker_execution_plan(req.code)


@router.post("/api/code/compare")
def code_compare(req: CompareTracesRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Compare original vs mutated Pyodide execution traces deterministically."""
    return compare_execution_traces(req.original_trace, req.mutated_trace)
