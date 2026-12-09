"""Select platform for AWTRIX Fleet (transition effect from capabilities)."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager
from .entity import AwtrixFleetEntity

DEFAULT_TRANSITIONS = ["Random", "Slide", "Dim", "Zoom", "Fade"]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet select entities."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[str] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            if uid in known:
                continue
            known.add(uid)
            async_add_entities(
                [AwtrixTransitionSelect(manager, uid)],
                config_subentry_id=clock.subentry_id,
            )

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixTransitionSelect(AwtrixFleetEntity, SelectEntity):
    """Select entity for the clock's transition effect."""

    _attr_entity_category = EntityCategory.CONFIG
    _attr_translation_key = "transition_effect"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="select_transition",
            object_id_suffix="transition_effect",
            entity_domain="select",
        )

    @property
    def options(self) -> list[str]:
        return self.clock_state.transitions or DEFAULT_TRANSITIONS

    @property
    def current_option(self) -> str | None:
        val = self.clock_state.settings.get("transitionEffect")
        if not isinstance(val, str):
            return None
        for opt in self.options:
            if opt.lower() == val.lower():
                return opt
        return None

    async def async_select_option(self, option: str) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is not None:
            await bridge.async_publish_command("settings", {"transitionEffect": option})
