"""JWT authentication, PBKDF2 password hashing, token revocation, and RBAC dependencies."""

from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import hmac
import os
import secrets
import time
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.database import db_session
from app.models.entities import RevokedToken, User

SECRET_KEY = os.environ.get("TRACEGUARD_SECRET_KEY", "traceguard-2.0-jwt-signing-secret-key-2026-dev")
JWT_ALGORITHM = "HS256"
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days

security = HTTPBearer(auto_error=False)


def hash_password(password: str, salt: str | None = None) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    if salt is None:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored salt$digest hash."""
    if "$" not in stored_hash:
        return False
    salt, _expected = stored_hash.split("$", 1)
    candidate = hash_password(password, salt)
    return hmac.compare_digest(candidate, stored_hash)


def create_access_token(user_id: int, email: str, role: str) -> str:
    now = int(time.time())
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "jti": secrets.token_hex(16),
        "iat": now,
        "exp": now + TOKEN_TTL_SECONDS,
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired") from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token") from exc

    jti = payload.get("jti")
    if jti:
        with db_session() as db:
            revoked = db.get(RevokedToken, str(jti))
            if revoked is not None:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session has been logged out")
    return payload


def revoke_token(token: str) -> None:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[JWT_ALGORITHM], options={"verify_exp": False})
    except jwt.InvalidTokenError:
        return
    jti = payload.get("jti")
    if not jti:
        return
    with db_session() as db:
        if db.get(RevokedToken, str(jti)) is None:
            db.add(RevokedToken(jti=str(jti), revoked_at=datetime.now(timezone.utc).isoformat()))


def user_to_dict(u: User) -> dict[str, Any]:
    return {
        "id": u.id,
        "student_uid": u.student_uid,
        "name": u.name,
        "email": u.email,
        "role": u.role,
        "institution": u.institution,
        "created_at": u.created_at,
    }


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(security)) -> dict[str, Any]:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    payload = decode_access_token(credentials.credentials)
    user_id = int(payload["sub"])
    with db_session() as db:
        u = db.get(User, user_id)
        if u is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account no longer exists")
        return user_to_dict(u)


def require_ta(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if user["role"] != "ta":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Teaching Assistant access required")
    return user
