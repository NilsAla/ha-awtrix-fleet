"""SQLite database storage for AWTRIX Fleet (run strictly in executor)."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime, timedelta
import json
from pathlib import Path
import sqlite3
from typing import Any

from homeassistant.core import HomeAssistant

from ..models import LogEntry

SCHEMA_VERSION = 1

MIGRATIONS: list[tuple[int, str]] = [
    (
        1,
        """
        CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS clock_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            source TEXT NOT NULL,
            level TEXT NOT NULL,
            message TEXT NOT NULL,
            cursor INTEGER,
            details_json TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_clock_logs_uid_ts ON clock_logs (uid, timestamp DESC);
        CREATE INDEX IF NOT EXISTS idx_clock_logs_level_ts ON clock_logs (level, timestamp DESC);
        CREATE INDEX IF NOT EXISTS idx_clock_logs_ts ON clock_logs (timestamp DESC);

        CREATE TABLE IF NOT EXISTS log_cursors (
            uid TEXT PRIMARY KEY,
            last_cursor INTEGER NOT NULL DEFAULT 0,
            last_uptime INTEGER,
            updated_at TEXT NOT NULL
        );

        -- Phase 2 ready: delivery & notification history
        CREATE TABLE IF NOT EXISTS delivery_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            item_type TEXT NOT NULL,
            item_id TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            rendered_text TEXT,
            target_uids_json TEXT,
            status TEXT NOT NULL,
            reason TEXT,
            trigger_context_json TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_delivery_history_ts ON delivery_history (timestamp DESC);

        -- Phase 2 ready: icon metadata & LaMetric cache
        CREATE TABLE IF NOT EXISTS icon_metadata (
            icon_id TEXT PRIMARY KEY,
            alias TEXT,
            source TEXT NOT NULL,
            sha256 TEXT,
            size_bytes INTEGER,
            animated INTEGER NOT NULL DEFAULT 0,
            tags_json TEXT,
            updated_at TEXT NOT NULL
        );
        """,
    ),
]


class FleetDatabase:
    """Async wrapper around sqlite3 executing all DB work in HA's executor."""

    def __init__(self, hass: HomeAssistant, db_path: Path) -> None:
        self._hass = hass
        self._db_path = db_path
        self._backup_lock = asyncio.Lock()
        self._backup_in_progress = False

    def _connect(self) -> sqlite3.Connection:
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self._db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        return conn

    async def async_initialize(self) -> None:
        """Create database and apply pending schema migrations."""
        await self._hass.async_add_executor_job(self._migrate_sync)

    def _migrate_sync(self) -> None:
        conn = self._connect()
        try:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)"
            )
            row = conn.execute("SELECT MAX(version) AS v FROM schema_version").fetchone()
            current = int(row["v"]) if row and row["v"] is not None else 0
            now = datetime.now(UTC).isoformat()
            for version, sql in MIGRATIONS:
                if version > current:
                    conn.executescript(sql)
                    conn.execute(
                        "INSERT OR REPLACE INTO schema_version (version, applied_at) VALUES (?, ?)",
                        (version, now),
                    )
            conn.commit()
        finally:
            conn.close()

    async def async_close(self) -> None:
        """Checkpoint WAL cleanly on shutdown."""
        await self._hass.async_add_executor_job(self._checkpoint_sync)

    def _checkpoint_sync(self) -> None:
        if not self._db_path.exists():
            return
        conn = self._connect()
        try:
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
            conn.commit()
        finally:
            conn.close()

    async def async_pre_backup(self) -> None:
        """Pause writes and flush WAL before HA creates a backup archive."""
        await self._backup_lock.acquire()
        self._backup_in_progress = True
        await self._hass.async_add_executor_job(self._checkpoint_sync)

    async def async_post_backup(self) -> None:
        """Release backup lock once HA backup finishes."""
        self._backup_in_progress = False
        if self._backup_lock.locked():
            self._backup_lock.release()

    async def async_get_cursor(self, uid: str) -> tuple[int, int | None]:
        """Return (last_cursor, last_uptime) for a clock."""
        return await self._hass.async_add_executor_job(self._get_cursor_sync, uid)

    def _get_cursor_sync(self, uid: str) -> tuple[int, int | None]:
        conn = self._connect()
        try:
            row = conn.execute(
                "SELECT last_cursor, last_uptime FROM log_cursors WHERE uid = ?",
                (uid,),
            ).fetchone()
            if not row:
                return (0, None)
            return (int(row["last_cursor"]), row["last_uptime"])
        finally:
            conn.close()

    async def async_set_cursor(self, uid: str, cursor: int, uptime: int | None) -> None:
        """Persist log polling cursor and last observed uptime."""
        async with self._backup_lock:
            await self._hass.async_add_executor_job(self._set_cursor_sync, uid, cursor, uptime)

    def _set_cursor_sync(self, uid: str, cursor: int, uptime: int | None) -> None:
        now = datetime.now(UTC).isoformat()
        conn = self._connect()
        try:
            conn.execute(
                """
                INSERT INTO log_cursors (uid, last_cursor, last_uptime, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(uid) DO UPDATE SET
                    last_cursor = excluded.last_cursor,
                    last_uptime = excluded.last_uptime,
                    updated_at = excluded.updated_at
                """,
                (uid, cursor, uptime, now),
            )
            conn.commit()
        finally:
            conn.close()

    async def async_insert_logs(self, entries: list[LogEntry]) -> int:
        """Insert a batch of log entries."""
        if not entries:
            return 0
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(self._insert_logs_sync, entries)

    def _insert_logs_sync(self, entries: list[LogEntry]) -> int:
        conn = self._connect()
        try:
            rows = [
                (
                    e.uid,
                    e.timestamp,
                    e.source,
                    e.level,
                    e.message,
                    e.cursor,
                    json.dumps(e.details, ensure_ascii=False) if e.details else None,
                )
                for e in entries
            ]
            conn.executemany(
                """
                INSERT INTO clock_logs (uid, timestamp, source, level, message, cursor, details_json)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                rows,
            )
            conn.commit()
            return len(rows)
        finally:
            conn.close()

    async def async_query_logs(
        self,
        *,
        uid: str | None = None,
        level: str | None = None,
        search: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        """Query persisted logs with optional filters and pagination."""
        return await self._hass.async_add_executor_job(
            self._query_logs_sync, uid, level, search, limit, offset
        )

    def _query_logs_sync(
        self,
        uid: str | None,
        level: str | None,
        search: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        where: list[str] = []
        params: list[Any] = []
        if uid:
            where.append("uid = ?")
            params.append(uid)
        if level:
            where.append("level = ?")
            params.append(level.lower())
        if search:
            where.append("LOWER(message) LIKE ?")
            params.append(f"%{search.lower()}%")

        clause = f"WHERE {' AND '.join(where)}" if where else ""
        conn = self._connect()
        try:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM clock_logs {clause}",
                params,
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0

            rows = conn.execute(
                f"""
                SELECT id, uid, timestamp, source, level, message, cursor, details_json
                FROM clock_logs
                {clause}
                ORDER BY id DESC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()
            items: list[dict[str, Any]] = []
            for r in rows:
                details = None
                if r["details_json"]:
                    try:
                        details = json.loads(r["details_json"])
                    except json.JSONDecodeError:
                        details = {"raw": r["details_json"]}
                items.append(
                    {
                        "id": r["id"],
                        "uid": r["uid"],
                        "timestamp": r["timestamp"],
                        "source": r["source"],
                        "level": r["level"],
                        "message": r["message"],
                        "cursor": r["cursor"],
                        "details": details,
                    }
                )
            return items, total
        finally:
            conn.close()

    async def async_prune_logs(self, retention_days: int) -> int:
        """Delete log entries older than retention_days."""
        cutoff = (datetime.now(UTC) - timedelta(days=max(1, retention_days))).isoformat()
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(self._prune_logs_sync, cutoff)

    def _prune_logs_sync(self, cutoff_iso: str) -> int:
        conn = self._connect()
        try:
            cur = conn.execute("DELETE FROM clock_logs WHERE timestamp < ?", (cutoff_iso,))
            conn.commit()
            return cur.rowcount or 0
        finally:
            conn.close()

    async def async_count_recent_errors(self, uid: str, window_seconds: int) -> int:
        """Count error-level log entries for a clock in the trailing window."""
        cutoff = (datetime.now(UTC) - timedelta(seconds=window_seconds)).isoformat()
        return await self._hass.async_add_executor_job(self._count_recent_errors_sync, uid, cutoff)

    def _count_recent_errors_sync(self, uid: str, cutoff_iso: str) -> int:
        conn = self._connect()
        try:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM clock_logs WHERE uid = ? AND level = 'error' AND timestamp >= ?",
                (uid, cutoff_iso),
            ).fetchone()
            return int(row["cnt"]) if row else 0
        finally:
            conn.close()
