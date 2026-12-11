"""Controlled Python AST mutation engine covering all 6 TraceGuard 2.0 categories."""

from __future__ import annotations

import ast
import copy
from dataclasses import dataclass
from typing import Any

from app.analysis.ast_analyzer import node_to_summary


@dataclass
class MutationCandidate:
    id: str
    category: str
    line_number: int
    end_line_number: int
    changed_lines: list[int]
    original_snippet: str
    mutated_snippet: str
    description: str
    original_code: str
    mutated_code: str
    original_ast_node: dict[str, Any]
    mutated_ast_node: dict[str, Any]
    is_monotonic_counter: bool = False


def _find_node_by_path(tree: ast.AST, path: list[tuple[str, int | None]]) -> ast.AST | None:
    cur: Any = tree
    for field_name, index in path:
        cur = getattr(cur, field_name, None)
        if cur is None:
            return None
        if index is not None:
            if not isinstance(cur, list) or index >= len(cur):
                return None
            cur = cur[index]
    return cur if isinstance(cur, ast.AST) else None


def _collect_node_paths(tree: ast.AST) -> list[tuple[list[tuple[str, int | None]], ast.AST]]:
    results: list[tuple[list[tuple[str, int | None]], ast.AST]] = []

    def walk(node: ast.AST, path: list[tuple[str, int | None]]) -> None:
        results.append((path, node))
        for field_name, value in ast.iter_fields(node):
            if isinstance(value, ast.AST):
                walk(value, [*path, (field_name, None)])
            elif isinstance(value, list):
                for idx, item in enumerate(value):
                    if isinstance(item, ast.AST):
                        walk(item, [*path, (field_name, idx)])

    walk(tree, [])
    return results


def _compute_changed_lines(orig: str, mut: str, fallback_line: int) -> list[int]:
    o_lines = orig.splitlines()
    m_lines = mut.splitlines()
    changed = [idx + 1 for idx in range(max(len(o_lines), len(m_lines))) if (o_lines[idx] if idx < len(o_lines) else "") != (m_lines[idx] if idx < len(m_lines) else "")]
    return changed or [fallback_line]


