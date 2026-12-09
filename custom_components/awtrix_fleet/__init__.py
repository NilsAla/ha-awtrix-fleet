"""The AWTRIX Fleet Home Assistant integration."""

from __future__ import annotations

import contextlib
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv, device_registry as dr

from .const import DOMAIN, PLATFORMS
from .coordinator import FleetManager
from .panel import async_register_panel, async_unregister_panel
from .services import async_register_services
from .websocket_api import async_register_websocket_commands

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Set up the AWTRIX Fleet component (WebSocket commands & services)."""
    hass.data.setdefault(DOMAIN, {})
    if not hass.data[DOMAIN].get("ws_registered"):
        async_register_websocket_commands(hass)
        hass.data[DOMAIN]["ws_registered"] = True
    await async_register_services(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up AWTRIX Fleet from the single config entry."""
    hass.data.setdefault(DOMAIN, {})
    if not hass.data[DOMAIN].get("ws_registered"):
        async_register_websocket_commands(hass)
        hass.data[DOMAIN]["ws_registered"] = True
    await async_register_services(hass)

    manager = FleetManager(hass, entry)
    hass.data[DOMAIN]["manager"] = manager
    hass.data[DOMAIN]["entry_id"] = entry.entry_id

    await manager.async_start()

    # Register devices and set areas for all configured clock subentries
    dev_reg = dr.async_get(hass)
    for uid, clock in manager.clocks.items():
        device = dev_reg.async_get_or_create(
            config_entry_id=entry.entry_id,
            config_subentry_id=clock.subentry_id,
            identifiers={(DOMAIN, uid)},
            manufacturer="Blueforcer",
            model="AWTRIX NG",
            name=clock.device_name or clock.hostname or uid,
            configuration_url=(
                f"http://{clock.host}" if clock.port == 80 else f"http://{clock.host}:{clock.port}"
            ),
        )
        if clock.area_id and device.area_id != clock.area_id:
            dev_reg.async_update_device(device.id, area_id=clock.area_id)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    try:
        await async_register_panel(hass)
    except Exception as exc:  # noqa: BLE001
        _LOGGER.debug("Skipping sidebar panel registration: %s", exc)

    entry.async_on_unload(entry.add_update_listener(_async_entry_updated))
    return True


async def _async_entry_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Sync options or subentry updates without breaking active runtime if only options changed."""
    manager: FleetManager | None = hass.data.get(DOMAIN, {}).get("manager")
    if manager is None:
        return
    # If subentries were added/removed via HA UI, reload so all platforms stay aligned
    current_sub_ids = {s.subentry_id for s in entry.subentries.values()}
    known_sub_ids = {c.subentry_id for c in manager.clocks.values() if c.subentry_id}
    if current_sub_ids != known_sub_ids:
        await hass.config_entries.async_reload(entry.entry_id)
        return
    await manager.async_sync_config_mirror()


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload AWTRIX Fleet cleanly."""
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    manager: FleetManager | None = hass.data.get(DOMAIN, {}).pop("manager", None)
    if manager is not None:
        await manager.async_stop()
    with contextlib.suppress(Exception):
        async_unregister_panel(hass)
    return unload_ok
