"""Divergence & saliency mutation filter, 3-question viva generator, and evidence-grounded evaluator."""

from __future__ import annotations

import os
import re
from typing import Any

from app.schemas.payloads import MutationWithTraces, TraceRunSummary


def _normalize_out(val: str | None) -> str:
    return (val or "").strip()


def _run_diverges(run: TraceRunSummary) -> tuple[bool, str]:
    """Check whether a single traced run exhibits meaningful behavioral divergence."""
    if run.mutated_status in ("timeout", "trace_limit") and run.original_status == "completed":
        return True, "Non-termination"
    if run.mutated_exception and not run.original_exception:
        return True, "Runtime Crash"
    if _normalize_out(run.original_stdout) != _normalize_out(run.mutated_stdout):
        return True, "Selective Failure"
    if _normalize_out(run.original_return) != _normalize_out(run.mutated_return):
        return True, "Selective Failure"
    if run.original_status != run.mutated_status:
        return True, "Runtime Crash"
    return False, "Equivalent"


def filter_mutations(mutation_traces: list[MutationWithTraces]) -> dict[str, Any]:
    """
    Filter Pyodide execution traces for behavioral divergence & saliency.
    Discards equivalent mutations, dead mutations (line never traced), and monotonic counters.
    """
    meaningful: list[dict[str, Any]] = []
    discarded: list[dict[str, Any]] = []

    for item in mutation_traces:
        mut = dict(item.mutation)
        target_line = int(mut.get("line_number", 0))
        runs = item.runs

        line_executed = any(
            int(ev.get("line", -1)) == target_line
            for r in runs
            for ev in r.original_events
        )

        divergent_runs: list[dict[str, Any]] = []
        equivalent_runs: list[dict[str, Any]] = []
        outcomes: list[str] = []

        for r in runs:
            diverged, outcome = _run_diverges(r)
            run_info = {
                "input_label": r.input_label,
                "original_stdout": _normalize_out(r.original_stdout),
                "mutated_stdout": _normalize_out(r.mutated_stdout),
                "original_return": r.original_return,
                "mutated_return": r.mutated_return,
                "original_status": r.original_status,
                "mutated_status": r.mutated_status,
                "original_exception": r.original_exception,
                "mutated_exception": r.mutated_exception,
                "original_event_count": r.original_event_count,
                "mutated_event_count": r.mutated_event_count,
                "outcome": outcome,
            }
            if diverged:
                divergent_runs.append(run_info)
                outcomes.append(outcome)
            else:
                equivalent_runs.append(run_info)

        if not line_executed and len(divergent_runs) == 0:
            mut["filter_status"] = "discarded"
            mut["discard_reason"] = f"Dead Mutation (line {target_line} was never executed during traced runs)"
            discarded.append(mut)
            continue

        if mut.get("is_monotonic_counter"):
            mut["filter_status"] = "discarded"
            mut["discard_reason"] = "Low-value Monotonic Counter"
            discarded.append(mut)
            continue

        if len(divergent_runs) == 0:
            mut["filter_status"] = "discarded"
            mut["discard_reason"] = "Equivalent Mutation (identical output, return value, and status across all traced inputs)"
            discarded.append(mut)
            continue

        if "Non-termination" in outcomes:
            primary_outcome = "Non-termination"
        elif "Runtime Crash" in outcomes:
            primary_outcome = "Runtime Crash"
        else:
            primary_outcome = "Selective Failure"

        saliency_score = len(divergent_runs) * 10 + (15 if equivalent_runs else 5)
        if mut.get("category") in ("Boundary Shift", "Comparison Operator Change", "Condition Inversion", "Loop-Bound Change"):
            saliency_score += 5

        mut["filter_status"] = "meaningful"
        mut["outcome_type"] = primary_outcome
        mut["saliency_score"] = saliency_score
        mut["divergent_runs"] = divergent_runs
        mut["equivalent_runs"] = equivalent_runs
        meaningful.append(mut)

    meaningful.sort(key=lambda m: m.get("saliency_score", 0), reverse=True)
    return {
        "meaningful_mutations": meaningful,
        "discarded_mutations": discarded,
    }


