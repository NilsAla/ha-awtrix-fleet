"""Event platform for AWTRIX Fleet physical buttons (Switch Manager compatible)."""

from __future__ import annotations

from homeassistant.components.event import EventDeviceClass, EventEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager
from .entity import AwtrixFleetEntity

BASE_BUTTONS = ("left", "select", "right")


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet button event entities."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[tuple[str, str]] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            state = manager.states[uid]
            buttons = list(BASE_BUTTONS)
            if state.is_tc002:
                buttons.append("knob")
            to_add = []
            for btn in buttons:
                if (uid, btn) in known:
                    continue
                known.add((uid, btn))
                to_add.append(AwtrixButtonEventEntity(manager, uid, btn))
            if to_add:
                async_add_entities(to_add, config_subentry_id=clock.subentry_id)

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixButtonEventEntity(AwtrixFleetEntity, EventEntity):
    """Event entity emitting press/release events for a physical AWTRIX button."""

    _attr_device_class = EventDeviceClass.BUTTON
    _attr_event_types = ["press", "release"]

    def __init__(self, manager: FleetManager, uid: str, button: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix=f"event_button_{button}",
            object_id_suffix=f"button_{button}",
            entity_domain="event",
        )
        self._button = button
        self._attr_translation_key = f"button_{button}"

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(
            self._manager.register_button_listener(
                self._uid, self._button, self._handle_button_event
            )
        )

    @callback
    def _handle_button_event(self, event_type: str) -> None:
        if event_type in self._attr_event_types:
            self._trigger_event(event_type)
            self.async_write_ha_state()
