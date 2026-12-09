"""Backup platform for AWTRIX Fleet to keep SQLite database consistent in HA backups."""

from __future__ import annotations

import logging

from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)


async def async_pre_backup(hass: HomeAssistant) -> None:
    """Flush SQLite WAL and pause writes before Home Assistant takes a backup."""
    manager = hass.data.get(DOMAIN, {}).get("manager")
    if manager is None:
        return
    _LOGGER.debug("Preparing AWTRIX Fleet database for backup")
    await manager.storage.async_pre_backup()


async def async_post_backup(hass: HomeAssistant) -> None:
    """Resume normal AWTRIX Fleet database writes after backup completes."""
    manager = hass.data.get(DOMAIN, {}).get("manager")
    if manager is None:
        return
    _LOGGER.debug("Resuming AWTRIX Fleet database after backup")
    await manager.storage.async_post_backup()