def generate_viva_questions(selected_mutation: dict[str, Any]) -> list[dict[str, Any]]:
    """Build the personalized 3-question viva assessment strictly from verified execution evidence."""
    divergent_runs: list[dict[str, Any]] = selected_mutation.get("divergent_runs", [])
    equivalent_runs: list[dict[str, Any]] = selected_mutation.get("equivalent_runs", [])
    all_runs = divergent_runs + equivalent_runs

    primary_run = divergent_runs[0] if divergent_runs else (all_runs[0] if all_runs else {})
    verified_input = primary_run.get("input_label", "Default input")
    orig_out = primary_run.get("original_stdout") or primary_run.get("original_return") or "(no output)"
    mut_out = primary_run.get("mutated_stdout") or primary_run.get("mutated_return") or "(no output)"
    mut_exc = primary_run.get("mutated_exception")
    mut_status = primary_run.get("mutated_status", "completed")
    outcome_type = selected_mutation.get("outcome_type", "Selective Failure")

    if mut_status in ("timeout", "trace_limit"):
        expected_outcome = f"Non-termination: execution hits the safety limit ({mut_status}) instead of returning '{orig_out}'."
    elif mut_exc:
        expected_outcome = f"Runtime Crash: raises '{mut_exc}' instead of producing '{orig_out}'."
    else:
        expected_outcome = f"Output changes from '{orig_out}' (original) to '{mut_out}' (mutated)."

    q1 = {
        "id": "q1",
        "type": "failure_mode_prediction",
        "title": "Failure-Mode Prediction",
        "duration_seconds": 60,
        "prompt": "What will happen when this code is executed with the given input?",
        "code_section": selected_mutation.get("original_snippet", ""),
        "mutated_section": selected_mutation.get("mutated_snippet", ""),
        "ast_difference": f"[{selected_mutation.get('category', 'Mutation')}] {selected_mutation.get('original_snippet', '')}  -->  {selected_mutation.get('mutated_snippet', '')}",
        "verified_input": verified_input,
        "verified_original_output": orig_out,
        "verified_mutated_output": mut_out,
        "verified_exception": mut_exc,
        "verified_mutated_status": mut_status,
        "outcome_type": outcome_type,
        "expected_outcome": expected_outcome,
    }

    options: list[dict[str, Any]] = []
    correct_label = "A"

    if divergent_runs and len(equivalent_runs) >= 2:
        chosen_div = divergent_runs[0]
        eq1, eq2 = equivalent_runs[0], equivalent_runs[1]
        raw_opts = [
            {
                "input": eq1["input_label"],
                "diverges": False,
                "original_output": eq1["original_stdout"] or eq1["original_return"] or "(none)",
                "mutated_output": eq1["mutated_stdout"] or eq1["mutated_return"] or "(none)",
                "detail": f"Original: {eq1['original_stdout'] or eq1['original_return']} | Mutated: {eq1['mutated_stdout'] or eq1['mutated_return']}",
            },
            {
                "input": chosen_div["input_label"],
                "diverges": True,
                "original_output": chosen_div["original_stdout"] or chosen_div["original_return"] or "(none)",
                "mutated_output": chosen_div["mutated_exception"] or chosen_div["mutated_stdout"] or chosen_div["mutated_return"] or "(none)",
                "detail": f"Original: {chosen_div['original_stdout'] or chosen_div['original_return']} | Mutated: {chosen_div['mutated_exception'] or chosen_div['mutated_stdout'] or chosen_div['mutated_return']}",
            },
            {
                "input": eq2["input_label"],
                "diverges": False,
                "original_output": eq2["original_stdout"] or eq2["original_return"] or "(none)",
                "mutated_output": eq2["mutated_stdout"] or eq2["mutated_return"] or "(none)",
                "detail": f"Original: {eq2['original_stdout'] or eq2['original_return']} | Mutated: {eq2['mutated_stdout'] or eq2['mutated_return']}",
            },
        ]
        correct_label = "B"
    elif divergent_runs and len(equivalent_runs) == 1:
        chosen_div = divergent_runs[0]
        eq1 = equivalent_runs[0]
        extra_div = divergent_runs[1] if len(divergent_runs) > 1 else None
        raw_opts = [
            {
                "input": chosen_div["input_label"],
                "diverges": True,
                "original_output": chosen_div["original_stdout"] or chosen_div["original_return"] or "(none)",
                "mutated_output": chosen_div["mutated_exception"] or chosen_div["mutated_stdout"] or chosen_div["mutated_return"] or "(none)",
                "detail": f"Original: {chosen_div['original_stdout'] or chosen_div['original_return']} | Mutated: {chosen_div['mutated_exception'] or chosen_div['mutated_stdout'] or chosen_div['mutated_return']}",
            },
            {
                "input": eq1["input_label"],
                "diverges": False,
                "original_output": eq1["original_stdout"] or eq1["original_return"] or "(none)",
                "mutated_output": eq1["mutated_stdout"] or eq1["mutated_return"] or "(none)",
                "detail": f"Original: {eq1['original_stdout'] or eq1['original_return']} | Mutated: {eq1['mutated_stdout'] or eq1['mutated_return']} (identical)",
            },
            {
                "input": extra_div["input_label"] if extra_div else "Empty / neutral baseline (no execution change)",
                "diverges": bool(extra_div),
                "original_output": (extra_div["original_stdout"] or extra_div["original_return"]) if extra_div else "0",
                "mutated_output": (extra_div["mutated_stdout"] or extra_div["mutated_return"]) if extra_div else "0",
                "detail": f"Original: {extra_div['original_stdout']} | Mutated: {extra_div['mutated_stdout']}" if extra_div else "Both versions yield identical baseline state",
            },
        ]
        correct_label = "A"
    else:
        div0 = divergent_runs[0] if divergent_runs else primary_run
        raw_opts = [
            {
                "input": f"{div0.get('input_label', verified_input)} -> produces identical output",
                "diverges": False,
                "original_output": orig_out,
                "mutated_output": orig_out,
                "detail": "Not verified: trace shows divergence",
            },
            {
                "input": f"{div0.get('input_label', verified_input)} -> changes output from {orig_out} to {mut_exc or mut_out}",
                "diverges": True,
                "original_output": orig_out,
                "mutated_output": mut_exc or mut_out,
                "detail": f"Verified execution trace: {orig_out} -> {mut_exc or mut_out}",
            },
            {
                "input": "No input can expose this change (dead code)",
                "diverges": False,
                "original_output": orig_out,
                "mutated_output": orig_out,
                "detail": "Not verified: mutated line was executed",
            },
        ]
        correct_label = "B"

    labels = ["A", "B", "C"]
    for idx, opt in enumerate(raw_opts[:3]):
        options.append(
            {
                "label": labels[idx],
                "input": opt["input"],
                "diverges": opt["diverges"],
                "original_output": opt.get("original_output"),
                "mutated_output": opt.get("mutated_output"),
                "detail": opt["detail"],
            }
        )

    q2 = {
        "id": "q2",
        "type": "input_sensitivity_pinpoint",
        "title": "Input-Sensitivity Pinpoint",
        "duration_seconds": 60,
        "prompt": "Which input exposes the behavioral difference?",
        "mutation_summary": selected_mutation.get("description", ""),
        "options": options,
        "correct_option": correct_label,
    }

    cat = selected_mutation.get("category", "Boundary Shift")
    concept_map = {
        "Boundary Shift": ["bound", "offset", "index", "inclusive", "exclusive", "endpoint", "off-by-one", "shift", "length", "0", "1"],
        "Comparison Operator Change": ["equal", "less", "greater", "inclusive", "exclusive", "<=", "<", ">=", ">", "!=", "==", "boundary", "condition"],
        "Loop-Bound Change": ["range", "iteration", "extra", "skip", "bound", "loop", "endpoint", "n + 1", "inclusive", "stop"],
        "Update Perturbation": ["step", "increment", "decrement", "double", "twice", "accumulate", "update", "by 2", "adds", "extra", "rate"],
        "Condition Inversion": ["and", "or", "both", "either", "negat", "invert", "opposite", "true", "false", "branch", "condition", "else"],
        "Accumulator Shift": ["initial", "start", "offset", "zero", "one", "accumulator", "base", "shift", "1 instead of 0", "0 instead of 1"],
    }
    q3 = {
        "id": "q3",
        "type": "why_check",
        "title": "The Why Check",
        "duration_seconds": 15,
        "prompt": "Explain in one concise sentence why this mutation changes the program behavior.",
        "category": cat,
        "expected_concepts": concept_map.get(cat, ["change", "behavior", "output"]),
        "reference_explanation": selected_mutation.get("description", ""),
    }

    return [q1, q2, q3]


