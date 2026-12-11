"""Comprehensive automated tests for TraceGuard 2.0 backend modules and REST endpoints."""

from __future__ import annotations

import asyncio
import os
from pathlib import Path
import tempfile
import httpx

# Isolate test database and media storage
_tmp_dir = Path(tempfile.gettempdir()) / "traceguard_2_test_artifacts"
_tmp_dir.mkdir(parents=True, exist_ok=True)
_tmp_db = _tmp_dir / "traceguard2_test.db"
if _tmp_db.exists():
    _tmp_db.unlink()
os.environ["TRACEGUARD_DB_PATH"] = str(_tmp_db)
os.environ["TRACEGUARD_MEDIA_DIR"] = str(_tmp_dir / "media")

from app.analysis import analyze_python_code  # noqa: E402
from app.database import init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.mutations import generate_controlled_mutations  # noqa: E402


SAMPLE_CODE = """class Accumulator:
    def __init__(self, start=0):
        self.start = start

def calculate_sum(n):
    total = 0
    for i in range(n):
        total += i
    return total

n = 5
print(calculate_sum(n))
"""


def test_ast_analysis_classes_imports_and_syntax_errors():
    res = analyze_python_code(
        "import math\nclass Demo:\n    def run(self, x):\n        if x > 0:\n            return x\n"
    )
    assert res["valid"] is True
    assert res["class_count"] == 1
    assert "Demo" in res["classes"]
    assert "math" in res["imports"]
    assert res["function_count"] == 1
    assert res["conditional_count"] == 1

    bad = analyze_python_code("def broken(:\n  pass")
    assert bad["valid"] is False
    assert len(bad["syntax_errors"]) == 1


def test_controlled_mutations_all_six_categories():
    code = """def check_score(arr, limit):
    total = 0
    high = len(arr) - 1
    if high >= 0 and high < limit:
        total += 1
    for i in range(limit):
        total += i
    return total
"""
    muts = generate_controlled_mutations(code, max_mutations=25)
    cats = {m["category"] for m in muts}
    assert "Boundary Shift" in cats
    assert "Update Perturbation" in cats
    assert "Condition Inversion" in cats
    assert "Accumulator Shift" in cats
    assert "Loop-Bound Change" in cats
    assert "Comparison Operator Change" in cats


