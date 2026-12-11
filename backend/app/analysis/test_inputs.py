"""AST-driven test input synthesis and definitions extractor for isolated Pyodide tracing."""

from __future__ import annotations

import ast


def extract_definitions_only(code: str) -> str:
    """Return only import/function/class definitions so test harnesses can invoke functions cleanly."""
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return code
    kept = [
        node
        for node in tree.body
        if isinstance(node, (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
    ]
    if not kept:
        return code
    mod = ast.Module(body=kept, type_ignores=[])
    return ast.unparse(mod)


def synthesize_test_inputs(code: str) -> list[dict[str, str]]:
    """
    Inspect submitted Python AST and produce concrete, runnable test input harnesses
    so the browser Pyodide Web Worker traces both original and mutated code across multiple inputs.
    """
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return []

    funcs = [n for n in tree.body if isinstance(n, ast.FunctionDef)]
    classes = [n for n in tree.body if isinstance(n, ast.ClassDef)]

    if not funcs:
        # Class-based or top-level script: run full script directly as baseline
        return [{"label": "Submitted Script Execution", "setup_code": "", "call_code": ""}]

    # If the file defines classes alongside functions, top-level driver code may instantiate them
    if classes:
        return [{"label": "Submitted Program Execution", "setup_code": "", "call_code": ""}]

    primary = funcs[0]
    top_calls: list[ast.Call] = []
    for stmt in tree.body:
        if not isinstance(stmt, (ast.FunctionDef, ast.ClassDef)):
            for node in ast.walk(stmt):
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                    if any(f.name == node.func.id for f in funcs):
                        top_calls.append(node)

    if top_calls:
        first_call = top_calls[0]
        target_name = first_call.func.id  # type: ignore[attr-defined]
        for f in funcs:
            if f.name == target_name:
                primary = f
                break

    args = [a.arg for a in primary.args.args]
    fname = primary.name
    inputs: list[dict[str, str]] = []

    if top_calls:
        sample_call = top_calls[0]
        top_assigns = [ast.unparse(stmt) for stmt in tree.body if isinstance(stmt, ast.Assign)]
        setup_prefix = "\n".join(top_assigns)
        call_expr = ast.unparse(sample_call)
        inputs.append(
            {
                "label": f"Submitted Input: {call_expr}",
                "setup_code": setup_prefix,
                "call_code": f"__tg_result__ = {call_expr}\nprint(__tg_result__)",
            }
        )

    if len(args) == 1:
        arg_name = args[0].lower()
        if any(k in arg_name for k in ("arr", "nums", "list", "scores", "items", "data")):
            candidates = [
                ("[5, 2, 9, 1, 5]", "[5, 2, 9, 1, 5]"),
                ("[10]", "[10]"),
                ("[]", "[]"),
            ]
        elif any(k in arg_name for k in ("text", "str", "s", "word", "name")):
            candidates = [
                ("'racecar'", "'racecar'"),
                ("'TraceGuard'", "'TraceGuard'"),
                ("''", "''"),
            ]
        else:
            candidates = [
                (f"{args[0]} = 5", "5"),
                (f"{args[0]} = 1", "1"),
                (f"{args[0]} = 0", "0"),
                (f"{args[0]} = 7", "7"),
            ]
        for label_txt, val_expr in candidates:
            call_str = f"{fname}({val_expr})"
            if not any(call_str in item["call_code"] or label_txt == item["label"] for item in inputs):
                inputs.append(
                    {
                        "label": label_txt if "=" in label_txt else f"{args[0]} = {val_expr}",
                        "setup_code": "",
                        "call_code": f"__tg_result__ = {call_str}\nprint(__tg_result__)",
                    }
                )
    elif len(args) == 2:
        a1, _a2 = args[0].lower(), args[1].lower()
        if any(k in a1 for k in ("arr", "nums", "list", "scores")):
            pairs = [
                ("[2, 5, 8, 12], 12", "[2, 5, 8, 12], 12"),
                ("[2, 5, 8, 12], 2", "[2, 5, 8, 12], 2"),
                ("[45, 72, 105], 60", "[45, 72, 105], 60"),
                ("[10], 10", "[10], 10"),
            ]
        else:
            pairs = [
                ("3, 5", "3, 5"),
                ("0, 0", "0, 0"),
                ("5, 2", "5, 2"),
                ("1, 4", "1, 4"),
            ]
        for lbl, expr in pairs:
            call_str = f"{fname}({expr})"
            if not any(call_str in item["call_code"] for item in inputs):
                inputs.append(
                    {
                        "label": f"({lbl})",
                        "setup_code": "",
                        "call_code": f"__tg_result__ = {call_str}\nprint(__tg_result__)",
                    }
                )
    else:
        if len(args) == 0:
            inputs.append({"label": f"{fname}()", "setup_code": "", "call_code": f"__tg_result__ = {fname}()\nprint(__tg_result__)"})
        else:
            ones = ", ".join("1" for _ in args)
            twos = ", ".join("3" for _ in args)
            zeros = ", ".join("0" for _ in args)
            for expr in (ones, twos, zeros):
                call_str = f"{fname}({expr})"
                if not any(call_str in item["call_code"] for item in inputs):
                    inputs.append(
                        {
                            "label": call_str,
                            "setup_code": "",
                            "call_code": f"__tg_result__ = {call_str}\nprint(__tg_result__)",
                        }
                    )

    return inputs[:4]
