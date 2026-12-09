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

SCHEMA_VERSION = 2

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
    (
        2,
        """
        CREATE INDEX IF NOT EXISTS idx_delivery_history_item_ts
            ON delivery_history (item_type, item_id, timestamp DESC);

        CREATE TABLE IF NOT EXISTS lametric_cache (
            lametric_id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            icon_type TEXT NOT NULL DEFAULT 'picture',
            thumb_url TEXT,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lametric_title ON lametric_cache (title);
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

    # ------------------------------------------------------------------
    # Phase 2: Delivery & Notification History
    # ------------------------------------------------------------------

    async def async_insert_delivery(
        self,
        *,
        item_type: str,
        item_id: str,
        rendered_text: str | None,
        target_uids: list[str],
        status: str,
        reason: str | None = None,
        trigger_context: dict[str, Any] | None = None,
        timestamp: str | None = None,
    ) -> int:
        """Record a feed/notification delivery or suppression event."""
        ts = timestamp or datetime.now(UTC).isoformat()
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(
                self._insert_delivery_sync,
                item_type,
                item_id,
                ts,
                rendered_text,
                target_uids,
                status,
                reason,
                trigger_context,
            )

    def _insert_delivery_sync(
        self,
        item_type: str,
        item_id: str,
        ts: str,
        rendered_text: str | None,
        target_uids: list[str],
        status: str,
        reason: str | None,
        trigger_context: dict[str, Any] | None,
    ) -> int:
        conn = self._connect()
        try:
            cur = conn.execute(
                """
                INSERT INTO delivery_history (
                    item_type, item_id, timestamp, rendered_text,
                    target_uids_json, status, reason, trigger_context_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item_type,
                    item_id,
                    ts,
                    rendered_text,
                    json.dumps(target_uids, ensure_ascii=False),
                    status,
                    reason,
                    json.dumps(trigger_context, ensure_ascii=False) if trigger_context else None,
                ),
            )
            conn.commit()
            return int(cur.lastrowid or 0)
        finally:
            conn.close()

    async def async_query_deliveries(
        self,
        *,
        item_type: str | None = None,
        item_id: str | None = None,
        since: str | None = None,
        limit: int = 100,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        """Query delivery history with optional filters."""
        return await self._hass.async_add_executor_job(
            self._query_deliveries_sync, item_type, item_id, since, limit, offset
        )

    def _query_deliveries_sync(
        self,
        item_type: str | None,
        item_id: str | None,
        since: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[dict[str, Any]], int]:
        where: list[str] = []
        params: list[Any] = []
        if item_type:
            where.append("item_type = ?")
            params.append(item_type)
        if item_id:
            where.append("item_id = ?")
            params.append(item_id)
        if since:
            where.append("timestamp >= ?")
            params.append(since)

        clause = f"WHERE {' AND '.join(where)}" if where else ""
        conn = self._connect()
        try:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM delivery_history {clause}", params
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0
            rows = conn.execute(
                f"""
                SELECT id, item_type, item_id, timestamp, rendered_text,
                       target_uids_json, status, reason, trigger_context_json
                FROM delivery_history
                {clause}
                ORDER BY id DESC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()
            items: list[dict[str, Any]] = []
            for r in rows:
                try:
                    target_uids = json.loads(r["target_uids_json"] or "[]")
                except json.JSONDecodeError:
                    target_uids = []
                try:
                    ctx = json.loads(r["trigger_context_json"]) if r["trigger_context_json"] else None
                except json.JSONDecodeError:
                    ctx = None
                items.append(
                    {
                        "id": r["id"],
                        "item_type": r["item_type"],
                        "item_id": r["item_id"],
                        "timestamp": r["timestamp"],
                        "rendered_text": r["rendered_text"],
                        "target_uids": target_uids,
                        "status": r["status"],
                        "reason": r["reason"],
                        "trigger_context": ctx,
                    }
                )
            return items, total
        finally:
            conn.close()

    async def async_get_delivery_by_id(self, record_id: int) -> dict[str, Any] | None:
        return await self._hass.async_add_executor_job(self._get_delivery_by_id_sync, record_id)

    def _get_delivery_by_id_sync(self, record_id: int) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            r = conn.execute(
                """
                SELECT id, item_type, item_id, timestamp, rendered_text,
                       target_uids_json, status, reason, trigger_context_json
                FROM delivery_history WHERE id = ?
                """,
                (record_id,),
            ).fetchone()
            if not r:
                return None
            return {
                "id": r["id"],
                "item_type": r["item_type"],
                "item_id": r["item_id"],
                "timestamp": r["timestamp"],
                "rendered_text": r["rendered_text"],
                "target_uids": json.loads(r["target_uids_json"] or "[]"),
                "status": r["status"],
                "reason": r["reason"],
                "trigger_context": json.loads(r["trigger_context_json"])
                if r["trigger_context_json"]
                else None,
            }
        finally:
            conn.close()

    async def async_delivery_stats(
        self, item_type: str, days: int = 30
    ) -> dict[str, dict[str, Any]]:
        """Return {item_id: {count_30d, last_fired, last_status}} for items of item_type."""
        cutoff = (datetime.now(UTC) - timedelta(days=days)).isoformat()
        return await self._hass.async_add_executor_job(
            self._delivery_stats_sync, item_type, cutoff
        )

    def _delivery_stats_sync(self, item_type: str, cutoff_iso: str) -> dict[str, dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                """
                SELECT item_id,
                       COUNT(*) AS cnt,
                       MAX(timestamp) AS last_ts
                FROM delivery_history
                WHERE item_type = ? AND timestamp >= ?
                GROUP BY item_id
                """,
                (item_type, cutoff_iso),
            ).fetchall()
            stats: dict[str, dict[str, Any]] = {}
            for r in rows:
                last_row = conn.execute(
                    """
                    SELECT status, rendered_text FROM delivery_history
                    WHERE item_type = ? AND item_id = ?
                    ORDER BY id DESC LIMIT 1
                    """,
                    (item_type, r["item_id"]),
                ).fetchone()
                stats[str(r["item_id"])] = {
                    "count_30d": int(r["cnt"]),
                    "last_fired": r["last_ts"],
                    "last_status": last_row["status"] if last_row else None,
                    "last_text": last_row["rendered_text"] if last_row else None,
                }
            return stats
        finally:
            conn.close()

    async def async_prune_deliveries(self, retention_days: int) -> int:
        cutoff = (datetime.now(UTC) - timedelta(days=max(1, retention_days))).isoformat()
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(self._prune_deliveries_sync, cutoff)

    def _prune_deliveries_sync(self, cutoff_iso: str) -> int:
        conn = self._connect()
        try:
            cur = conn.execute("DELETE FROM delivery_history WHERE timestamp < ?", (cutoff_iso,))
            conn.commit()
            return cur.rowcount or 0
        finally:
            conn.close()

    # ------------------------------------------------------------------
    # Phase 2: Icon Metadata & LaMetric Catalog Cache
    # ------------------------------------------------------------------

    async def async_upsert_icon(
        self,
        *,
        icon_id: str,
        alias: str | None,
        source: str,
        sha256: str,
        size_bytes: int,
        animated: bool,
        tags: list[str] | None = None,
    ) -> None:
        async with self._backup_lock:
            await self._hass.async_add_executor_job(
                self._upsert_icon_sync,
                icon_id,
                alias,
                source,
                sha256,
                size_bytes,
                animated,
                tags or [],
            )

    def _upsert_icon_sync(
        self,
        icon_id: str,
        alias: str | None,
        source: str,
        sha256: str,
        size_bytes: int,
        animated: bool,
        tags: list[str],
    ) -> None:
        now = datetime.now(UTC).isoformat()
        conn = self._connect()
        try:
            conn.execute(
                """
                INSERT INTO icon_metadata (
                    icon_id, alias, source, sha256, size_bytes, animated, tags_json, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(icon_id) DO UPDATE SET
                    alias = excluded.alias,
                    source = excluded.source,
                    sha256 = excluded.sha256,
                    size_bytes = excluded.size_bytes,
                    animated = excluded.animated,
                    tags_json = excluded.tags_json,
                    updated_at = excluded.updated_at
                """,
                (
                    icon_id,
                    alias,
                    source,
                    sha256,
                    size_bytes,
                    1 if animated else 0,
                    json.dumps(tags, ensure_ascii=False),
                    now,
                ),
            )
            conn.commit()
        finally:
            conn.close()

    async def async_list_icons(
        self,
        *,
        search: str | None = None,
        source: str | None = None,
        limit: int = 200,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        return await self._hass.async_add_executor_job(
            self._list_icons_sync, search, source, limit, offset
        )

    def _list_icons_sync(
        self, search: str | None, source: str | None, limit: int, offset: int
    ) -> tuple[list[dict[str, Any]], int]:
        where: list[str] = []
        params: list[Any] = []
        if source:
            where.append("source = ?")
            params.append(source)
        if search:
            q = f"%{search.lower()}%"
            where.append(
                "(LOWER(icon_id) LIKE ? OR LOWER(COALESCE(alias, '')) LIKE ? OR LOWER(COALESCE(tags_json, '')) LIKE ?)"
            )
            params.extend([q, q, q])
        clause = f"WHERE {' AND '.join(where)}" if where else ""
        conn = self._connect()
        try:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM icon_metadata {clause}", params
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0
            rows = conn.execute(
                f"""
                SELECT icon_id, alias, source, sha256, size_bytes, animated, tags_json, updated_at
                FROM icon_metadata
                {clause}
                ORDER BY updated_at DESC, icon_id ASC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()
            items: list[dict[str, Any]] = []
            for r in rows:
                try:
                    tags = json.loads(r["tags_json"] or "[]")
                except json.JSONDecodeError:
                    tags = []
                items.append(
                    {
                        "icon_id": r["icon_id"],
                        "alias": r["alias"],
                        "source": r["source"],
                        "sha256": r["sha256"],
                        "size_bytes": r["size_bytes"],
                        "animated": bool(r["animated"]),
                        "tags": tags,
                        "updated_at": r["updated_at"],
                    }
                )
            return items, total
        finally:
            conn.close()

    async def async_get_icon(self, icon_id: str) -> dict[str, Any] | None:
        return await self._hass.async_add_executor_job(self._get_icon_sync, icon_id)

    def _get_icon_sync(self, icon_id: str) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            r = conn.execute(
                "SELECT icon_id, alias, source, sha256, size_bytes, animated, tags_json, updated_at FROM icon_metadata WHERE icon_id = ?",
                (icon_id,),
            ).fetchone()
            if not r:
                return None
            return {
                "icon_id": r["icon_id"],
                "alias": r["alias"],
                "source": r["source"],
                "sha256": r["sha256"],
                "size_bytes": r["size_bytes"],
                "animated": bool(r["animated"]),
                "tags": json.loads(r["tags_json"] or "[]"),
                "updated_at": r["updated_at"],
            }
        finally:
            conn.close()

    async def async_delete_icon(self, icon_id: str) -> bool:
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(self._delete_icon_sync, icon_id)

    def _delete_icon_sync(self, icon_id: str) -> bool:
        conn = self._connect()
        try:
            cur = conn.execute("DELETE FROM icon_metadata WHERE icon_id = ?", (icon_id,))
            conn.commit()
            return (cur.rowcount or 0) > 0
        finally:
            conn.close()

    async def async_cache_lametric_icons(self, entries: list[dict[str, Any]]) -> int:
        if not entries:
            return 0
        async with self._backup_lock:
            return await self._hass.async_add_executor_job(
                self._cache_lametric_icons_sync, entries
            )

    def _cache_lametric_icons_sync(self, entries: list[dict[str, Any]]) -> int:
        now = datetime.now(UTC).isoformat()
        conn = self._connect()
        try:
            rows = [
                (
                    str(e["id"]),
                    str(e.get("title") or e["id"]),
                    str(e.get("type") or "picture"),
                    str(e.get("thumb_url") or ""),
                    now,
                )
                for e in entries
                if e.get("id") is not None
            ]
            conn.executemany(
                """
                INSERT INTO lametric_cache (lametric_id, title, icon_type, thumb_url, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(lametric_id) DO UPDATE SET
                    title = excluded.title,
                    icon_type = excluded.icon_type,
                    thumb_url = excluded.thumb_url,
                    updated_at = excluded.updated_at
                """,
                rows,
            )
            conn.commit()
            return len(rows)
        finally:
            conn.close()

    async def async_search_lametric(
        self, query: str = "", limit: int = 40, offset: int = 0
    ) -> tuple[list[dict[str, Any]], int]:
        return await self._hass.async_add_executor_job(
            self._search_lametric_sync, query, limit, offset
        )

    def _search_lametric_sync(
        self, query: str, limit: int, offset: int
    ) -> tuple[list[dict[str, Any]], int]:
        where = ""
        params: list[Any] = []
        if query.strip():
            q = f"%{query.strip().lower()}%"
            where = "WHERE LOWER(title) LIKE ? OR lametric_id LIKE ?"
            params = [q, q]
        conn = self._connect()
        try:
            total_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM lametric_cache {where}", params
            ).fetchone()
            total = int(total_row["cnt"]) if total_row else 0
            rows = conn.execute(
                f"""
                SELECT lametric_id, title, icon_type, thumb_url, updated_at
                FROM lametric_cache
                {where}
                ORDER BY CAST(lametric_id AS INTEGER) ASC
                LIMIT ? OFFSET ?
                """,
                [*params, limit, offset],
            ).fetchall()
            return [
                {
                    "id": r["lametric_id"],
                    "title": r["title"],
                    "type": r["icon_type"],
                    "thumb_url": r["thumb_url"],
                }
                for r in rows
            ], total
        finally:
            conn.close()
