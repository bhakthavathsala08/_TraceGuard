"""SQLAlchemy engine, session factory, and database initialization for TraceGuard 2.0."""

from __future__ import annotations

import os
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


def get_db_path() -> Path:
    return Path(
        os.environ.get(
            "TRACEGUARD_DB_PATH",
            Path(__file__).resolve().parent.parent / "traceguard.db",
        )
    )


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


_ENGINE_CACHE: dict[str, tuple[object, sessionmaker[Session]]] = {}


def get_engine_and_sessionmaker() -> tuple[object, sessionmaker[Session]]:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    key = str(db_path.resolve())
    if key not in _ENGINE_CACHE:
        url = f"sqlite:///{key}"
        engine = create_engine(url, connect_args={"check_same_thread": False}, future=True)

        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON;")
            cursor.close()

        session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
        _ENGINE_CACHE[key] = (engine, session_factory)
    return _ENGINE_CACHE[key]


def get_session() -> Session:
    _, session_factory = get_engine_and_sessionmaker()
    return session_factory()


@contextmanager
def db_session() -> Iterator[Session]:
    session = get_session()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _migrate_existing_columns(engine) -> None:
    """Ensure older TraceGuard v1 SQLite databases gain TraceGuard 2.0 columns cleanly."""
    with engine.begin() as conn:
        cols_res = conn.execute(text("PRAGMA table_info(assessments);")).fetchall()
        existing_cols = {row[1] for row in cols_res}
        alter_stmts = [
            ("answer_modes_json", "ALTER TABLE assessments ADD COLUMN answer_modes_json TEXT"),
            ("voice_viva_status", "ALTER TABLE assessments ADD COLUMN voice_viva_status TEXT DEFAULT 'not_used'"),
            ("camera_viva_status", "ALTER TABLE assessments ADD COLUMN camera_viva_status TEXT DEFAULT 'not_used'"),
            ("camera_consent", "ALTER TABLE assessments ADD COLUMN camera_consent INTEGER DEFAULT 0"),
            ("recording_retention_consent", "ALTER TABLE assessments ADD COLUMN recording_retention_consent INTEGER DEFAULT 0"),
        ]
        for col_name, stmt in alter_stmts:
            if existing_cols and col_name not in existing_cols:
                conn.execute(text(stmt))


def init_db() -> None:
    """Create tables if missing, migrate columns, and seed demo accounts & assessments."""
    from app.models import entities  # noqa: F401
    from app.seed import seed_demo_data

    engine, _ = get_engine_and_sessionmaker()
    Base.metadata.create_all(bind=engine)
    _migrate_existing_columns(engine)

    with db_session() as db:
        seed_demo_data(db)