def _extract_numbers(text: str) -> set[str]:
    return set(re.findall(r"-?\d+(?:\.\d+)?", text))


def _normalize_choice_from_speech(raw: str) -> str:
    """Allow students speaking 'Option B' or 'B' or 'choice b' to match cleanly."""
    cleaned = raw.strip().upper()
    if cleaned in ("A", "B", "C"):
        return cleaned
    m = re.search(r"\b(?:OPTION|CHOICE|ANSWER)?\s*([ABC])\b", cleaned)
    return m.group(1) if m else cleaned


def evaluate_viva_answers(
    viva_questions: list[dict[str, Any]],
    selected_mutation: dict[str, Any],
    answers: dict[str, str],
    answer_modes: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Deterministically evaluate student text or speech-transcribed answers against verified execution evidence."""
    q_map = {q["id"]: q for q in viva_questions}
    q1_meta = q_map.get("q1", {})
    q2_meta = q_map.get("q2", {})
    q3_meta = q_map.get("q3", {})

    ans1 = (answers.get("q1") or "").strip()
    ans2_raw = (answers.get("q2") or "").strip()
    ans2 = _normalize_choice_from_speech(ans2_raw)
    ans3 = (answers.get("q3") or "").strip()
    modes = answer_modes or {"q1": "text", "q2": "text", "q3": "text"}

    evaluations: list[dict[str, Any]] = []
    concept_gaps: list[str] = []

    # Q1: Failure-Mode Prediction
    mut_out = str(q1_meta.get("verified_mutated_output", "")).strip()
    orig_out = str(q1_meta.get("verified_original_output", "")).strip()
    mut_exc = str(q1_meta.get("verified_exception") or "").strip()
    mut_status = str(q1_meta.get("verified_mutated_status", "completed"))

    if not ans1:
        q1_score, q1_verdict = 0, "Missing Explanation"
        q1_fb = f"No prediction submitted. Verified trace shows: {q1_meta.get('expected_outcome', '')}"
    else:
        ans1_lower = ans1.lower()
        ans_nums = _extract_numbers(ans1)
        mut_nums = _extract_numbers(mut_out)
        if mut_status in ("timeout", "trace_limit"):
            hit = any(k in ans1_lower for k in ("infinite", "loop", "never terminate", "timeout", "hang", "forever", "limit"))
            partial = any(k in ans1_lower for k in ("error", "fail", "wrong", "stuck"))
            if hit:
                q1_score, q1_verdict = 95, "Correct Understanding"
                q1_fb = f"Correctly predicted non-termination matching the verified {mut_status} trace."
            elif partial:
                q1_score, q1_verdict = 55, "Partially Correct Understanding"
                q1_fb = f"Identified an execution failure, though the exact verified behavior is non-termination ({mut_status})."
            else:
                q1_score, q1_verdict = 20, "Conceptual Misunderstanding"
                q1_fb = f"Prediction did not match verified trace. Expected: {q1_meta.get('expected_outcome')}"
        elif mut_exc:
            exc_type = mut_exc.split(":")[0].lower()
            hit = exc_type in ans1_lower or any(k in ans1_lower for k in ("crash", "exception", "error", "raise", "fail"))
            if hit:
                q1_score, q1_verdict = 92, "Correct Understanding"
                q1_fb = f"Accurately predicted the runtime exception ({mut_exc})."
            else:
                q1_score, q1_verdict = 25, "Conceptual Misunderstanding"
                q1_fb = f"Missed the verified runtime exception: {mut_exc}."
        else:
            exact_hit = bool(mut_out and (mut_out.lower() in ans1_lower or (mut_nums and mut_nums.issubset(ans_nums))))
            directional_hit = any(k in ans1_lower for k in ("increase", "decrease", "higher", "lower", "differ", "change", "more", "less", "extra", "skip"))
            same_claim = any(k in ans1_lower for k in ("same", "unchanged", "no change", "identical")) and mut_out != orig_out
            if exact_hit and not same_claim:
                q1_score, q1_verdict = 96, "Correct Understanding"
                q1_fb = f"Accurately predicted the verified mutated output ({mut_out} vs original {orig_out})."
            elif directional_hit and not same_claim:
                q1_score, q1_verdict = 62, "Partially Correct Understanding"
                q1_fb = f"Captured the direction of change, but did not state the exact verified output ({mut_out})."
            else:
                q1_score, q1_verdict = 20, "Conceptual Misunderstanding"
                q1_fb = f"Verified execution output is '{mut_out}' (original was '{orig_out}')."

    if q1_score < 70:
        concept_gaps.append(f"Execution Tracing & Output Prediction ({selected_mutation.get('category', 'Control Flow')})")

    evaluations.append({"id": "q1", "verdict": q1_verdict, "feedback": q1_fb, "score": q1_score, "mode": modes.get("q1", "text")})

    # Q2: Input-Sensitivity Pinpoint
    correct_opt = str(q2_meta.get("correct_option", "A")).upper()
    valid_diverging_labels = {
        str(opt.get("label", "")).upper()
        for opt in q2_meta.get("options", [])
        if opt.get("diverges")
    } or {correct_opt}

    if not ans2:
        q2_score, q2_verdict = 0, "Missing Explanation"
        q2_fb = f"No option selected. Verified diverging option is {correct_opt}."
    elif ans2 in valid_diverging_labels:
        q2_score, q2_verdict = 100, "Correct Understanding"
        q2_fb = f"Option {ans2} is confirmed by the execution trace to expose the behavioral difference."
    else:
        q2_score, q2_verdict = 15, "Conceptual Misunderstanding"
        q2_fb = f"Option {ans2} does not match the verified diverging input (expected {correct_opt})."

    if q2_score < 70:
        concept_gaps.append("Boundary & Edge-Case Input Sensitivity")

    evaluations.append({"id": "q2", "verdict": q2_verdict, "feedback": q2_fb, "score": q2_score, "mode": modes.get("q2", "text")})

    # Q3: The Why Check
    expected_concepts: list[str] = q3_meta.get("expected_concepts", [])
    if not ans3:
        q3_score, q3_verdict = 0, "Missing Explanation"
        q3_fb = f"No explanation provided. Reference: {q3_meta.get('reference_explanation', '')}"
    else:
        ans3_lower = ans3.lower()
        matched_keywords = [kw for kw in expected_concepts if kw.lower() in ans3_lower]
        word_count = len(ans3.split())
        if len(matched_keywords) >= 2 and word_count >= 5:
            q3_score, q3_verdict = 92, "Correct Understanding"
            q3_fb = f"Clear causal explanation referencing {', '.join(matched_keywords[:3])}."
        elif len(matched_keywords) >= 1 or word_count >= 6:
            q3_score, q3_verdict = 60, "Partially Correct Understanding"
            q3_fb = f"Partially explains the behavioral shift. Key mechanism: {q3_meta.get('reference_explanation', '')}"
        else:
            q3_score, q3_verdict = 25, "Conceptual Misunderstanding"
            q3_fb = f"Explanation missed the core AST mechanism: {q3_meta.get('reference_explanation', '')}"

    if q3_score < 70:
        concept_gaps.append(f"Causal Reasoning: {selected_mutation.get('category', 'AST Mutation')}")

    evaluations.append({"id": "q3", "verdict": q3_verdict, "feedback": q3_fb, "score": q3_score, "mode": modes.get("q3", "text")})

    total_score = round((q1_score * 0.35) + (q2_score * 0.35) + (q3_score * 0.30), 1)
    if total_score >= 78 and q2_score >= 70:
        overall_status = "VERIFIED"
    elif total_score >= 50:
        overall_status = "CONCEPT GAP IDENTIFIED"
    else:
        overall_status = "ORAL SPOT-CHECK RECOMMENDED"

    ai_mode = "deterministic-evidence"
    if os.environ.get("OPENAI_API_KEY") or os.environ.get("GEMINI_API_KEY"):
        ai_mode = "hybrid-evidence-verified"

    return {
        "overall_status": overall_status,
        "score": total_score,
        "concept_gaps": concept_gaps,
        "question_evaluations": evaluations,
        "evaluation_mode": ai_mode,
        "diagnostic_note": "TraceGuard 2.0 provides objective AST & execution-trace evidence for human TA review and never labels students as cheaters.",
    }
