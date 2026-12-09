"""Binary sensor platform for AWTRIX Fleet (clock online connectivity)."""

from __future__ import annotations

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager
from .entity import AwtrixFleetEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet binary sensors."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[str] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            if uid in known:
                continue
            known.add(uid)
            async_add_entities(
                [AwtrixOnlineBinarySensor(manager, uid)],
                config_subentry_id=clock.subentry_id,
            )

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixOnlineBinarySensor(AwtrixFleetEntity, BinarySensorEntity):
    """Connectivity sensor reporting whether the AWTRIX NG clock is online."""

    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_translation_key = "online"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="online",
            object_id_suffix="online",
            entity_domain="binary_sensor",
        )

    @property
    def available(self) -> bool:
        return self._uid in self._manager.clocks

    @property
    def is_on(self) -> bool:
        return self.clock_state.online
