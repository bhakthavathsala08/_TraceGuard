"""Initial demo data seeding for TraceGuard 2.0."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json

from sqlalchemy.orm import Session

from app.models.entities import Assessment, Notification, User
from app.security.auth import hash_password


def _iso(days_ago: int = 0, hours_ago: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days_ago, hours=hours_ago)
    return dt.isoformat()


def seed_demo_data(db: Session) -> None:
    """Populate realistic demo accounts and sample verified assessments when DB is empty."""
    if db.query(User).count() > 0:
        return

    demo_users = [
        ("STU-2026-001", "Aarav Sharma", "student@traceguard.edu", hash_password("Student123!"), "student", "CS-204 Algorithms & Data Structures"),
        ("TA-2026-001", "Dr. Maya Lin", "ta@traceguard.edu", hash_password("TA123456!"), "ta", "CS-204 Teaching Staff"),
        ("STU-2026-002", "Priya Nair", "priya.nair@traceguard.edu", hash_password("Student123!"), "student", "CS-204 Algorithms & Data Structures"),
        ("STU-2026-003", "Lucas Vance", "lucas.vance@traceguard.edu", hash_password("Student123!"), "student", "CS-204 Algorithms & Data Structures"),
        ("STU-2026-004", "Elena Rostova", "elena.rostova@traceguard.edu", hash_password("Student123!"), "student", "CS-204 Algorithms & Data Structures"),
    ]
    user_ids: dict[str, int] = {}
    for uid, name, email, pw_hash, role, inst in demo_users:
        u = User(
            student_uid=uid,
            name=name,
            email=email,
            password_hash=pw_hash,
            role=role,
            institution=inst,
            created_at=_iso(days_ago=14),
        )
        db.add(u)
        db.flush()
        user_ids[email] = u.id

    sample_code_1 = """def calculate_sum(n):
    total = 0
    for i in range(n):
        total += i
    return total

n = 5
print(calculate_sum(n))"""

    sample_code_2 = """def binary_search(arr, target):
    low = 0
    high = len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

print(binary_search([2, 5, 8, 12, 16, 23], 12))"""

    sample_code_3 = """def filter_valid_scores(scores, min_pass):
    passed = []
    for s in scores:
        if s >= min_pass and s <= 100:
            passed.append(s)
    return len(passed)

print(filter_valid_scores([45, 72, 88, 105, 60], 60))"""

    sample_code_4 = """def count_vowels(text):
    count = 0
    for ch in text.lower():
        if ch in 'aeiou':
            count += 1
    return count

