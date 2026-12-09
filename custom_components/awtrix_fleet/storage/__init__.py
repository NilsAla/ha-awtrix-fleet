"""Swappable storage layer for AWTRIX Fleet.

Separates:
- HA Store (`.storage/awtrix_fleet`) + read-only YAML mirror (`/config/awtrix_fleet/config.yaml`)
- SQLite database (`/config/awtrix_fleet/fleet.db`) for logs, cursors, and Phase 2 history/icons
- Icon binary storage directory (`/config/awtrix_fleet/icons/`)
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant

from ..const import DATA_DIR_NAME, DB_FILENAME, ICONS_DIR_NAME, YAML_MIRROR_FILENAME
from .config_store import FleetConfigStore
from .database import FleetDatabase


class FleetStorage:
    """Unified facade over HA Store, YAML mirror, SQLite DB, and icons directory."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.base_dir = Path(hass.config.path(DATA_DIR_NAME))
        self.icons_dir = self.base_dir / ICONS_DIR_NAME
        self.yaml_mirror_path = self.base_dir / YAML_MIRROR_FILENAME
        self.db_path = self.base_dir / DB_FILENAME

        self.config_store = FleetConfigStore(hass, self.yaml_mirror_path)
        self.database = FleetDatabase(hass, self.db_path)

    async def async_initialize(self) -> dict[str, Any]:
        """Ensure directories exist, load HA Store, and run DB migrations."""
        await self.hass.async_add_executor_job(self._ensure_dirs)
        data = await self.config_store.async_load()
        await self.database.async_initialize()
        return data

    def _ensure_dirs(self) -> None:
        self.base_dir.mkdir(parents=True, exist_ok=True)
        self.icons_dir.mkdir(parents=True, exist_ok=True)

    async def async_close(self) -> None:
        """Close underlying database connections cleanly."""
        await self.database.async_close()

    async def async_pre_backup(self) -> None:
        """Flush WAL and pause SQLite writes for a consistent HA backup."""
        await self.database.async_pre_backup()

    async def async_post_backup(self) -> None:
        """Resume normal SQLite operation after HA backup."""
        await self.database.async_post_backup()
