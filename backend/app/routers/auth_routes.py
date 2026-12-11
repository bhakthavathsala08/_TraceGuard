"""Authentication, logout, profile management, and notification endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError

from app.database import db_session
from app.models.entities import Notification, User
from app.schemas.payloads import LoginRequest, ProfileUpdateRequest, RegisterRequest
from app.security.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    revoke_token,
    user_to_dict,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
_bearer = HTTPBearer(auto_error=False)


@router.post("/register")
def register(req: RegisterRequest) -> dict[str, Any]:
    email_norm = req.email.strip().lower()
    now_iso = datetime.now(timezone.utc).isoformat()
    prefix = "TA" if req.role == "ta" else "STU"

    with db_session() as db:
        if db.query(User).filter(User.email == email_norm).first() is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

        seq = db.query(User).count() + 1
        student_uid = f"{prefix}-2026-{seq:03d}"

        u = User(
            student_uid=student_uid,
            name=req.name.strip(),
            email=email_norm,
            password_hash=hash_password(req.password),
            role=req.role,
            institution=req.institution.strip(),
            created_at=now_iso,
        )
        db.add(u)
        try:
            db.flush()
        except IntegrityError as exc:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Registration conflict") from exc

        db.add(
            Notification(
                user_id=u.id,
                title="Welcome to TraceGuard 2.0",
                message=f"Signed in as {req.role.upper()}. Open the Code Workspace to run AST analysis and voice/video viva verification.",
                kind="info",
                is_read=0,
                created_at=now_iso,
            )
        )
        user_payload = user_to_dict(u)

    token = create_access_token(user_payload["id"], user_payload["email"], user_payload["role"])
    return {"access_token": token, "token_type": "bearer", "user": user_payload}


@router.post("/login")
def login(req: LoginRequest) -> dict[str, Any]:
    email_norm = req.email.strip().lower()
    with db_session() as db:
        u = db.query(User).filter(User.email == email_norm).first()
        if u is None or not verify_password(req.password, u.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
        user_payload = user_to_dict(u)

    token = create_access_token(user_payload["id"], user_payload["email"], user_payload["role"])
    return {"access_token": token, "token_type": "bearer", "user": user_payload}


@router.post("/logout")
def logout(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict[str, Any]:
    if credentials and credentials.credentials:
        revoke_token(credentials.credentials)
    return {"ok": True, "message": "Session logged out"}


@router.get("/me")
def get_me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": user}


@router.patch("/profile")
def update_profile(req: ProfileUpdateRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        u = db.get(User, user["id"])
        if u is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        u.name = req.name.strip()
        u.institution = req.institution.strip()
        db.flush()
        return {"user": user_to_dict(u)}


@router.get("/notifications")
def list_notifications(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        rows = (
            db.query(Notification)
            .filter(Notification.user_id == user["id"])
            .order_by(Notification.id.desc())
            .limit(25)
            .all()
        )
        return {
            "notifications": [
                {
                    "id": n.id,
                    "title": n.title,
                    "message": n.message,
                    "kind": n.kind,
                    "is_read": n.is_read,
                    "created_at": n.created_at,
                }
                for n in rows
            ]
        }


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db_session() as db:
        n = db.get(Notification, notif_id)
        if n and n.user_id == user["id"]:
            n.is_read = 1
    return {"ok": True}