def generate_controlled_mutations(code: str, max_mutations: int = 18) -> list[dict[str, Any]]:
    """
    Generate controlled AST mutations across all 6 required TraceGuard 2.0 categories:
    1. Boundary Shift
    2. Update Perturbation
    3. Condition Inversion
    4. Accumulator Shift
    5. Loop-Bound Change
    6. Comparison Operator Change
    """
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return []

    original_unparsed = ast.unparse(tree)
    paths = _collect_node_paths(tree)
    candidates: list[MutationCandidate] = []
    seen_mutated_codes: set[str] = set()
    counter = 1

    def add_candidate(
        category: str,
        orig_node: ast.AST,
        mut_tree: ast.AST,
        mut_node: ast.AST,
        description: str,
        is_monotonic: bool = False,
    ) -> None:
        nonlocal counter
        ast.fix_missing_locations(mut_tree)
        mut_code = ast.unparse(mut_tree)
        if mut_code == original_unparsed or mut_code in seen_mutated_codes:
            return
        seen_mutated_codes.add(mut_code)
        lineno = getattr(orig_node, "lineno", 1)
        end_lineno = getattr(orig_node, "end_lineno", lineno)
        candidates.append(
            MutationCandidate(
                id=f"mut-{counter}",
                category=category,
                line_number=lineno,
                end_line_number=end_lineno,
                changed_lines=_compute_changed_lines(original_unparsed, mut_code, lineno),
                original_snippet=ast.unparse(orig_node),
                mutated_snippet=ast.unparse(mut_node),
                description=description,
                original_code=original_unparsed,
                mutated_code=mut_code,
                original_ast_node=node_to_summary(orig_node, max_depth=2),
                mutated_ast_node=node_to_summary(mut_node, max_depth=2),
                is_monotonic_counter=is_monotonic,
            )
        )
        counter += 1

    # 1. Comparison Operator Changes (< <-> <=, > <-> >=, == <-> !=)
    cmp_swap = {
        ast.Lt: (ast.LtE, "<", "<="),
        ast.LtE: (ast.Lt, "<=", "<"),
        ast.Gt: (ast.GtE, ">", ">="),
        ast.GtE: (ast.Gt, ">=", ">"),
        ast.Eq: (ast.NotEq, "==", "!="),
        ast.NotEq: (ast.Eq, "!=", "=="),
    }
    for path, node in paths:
        if isinstance(node, ast.Compare):
            for op_idx, op in enumerate(node.ops):
                op_type = type(op)
                if op_type in cmp_swap:
                    new_op_cls, old_sym, new_sym = cmp_swap[op_type]
                    mut_tree = copy.deepcopy(tree)
                    target = _find_node_by_path(mut_tree, path)
                    if isinstance(target, ast.Compare):
                        target.ops[op_idx] = new_op_cls()
                        add_candidate(
                            "Comparison Operator Change",
                            node,
                            mut_tree,
                            target,
                            f"Changed comparison operator '{old_sym}' to '{new_sym}' on line {getattr(node, 'lineno', 1)}, shifting the acceptance condition.",
                        )

    # 2. Loop-Bound Changes (range(n) -> range(n + 1), range(a, b) -> range(a, b + 1) or range(a + 1, b))
    for path, node in paths:
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "range":
            if len(node.args) == 1:
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.Call):
                    stop_arg = target.args[0]
                    target.args[0] = ast.BinOp(left=stop_arg, op=ast.Add(), right=ast.Constant(value=1))
                    add_candidate(
                        "Loop-Bound Change",
                        node,
                        mut_tree,
                        target,
                        f"Shifted loop bound from '{ast.unparse(node)}' to '{ast.unparse(target)}' on line {getattr(node, 'lineno', 1)}, making the loop include the upper endpoint.",
                    )
            elif len(node.args) >= 2:
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.Call):
                    stop_arg = target.args[1]
                    target.args[1] = ast.BinOp(left=stop_arg, op=ast.Add(), right=ast.Constant(value=1))
                    add_candidate(
                        "Loop-Bound Change",
                        node,
                        mut_tree,
                        target,
                        f"Shifted loop stop bound from '{ast.unparse(node)}' to '{ast.unparse(target)}' on line {getattr(node, 'lineno', 1)}.",
                    )

    # 3. Boundary Shifts (index / slice / offset +/- 1 shifts like len(arr)-1 -> len(arr), mid+1 -> mid, or n-1 -> n)
    for path, node in paths:
        if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub)):
            if isinstance(node.right, ast.Constant) and node.right.value == 1 and not isinstance(node.right.value, bool):
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.BinOp):
                    if isinstance(node.op, ast.Sub):
                        # e.g. len(arr) - 1 -> len(arr) or n - 1 -> n - 2
                        target.right = ast.Constant(value=0)
                        desc = f"Shifted boundary offset '- 1' to '- 0' in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}."
                    else:
                        target.right = ast.Constant(value=0)
                        desc = f"Shifted boundary offset '+ 1' to '+ 0' in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}."
                    add_candidate("Boundary Shift", node, mut_tree, target, desc)
        elif isinstance(node, ast.Subscript) and isinstance(node.slice, ast.Constant) and isinstance(node.slice.value, int):
            idx_val = node.slice.value
            if idx_val in (0, -1):
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.Subscript):
                    new_idx = 1 if idx_val == 0 else 0
                    target.slice = ast.Constant(value=new_idx)
                    add_candidate(
                        "Boundary Shift",
                        node,
                        mut_tree,
                        target,
                        f"Shifted subscript index from {idx_val} to {new_idx} in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}.",
                    )

    # 4. Update Perturbations (+= 1 -> += 2, -= 1 -> -= 2, + 1 -> + 2)
    for path, node in paths:
        if isinstance(node, ast.AugAssign) and isinstance(node.op, (ast.Add, ast.Sub)):
            mut_tree = copy.deepcopy(tree)
            target = _find_node_by_path(mut_tree, path)
            if isinstance(target, ast.AugAssign):
                op_sym = "+=" if isinstance(node.op, ast.Add) else "-="
                if isinstance(target.value, ast.Constant) and isinstance(target.value.value, int) and not isinstance(target.value.value, bool):
                    old_val = target.value.value
                    new_val = old_val + 1 if old_val >= 0 else old_val - 1
                    target.value = ast.Constant(value=new_val)
                    add_candidate(
                        "Update Perturbation",
                        node,
                        mut_tree,
                        target,
                        f"Perturbed update step '{ast.unparse(node)}' to '{ast.unparse(target)}' ({op_sym} {old_val} -> {op_sym} {new_val}) on line {getattr(node, 'lineno', 1)}.",
                    )
                else:
                    target.value = ast.BinOp(left=target.value, op=ast.Add(), right=ast.Constant(value=1))
                    add_candidate(
                        "Update Perturbation",
                        node,
                        mut_tree,
                        target,
                        f"Perturbed accumulator update '{ast.unparse(node)}' to '{ast.unparse(target)}' on line {getattr(node, 'lineno', 1)}.",
                    )
        elif isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub)):
            if isinstance(node.right, ast.Constant) and node.right.value == 1 and not isinstance(node.right.value, bool):
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.BinOp):
                    target.right = ast.Constant(value=2)
                    sym = "+" if isinstance(node.op, ast.Add) else "-"
                    add_candidate(
                        "Update Perturbation",
                        node,
                        mut_tree,
                        target,
                        f"Perturbed arithmetic step '{sym} 1' to '{sym} 2' in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}.",
                    )

    # 5. Condition Inversions (and <-> or, if cond -> if not cond)
    for path, node in paths:
        if isinstance(node, ast.BoolOp):
            mut_tree = copy.deepcopy(tree)
            target = _find_node_by_path(mut_tree, path)
            if isinstance(target, ast.BoolOp):
                if isinstance(node.op, ast.And):
                    target.op = ast.Or()
                    desc = f"Inverted boolean conjunction 'and' to disjunction 'or' in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}."
                else:
                    target.op = ast.And()
                    desc = f"Inverted boolean disjunction 'or' to conjunction 'and' in '{ast.unparse(node)}' on line {getattr(node, 'lineno', 1)}."
                add_candidate("Condition Inversion", node, mut_tree, target, desc)
        elif isinstance(node, ast.If):
            mut_tree = copy.deepcopy(tree)
            target = _find_node_by_path(mut_tree, path)
            if isinstance(target, ast.If):
                if isinstance(target.test, ast.UnaryOp) and isinstance(target.test.op, ast.Not):
                    target.test = target.test.operand
                else:
                    target.test = ast.UnaryOp(op=ast.Not(), operand=target.test)
                add_candidate(
                    "Condition Inversion",
                    node.test,
                    mut_tree,
                    target.test,
                    f"Inverted branch condition '{ast.unparse(node.test)}' to '{ast.unparse(target.test)}' on line {getattr(node, 'lineno', 1)}.",
                )

    # 6. Accumulator Shifts (initializations 0 <-> 1)
    for path, node in paths:
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Constant):
            val = node.value.value
            if isinstance(val, int) and not isinstance(val, bool) and val in (0, 1):
                mut_tree = copy.deepcopy(tree)
                target = _find_node_by_path(mut_tree, path)
                if isinstance(target, ast.Assign):
                    new_val = 1 if val == 0 else 0
                    target.value = ast.Constant(value=new_val)
                    add_candidate(
                        "Accumulator Shift",
                        node,
                        mut_tree,
                        target,
                        f"Shifted initial state '{ast.unparse(node)}' to '{ast.unparse(target)}' ({val} -> {new_val}) on line {getattr(node, 'lineno', 1)}.",
                    )

    # Round-robin across all 6 categories for balanced variety
    categories_order = [
        "Boundary Shift",
        "Comparison Operator Change",
        "Loop-Bound Change",
        "Condition Inversion",
        "Update Perturbation",
        "Accumulator Shift",
    ]
    by_cat: dict[str, list[MutationCandidate]] = {}
    for c in candidates:
        by_cat.setdefault(c.category, []).append(c)

    ordered: list[MutationCandidate] = []
    while len(ordered) < max_mutations and any(by_cat.values()):
        for cat in categories_order:
            bucket = by_cat.get(cat, [])
            if bucket and len(ordered) < max_mutations:
                ordered.append(bucket.pop(0))

    return [
        {
            "id": c.id,
            "category": c.category,
            "line_number": c.line_number,
            "end_line_number": c.end_line_number,
            "changed_lines": c.changed_lines,
            "original_snippet": c.original_snippet,
            "mutated_snippet": c.mutated_snippet,
            "description": c.description,
            "original_code": c.original_code,
            "mutated_code": c.mutated_code,
            "original_ast_node": c.original_ast_node,
            "mutated_ast_node": c.mutated_ast_node,
            "is_monotonic_counter": c.is_monotonic_counter,
        }
        for c in ordered
    ]
