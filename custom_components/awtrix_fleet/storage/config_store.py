"""HA Store persistence with automatic secret-free read-only YAML mirror."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
import os
from pathlib import Path
import tempfile
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
import yaml

from ..const import REDACT_KEYS, STORAGE_KEY, STORAGE_VERSION


def _strip_secrets(value: Any) -> Any:
    """Recursively remove any secret keys before writing YAML mirror."""
    if isinstance(value, dict):
        result: dict[str, Any] = {}
        for key, item in value.items():
            if str(key) in REDACT_KEYS or any(
                marker in str(key).lower() for marker in ("pass", "secret", "token")
            ):
                continue
            result[key] = _strip_secrets(item)
        return result
    if isinstance(value, list):
        return [_strip_secrets(item) for item in value]
    return value


class FleetConfigStore:
    """Manages fleet configuration in HA Store and mirrors it to config.yaml."""

    def __init__(self, hass: HomeAssistant, yaml_mirror_path: Path) -> None:
        self._hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._yaml_mirror_path = yaml_mirror_path
        self._write_lock = asyncio.Lock()
        self._data: dict[str, Any] = {
            "version": STORAGE_VERSION,
            "clocks": {},
            "settings": {},
            "feeds": [],
            "notifications": [],
            "indicators": [],
            "icon_sets": [],
            "migrations": [],
        }

    @property
    def data(self) -> dict[str, Any]:
        return self._data

    async def async_load(self) -> dict[str, Any]:
        """Load persisted fleet store data."""
        loaded = await self._store.async_load()
        if isinstance(loaded, dict):
            self._data.update(loaded)
        for list_key in ("feeds", "notifications", "indicators", "icon_sets", "migrations"):
            if not isinstance(self._data.get(list_key), list):
                self._data[list_key] = []
        return self._data

    async def async_save(self, data: dict[str, Any]) -> None:
        """Persist fleet config to HA Store and write secret-free YAML mirror."""
        async with self._write_lock:
            self._data = data
            await self._store.async_save(data)
            await self._async_write_yaml_mirror_unlocked()

    async def async_write_yaml_mirror(self) -> None:
        """Write an atomic read-only YAML mirror without any secrets."""
        async with self._write_lock:
            await self._async_write_yaml_mirror_unlocked()

    async def _async_write_yaml_mirror_unlocked(self) -> None:
        sanitized = _strip_secrets(self._data)
        mirror_doc = {
            "generated_at": datetime.now(UTC).isoformat(),
            "read_only_mirror": True,
            **sanitized,
        }
        await self._hass.async_add_executor_job(self._write_yaml_sync, mirror_doc)

    def _write_yaml_sync(self, doc: dict[str, Any]) -> None:
        self._yaml_mirror_path.parent.mkdir(parents=True, exist_ok=True)
        header = (
            "# AWTRIX Fleet – automatisch erzeugter Read-only-Spiegel (keine Secrets).\n"
            "# Quelle: Home Assistant Store (.storage/awtrix_fleet). Änderungen hier werden überschrieben.\n"
        )
        content = header + yaml.safe_dump(
            doc,
            allow_unicode=True,
            sort_keys=True,
            default_flow_style=False,
        )
        fd, tmp_name = tempfile.mkstemp(
            prefix=".config_", suffix=".yaml.tmp", dir=str(self._yaml_mirror_path.parent)
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                handle.write(content)
            Path(tmp_name).replace(self._yaml_mirror_path)
        except Exception:
            Path(tmp_name).unlink(missing_ok=True)
            raise