print(count_vowels("TraceGuard"))"""

    def make_ast_summary(funcs, loops, conds, vars_list, lines):
        return json.dumps(
            {
                "valid": True,
                "syntax_errors": [],
                "functions": funcs,
                "function_count": len(funcs),
                "classes": [],
                "class_count": 0,
                "loop_count": loops,
                "conditional_count": conds,
                "variables": vars_list,
                "imports": [],
                "line_count": lines,
                "ast_nodes": [
                    {"type": "Module", "line": 1, "detail": f"{len(funcs)} function(s)"},
                    *[{"type": "FunctionDef", "line": 1, "detail": f} for f in funcs],
                ],
            }
        )

    def make_mut(mid, cat, line, orig, mut, desc):
        return {
            "id": mid,
            "category": cat,
            "line_number": line,
            "changed_lines": [line],
            "original_snippet": orig,
            "mutated_snippet": mut,
            "description": desc,
            "original_code": orig,
            "mutated_code": mut,
            "original_ast_node": {"type": "OriginalExpr", "line": line},
            "mutated_ast_node": {"type": "MutatedExpr", "line": line},
            "outcome_type": "Selective Failure",
        }

    def make_trace(lines, stdout, ret_val, status="completed"):
        return json.dumps(
            {
                "status": status,
                "stdout": stdout,
                "return_value": ret_val,
                "exception": None,
                "event_count": len(lines),
                "duration_ms": 14,
                "truncated": False,
                "events": [
                    {"step": idx + 1, "line": ln, "event": "line", "locals": {"i": idx, "total": sum(range(idx))}}
                    for idx, ln in enumerate(lines)
                ],
            }
        )

    mut1 = make_mut(
        "mut-seed-1",
        "Loop-Bound Change",
        3,
        "for i in range(n):",
        "for i in range(n + 1):",
        "Shifted loop upper bound from range(n) to range(n + 1), making iteration inclusive of n.",
    )
    mut2 = make_mut(
        "mut-seed-2",
        "Comparison Operator Change",
        4,
        "while low <= high:",
        "while low < high:",
        "Changed binary search loop guard from <= to <, skipping single-element intervals.",
    )
    mut3 = make_mut(
        "mut-seed-3",
        "Condition Inversion",
        4,
        "if s >= min_pass and s <= 100:",
        "if s >= min_pass or s <= 100:",
        "Changed compound logical conjunction (and) to disjunction (or).",
    )
    mut4 = make_mut(
        "mut-seed-4",
        "Accumulator Shift",
        2,
        "count = 0",
        "count = 1",
        "Shifted accumulator initial state from 0 to 1, introducing a constant +1 offset.",
    )

    seeded = [
        Assessment(
            student_id=user_ids["student@traceguard.edu"],
            title="calculate_sum.py — Range Accumulator",
            code=sample_code_1,
            ast_summary_json=make_ast_summary(["calculate_sum(n)"], 1, 0, ["total", "i", "n"], 8),
            selected_mutation_json=json.dumps(mut1),
            all_mutations_json=json.dumps([mut1]),
            filtered_mutations_json=json.dumps({"meaningful_mutations": [mut1], "discarded_mutations": []}),
            original_trace_json=make_trace([1, 7, 8, 2, 3, 4, 3, 4, 5], "10\n", "10"),
            mutated_trace_json=make_trace([1, 7, 8, 2, 3, 4, 3, 4, 5], "15\n", "15"),
            viva_questions_json=json.dumps(
                [
                    {
                        "id": "q1",
                        "type": "failure_mode_prediction",
                        "title": "Failure-Mode Prediction",
                        "duration_seconds": 60,
                        "prompt": "What will happen when this code is executed with the given input?",
                        "code_section": "for i in range(n + 1):\n    total += i",
                        "ast_difference": "Loop-Bound Change: range(n) -> range(n + 1)",
                        "verified_input": "n = 5",
                        "verified_original_output": "10",
                        "verified_mutated_output": "15",
                        "expected_outcome": "Output increases from 10 to 15 because i = 5 is included.",
                    },
                    {
                        "id": "q2",
                        "type": "input_sensitivity_pinpoint",
                        "title": "Input-Sensitivity Pinpoint",
                        "duration_seconds": 60,
                        "prompt": "Which input exposes the behavioral difference?",
                        "mutation_summary": mut1["description"],
                        "options": [
                            {"label": "A", "input": "n = 0", "diverges": False, "detail": "Both return 0"},
                            {"label": "B", "input": "n = 5", "diverges": True, "detail": "Original outputs 10, Mutated outputs 15"},
                            {"label": "C", "input": "n = -2", "diverges": False, "detail": "Both execute zero iterations and return 0"},
                        ],
                        "correct_option": "B",
                    },
                    {
                        "id": "q3",
                        "type": "why_check",
                        "title": "The Why Check",
                        "duration_seconds": 15,
                        "prompt": "Explain in one concise sentence why this mutation changes the program behavior.",
                        "expected_concepts": ["inclusive", "upper bound", "n + 1", "extra", "iteration", "range"],
                    },
                ]
            ),
            student_answers_json=json.dumps(
                {
                    "q1": "Instead of summing 0 through 4 (10), it includes 5 and outputs 15.",
                    "q2": "B",
                    "q3": "Changing range(n) to range(n + 1) includes n in the loop so total adds one extra iteration.",
                }
            ),
            answer_modes_json=json.dumps({"q1": "voice", "q2": "text", "q3": "voice"}),
            evaluation_json=json.dumps(
                {
                    "overall_status": "VERIFIED",
                    "score": 94.0,
                    "concept_gaps": [],
                    "question_evaluations": [
                        {"id": "q1", "verdict": "Correct Understanding", "feedback": "Accurately predicted output 15 vs 10 by tracing the extra iteration.", "score": 95, "mode": "voice"},
                        {"id": "q2", "verdict": "Correct Understanding", "feedback": "Correctly identified n = 5 as the diverging test input.", "score": 100, "mode": "text"},
                        {"id": "q3", "verdict": "Correct Understanding", "feedback": "Concise spoken explanation identifying the inclusive upper bound.", "score": 87, "mode": "voice"},
                    ],
                }
            ),
            status="completed",
            understanding_result="VERIFIED",
            score=94.0,
            viva_duration_seconds=78,
            voice_viva_status="transcribed",
            camera_viva_status="enabled",
            camera_consent=1,
            recording_retention_consent=0,
            ta_notes="Strong grasp of Python range half-open intervals.",
            reviewed_by=user_ids["ta@traceguard.edu"],
            created_at=_iso(days_ago=2, hours_ago=4),
            completed_at=_iso(days_ago=2, hours_ago=3),
        ),
        Assessment(
            student_id=user_ids["priya.nair@traceguard.edu"],
            title="binary_search.py — Loop Guard Boundary",
            code=sample_code_2,
            ast_summary_json=make_ast_summary(["binary_search(arr, target)"], 1, 2, ["low", "high", "mid", "arr", "target"], 14),
            selected_mutation_json=json.dumps(mut2),
            all_mutations_json=json.dumps([mut2]),
            filtered_mutations_json=json.dumps({"meaningful_mutations": [mut2], "discarded_mutations": []}),
            original_trace_json=make_trace([1, 2, 3, 4, 5, 6, 7], "3\n", "3"),
            mutated_trace_json=make_trace([1, 2, 3, 4, 12], "-1\n", "-1"),
            viva_questions_json=json.dumps([]),
            student_answers_json=json.dumps({"q1": "It still finds 12 because mid hits 12.", "q2": "A", "q3": "It makes the loop run one less time."}),
            answer_modes_json=json.dumps({"q1": "voice", "q2": "voice", "q3": "voice"}),
            evaluation_json=json.dumps(
                {
                    "overall_status": "CONCEPT GAP IDENTIFIED",
                    "score": 61.0,
                    "concept_gaps": ["Loop Termination Invariant (low <= high)", "Single-Element Search Interval"],
                    "question_evaluations": [
                        {"id": "q1", "verdict": "Conceptual Misunderstanding", "feedback": "Missed that targets located when low == high return -1.", "score": 45, "mode": "voice"},
                        {"id": "q2", "verdict": "Correct Understanding", "feedback": "Selected the boundary input where target sits at the final narrowed index.", "score": 90, "mode": "voice"},
                        {"id": "q3", "verdict": "Partially Correct Understanding", "feedback": "Noted fewer iterations but did not connect it to the low == high check.", "score": 48, "mode": "voice"},
                    ],
                }
            ),
            status="completed",
            understanding_result="CONCEPT GAP IDENTIFIED",
            score=61.0,
            viva_duration_seconds=102,
            voice_viva_status="transcribed",
            camera_viva_status="not_used",
            camera_consent=0,
            recording_retention_consent=0,
            ta_notes="Recommend reviewing loop invariant low <= high for single-element termination.",
            reviewed_by=user_ids["ta@traceguard.edu"],
            created_at=_iso(days_ago=1, hours_ago=8),
            completed_at=_iso(days_ago=1, hours_ago=7),
        ),
        Assessment(
            student_id=user_ids["lucas.vance@traceguard.edu"],
            title="filter_valid_scores.py — Boolean Compound Guard",
            code=sample_code_3,
            ast_summary_json=make_ast_summary(["filter_valid_scores(scores, min_pass)"], 1, 1, ["passed", "s", "scores", "min_pass"], 8),
            selected_mutation_json=json.dumps(mut3),
            all_mutations_json=json.dumps([mut3]),
            filtered_mutations_json=json.dumps({"meaningful_mutations": [mut3], "discarded_mutations": []}),
            original_trace_json=make_trace([1, 2, 3, 4, 5, 6], "3\n", "3"),
            mutated_trace_json=make_trace([1, 2, 3, 4, 5, 6], "5\n", "5"),
            viva_questions_json=json.dumps([]),
            student_answers_json=json.dumps({"q1": "Output stays 3.", "q2": "C", "q3": "or is almost the same as and here."}),
            answer_modes_json=json.dumps({"q1": "text", "q2": "text", "q3": "text"}),
            evaluation_json=json.dumps(
                {
                    "overall_status": "ORAL SPOT-CHECK RECOMMENDED",
                    "score": 34.0,
                    "concept_gaps": ["Boolean Logic Short-Circuit & Conjunction vs Disjunction", "Range Validation Predicates"],
                    "question_evaluations": [
                        {"id": "q1", "verdict": "Conceptual Misunderstanding", "feedback": "Actual mutated output is 5 because every score satisfies >= 60 or <= 100.", "score": 25, "mode": "text"},
                        {"id": "q2", "verdict": "Conceptual Misunderstanding", "feedback": "Did not identify the out-of-range test vector that triggers the disjunction.", "score": 30, "mode": "text"},
                        {"id": "q3", "verdict": "Missing Explanation", "feedback": "Explanation did not address how 'or' accepts values violating one bound.", "score": 47, "mode": "text"},
                    ],
                }
            ),
            status="completed",
            understanding_result="ORAL SPOT-CHECK RECOMMENDED",
            score=34.0,
            viva_duration_seconds=118,
            voice_viva_status="not_used",
            camera_viva_status="denied",
            camera_consent=0,
            recording_retention_consent=0,
            ta_notes="Schedule brief 3-minute live walkthrough of compound boolean range conditions.",
            reviewed_by=None,
            created_at=_iso(days_ago=1, hours_ago=2),
            completed_at=_iso(days_ago=1, hours_ago=1),
        ),
        Assessment(
            student_id=user_ids["elena.rostova@traceguard.edu"],
            title="count_vowels.py — Accumulator Initialization",
            code=sample_code_4,
            ast_summary_json=make_ast_summary(["count_vowels(text)"], 1, 1, ["count", "ch", "text"], 8),
            selected_mutation_json=json.dumps(mut4),
            all_mutations_json=json.dumps([mut4]),
            filtered_mutations_json=json.dumps({"meaningful_mutations": [mut4], "discarded_mutations": []}),
            original_trace_json=make_trace([1, 2, 3, 4, 5, 6], "4\n", "4"),
            mutated_trace_json=make_trace([1, 2, 3, 4, 5, 6], "5\n", "5"),
            viva_questions_json=json.dumps([]),
            student_answers_json=None,
            answer_modes_json=None,
            evaluation_json=None,
            status="pending_viva",
            understanding_result=None,
            score=None,
            viva_duration_seconds=0,
            voice_viva_status="not_used",
            camera_viva_status="not_used",
            camera_consent=0,
            recording_retention_consent=0,
            ta_notes="",
            reviewed_by=None,
            created_at=_iso(hours_ago=5),
            completed_at=None,
        ),
    ]
    for item in seeded:
        db.add(item)

    notifs = [
        Notification(user_id=user_ids["student@traceguard.edu"], title="Assessment Verified", message="Your voice viva for calculate_sum.py was marked VERIFIED (94%).", kind="success", is_read=0, created_at=_iso(days_ago=2)),
        Notification(user_id=user_ids["student@traceguard.edu"], title="15 Python Samples Ready", message="Explore Beginner, Intermediate, and Advanced Python samples in the Code Workspace.", kind="info", is_read=1, created_at=_iso(days_ago=1)),
        Notification(user_id=user_ids["ta@traceguard.edu"], title="Oral Spot-Check Recommended", message="Lucas Vance's submission (filter_valid_scores.py) flagged for a quick live check.", kind="warning", is_read=0, created_at=_iso(hours_ago=6)),
        Notification(user_id=user_ids["ta@traceguard.edu"], title="Pending Viva", message="Elena Rostova has a pending viva awaiting completion.", kind="info", is_read=0, created_at=_iso(hours_ago=5)),
    ]
    for n in notifs:
        db.add(n)
