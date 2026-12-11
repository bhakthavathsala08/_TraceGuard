"""Python AST static analyzer extracting syntax, functions, classes, loops, conditionals, variables, imports, and tree."""

from __future__ import annotations

import ast
from typing import Any


def node_to_summary(node: ast.AST, max_depth: int = 3, depth: int = 0) -> dict[str, Any]:
    """Convert an AST node into a concise JSON-serializable summary tree."""
    info: dict[str, Any] = {
        "type": type(node).__name__,
        "line": getattr(node, "lineno", None),
    }
    if isinstance(node, ast.FunctionDef):
        info["detail"] = f"{node.name}({', '.join(a.arg for a in node.args.args)})"
    elif isinstance(node, ast.ClassDef):
        bases = [ast.unparse(b) for b in node.bases] if node.bases else []
        info["detail"] = f"class {node.name}({', '.join(bases)})" if bases else f"class {node.name}"
    elif isinstance(node, ast.Name):
        info["detail"] = node.id
    elif isinstance(node, ast.Constant):
        info["detail"] = repr(node.value)
    elif isinstance(node, ast.Compare):
        ops = ", ".join(type(o).__name__ for o in node.ops)
        info["detail"] = f"ops=[{ops}]"
    elif isinstance(node, ast.BoolOp):
        info["detail"] = type(node.op).__name__
    elif isinstance(node, ast.BinOp):
        info["detail"] = type(node.op).__name__
    elif isinstance(node, ast.AugAssign):
        info["detail"] = f"{type(node.op).__name__}="
    elif isinstance(node, ast.Call):
        func_name = ast.unparse(node.func)
        info["detail"] = f"{func_name}()"

    if depth < max_depth:
        children: list[dict[str, Any]] = []
        for child in ast.iter_child_nodes(node):
            if isinstance(child, (ast.Load, ast.Store, ast.Del)):
                continue
            children.append(node_to_summary(child, max_depth=max_depth, depth=depth + 1))
        if children:
            info["children"] = children[:14]
    return info


class _ASTMetricsVisitor(ast.NodeVisitor):
    def __init__(self) -> None:
        self.functions: list[dict[str, Any]] = []
        self.classes: list[dict[str, Any]] = []
        self.loop_count: int = 0
        self.conditional_count: int = 0
        self.variables: list[str] = []
        self._seen_vars: set[str] = set()
        self.imports: list[str] = []

    def _add_var(self, name: str) -> None:
        if name not in self._seen_vars:
            self._seen_vars.add(name)
            self.variables.append(name)

    def visit_ClassDef(self, node: ast.ClassDef) -> None:
        methods = [n.name for n in node.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
        self.classes.append(
            {
                "name": node.name,
                "line": node.lineno,
                "methods": methods,
            }
        )
        self.generic_visit(node)

    def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
        args = [a.arg for a in node.args.args]
        for a in args:
            if a != "self":
                self._add_var(a)
        self.functions.append(
            {
                "name": node.name,
                "args": args,
                "line": node.lineno,
                "signature": f"{node.name}({', '.join(args)})",
            }
        )
        self.generic_visit(node)

    def visit_For(self, node: ast.For) -> None:
        self.loop_count += 1
        self.generic_visit(node)

    def visit_While(self, node: ast.While) -> None:
        self.loop_count += 1
        self.generic_visit(node)

    def visit_If(self, node: ast.If) -> None:
        self.conditional_count += 1
        self.generic_visit(node)

    def visit_IfExp(self, node: ast.IfExp) -> None:
        self.conditional_count += 1
        self.generic_visit(node)

    def visit_Name(self, node: ast.Name) -> None:
        if isinstance(node.ctx, ast.Store):
            self._add_var(node.id)
        self.generic_visit(node)

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            self.imports.append(alias.name)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.module:
            self.imports.append(node.module)


def analyze_python_code(code: str) -> dict[str, Any]:
    """Parse and statically analyze submitted Python code using Python's ast module."""
    lines = code.splitlines()
    try:
        tree = ast.parse(code)
    except SyntaxError as err:
        return {
            "valid": False,
            "syntax_errors": [
                {
                    "line": err.lineno or 1,
                    "offset": err.offset or 1,
                    "message": err.msg,
                    "text": (err.text or "").rstrip("\n"),
                }
            ],
            "functions": [],
            "function_details": [],
            "function_count": 0,
            "classes": [],
            "class_details": [],
            "class_count": 0,
            "loop_count": 0,
            "conditional_count": 0,
            "variables": [],
            "imports": [],
            "line_count": len(lines),
            "ast_nodes": [],
            "ast_tree": None,
        }

    visitor = _ASTMetricsVisitor()
    visitor.visit(tree)

    top_nodes = [node_to_summary(stmt, max_depth=2) for stmt in tree.body[:25]]

    return {
        "valid": True,
        "syntax_errors": [],
        "functions": [f["signature"] for f in visitor.functions],
        "function_details": visitor.functions,
        "function_count": len(visitor.functions),
        "classes": [c["name"] for c in visitor.classes],
        "class_details": visitor.classes,
        "class_count": len(visitor.classes),
        "loop_count": visitor.loop_count,
        "conditional_count": visitor.conditional_count,
        "variables": visitor.variables,
        "imports": visitor.imports,
        "line_count": len(lines),
        "ast_nodes": top_nodes,
        "ast_tree": node_to_summary(tree, max_depth=4),
    }
