"""Diagnostics support for AWTRIX Fleet with strict credential redaction."""

from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import DOMAIN, REDACT_KEYS


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant,
    entry: ConfigEntry,
) -> dict[str, Any]:
    """Return diagnostics for the AWTRIX Fleet config entry (secrets redacted)."""
    manager = hass.data.get(DOMAIN, {}).get("manager")

    subentries_data = [
        {
            "subentry_id": sub.subentry_id,
            "subentry_type": sub.subentry_type,
            "title": sub.title,
            "unique_id": sub.unique_id,
            "data": dict(sub.data),
        }
        for sub in entry.subentries.values()
    ]

    clocks_runtime: dict[str, Any] = {}
    discovery_inbox: list[dict[str, Any]] = []
    inventory_summary: list[dict[str, Any]] = []
    latest_release: dict[str, Any] | None = None

    if manager is not None:
        for uid, state in manager.states.items():
            clocks_runtime[uid] = {
                "online": state.online,
                "version": state.version,
                "display_size": state.display_size,
                "active_app": state.active_app,
                "last_uptime": state.last_uptime,
                "reboot_count": state.reboot_count,
                "last_error": state.last_error,
                "command_errors": state.command_errors,
                "capabilities_keys": sorted(state.capabilities.keys()),
            }
        discovery_inbox = [item.to_dict() for item in manager.discovery.inbox]
        inventory_summary = [item.to_dict() for item in manager.inventory.items]
        if manager.latest_release is not None:
            latest_release = manager.latest_release.to_dict()

    payload = {
        "entry": {
            "entry_id": entry.entry_id,
            "title": entry.title,
            "data": dict(entry.data),
            "options": dict(entry.options),
        },
        "subentries": subentries_data,
        "clocks_runtime": clocks_runtime,
        "discovery_inbox": discovery_inbox,
        "inventory_count": len(inventory_summary),
        "inventory": inventory_summary,
        "latest_release": latest_release,
    }
    return async_redact_data(payload, REDACT_KEYS)