def test_end_to_end_traceguard2_api_flow():
    async def _run():
        init_db()
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Health check
            h = await client.get("/api/health")
            assert h.status_code == 200
            assert h.json()["version"] == "2.0.0"

            # 2. Demo student login
            login_res = await client.post("/api/auth/login", json={"email": "student@traceguard.edu", "password": "Student123!"})
            assert login_res.status_code == 200
            student_token = login_res.json()["access_token"]
            student_id = login_res.json()["user"]["id"]
            headers = {"Authorization": f"Bearer {student_token}"}

            # 3. Register second student & verify logout revokes token
            reg_res = await client.post(
                "/api/auth/register",
                json={"name": "Test Learner", "email": "learner2@traceguard.edu", "password": "Password123!", "role": "student"},
            )
            assert reg_res.status_code == 200
            other_token = reg_res.json()["access_token"]
            other_headers = {"Authorization": f"Bearer {other_token}"}

            # 4. Code analyze, mutate, and isolated execute spec (no server execution)
            ast_res = await client.post("/api/code/analyze", json={"title": "calculate_sum.py", "code": SAMPLE_CODE}, headers=headers)
            assert ast_res.status_code == 200
            ast_data = ast_res.json()
            assert ast_data["ast_summary"]["valid"] is True
            assert ast_data["ast_summary"]["class_count"] == 1

            exec_plan = await client.post("/api/code/execute", json={"code": SAMPLE_CODE}, headers=headers)
            assert exec_plan.status_code == 200
            assert exec_plan.json()["server_execution"] is False
            assert exec_plan.json()["execution_mode"] == "pyodide_web_worker"

            mut_res = await client.post("/api/code/mutate", json={"title": "calculate_sum.py", "code": SAMPLE_CODE}, headers=headers)
            assert mut_res.status_code == 200
            mut0 = mut_res.json()["mutations"][0]

            # 5. Create Viva from verified trace pair
            viva_res = await client.post(
                "/api/viva/create",
                json={
                    "title": "calculate_sum.py",
                    "code": SAMPLE_CODE,
                    "ast_summary": ast_data["ast_summary"],
                    "all_mutations": ast_data["mutations"],
                    "mutation_traces": [
                        {
                            "mutation": mut0,
                            "runs": [
                                {
                                    "input_label": "n = 5",
                                    "original_status": "completed",
                                    "original_stdout": "10",
                                    "original_return": "10",
                                    "original_event_count": 12,
                                    "original_duration_ms": 5,
                                    "original_events": [{"step": 1, "line": mut0["line_number"], "event": "line", "locals": {"n": 5}}],
                                    "mutated_status": "completed",
                                    "mutated_stdout": "15",
                                    "mutated_return": "15",
                                    "mutated_event_count": 14,
                                    "mutated_duration_ms": 6,
                                    "mutated_events": [{"step": 1, "line": mut0["line_number"], "event": "line", "locals": {"n": 5}}],
                                },
                                {
                                    "input_label": "n = 0",
                                    "original_status": "completed",
                                    "original_stdout": "0",
                                    "original_return": "0",
                                    "original_event_count": 4,
                                    "original_duration_ms": 2,
                                    "original_events": [{"step": 1, "line": mut0["line_number"], "event": "line", "locals": {"n": 0}}],
                                    "mutated_status": "completed",
                                    "mutated_stdout": "0",
                                    "mutated_return": "0",
                                    "mutated_event_count": 5,
                                    "mutated_duration_ms": 2,
                                    "mutated_events": [{"step": 1, "line": mut0["line_number"], "event": "line", "locals": {"n": 0}}],
                                },
                            ],
                        }
                    ],
                },
                headers=headers,
            )
            assert viva_res.status_code == 200
            assessment_id = viva_res.json()["assessment_id"]
            assert len(viva_res.json()["viva_questions"]) == 3

            # 6. Upload private audio recording & verify strict access control
            up_audio = await client.post(
                "/api/media/audio",
                data={"assessment_id": str(assessment_id), "question_id": "q1", "duration_seconds": "6.5", "transcript": "Output changes to 15", "consent_granted": "true"},
                files={"file": ("answer_q1.webm", b"FAKEWEBM_AUDIO_BYTES", "audio/webm")},
                headers=headers,
            )
            assert up_audio.status_code == 200
            media_id = up_audio.json()["recording"]["id"]

            # Unauthorized student cannot fetch or delete another student's private recording
            unauth_get = await client.get(f"/api/media/{media_id}", headers=other_headers)
            assert unauth_get.status_code == 403
            unauth_del = await client.delete(f"/api/media/{media_id}", headers=other_headers)
            assert unauth_del.status_code == 403

            # Owner can access their recording
            own_get = await client.get(f"/api/media/{media_id}", headers=headers)
            assert own_get.status_code == 200

            # 7. Save single answer & evaluate viva
            ans_res = await client.post(
                "/api/viva/answer",
                json={"assessment_id": assessment_id, "question_id": "q1", "answer": "The mutated code outputs 15 instead of 10.", "mode": "voice"},
                headers=headers,
            )
            assert ans_res.status_code == 200

            eval_res = await client.post(
                "/api/viva/evaluate",
                json={
                    "assessment_id": assessment_id,
                    "q1": "The mutated code outputs 15 instead of 10.",
                    "q2": "A",
                    "q3": "Changing the loop bound includes the extra endpoint iteration.",
                    "duration_seconds": 48,
                    "answer_modes": {"q1": "voice", "q2": "text", "q3": "voice"},
                    "voice_viva_status": "recorded",
                    "camera_viva_status": "enabled",
                    "camera_consent": True,
                    "recording_retention_consent": True,
                },
                headers=headers,
            )
            assert eval_res.status_code == 200
            assm = eval_res.json()["assessment"]
            assert assm["status"] == "completed"
            assert assm["voice_viva_status"] == "recorded"
            assert assm["camera_viva_status"] == "enabled"

            # 8. Student & Assessment reports + TA analytics
            stu_rep = await client.get(f"/api/reports/student/{student_id}", headers=headers)
            assert stu_rep.status_code == 200
            assert stu_rep.json()["summary"]["total_assessments"] >= 1

            ta_login = await client.post("/api/auth/login", json={"email": "ta@traceguard.edu", "password": "TA123456!"})
            ta_headers = {"Authorization": f"Bearer {ta_login.json()['access_token']}"}
            analytics = await client.get("/api/analytics", headers=ta_headers)
            assert analytics.status_code == 200
            assert "modality_usage" in analytics.json()
            assert "concept_performance" in analytics.json()

            # 9. Owner deletes recording (privacy policy)
            del_media = await client.delete(f"/api/media/{media_id}", headers=headers)
            assert del_media.status_code == 200

            # 10. Logout invalidates token
            out_res = await client.post("/api/auth/logout", headers=other_headers)
            assert out_res.status_code == 200
            after_out = await client.get("/api/auth/me", headers=other_headers)
            assert after_out.status_code == 401

    asyncio.run(_run())
