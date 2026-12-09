"""Button platform for AWTRIX Fleet (next app, previous app, dismiss notification, reboot)."""

from __future__ import annotations

from homeassistant.components.button import ButtonDeviceClass, ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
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
    """Set up AWTRIX Fleet button entities."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[str] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            if uid in known:
                continue
            known.add(uid)
            async_add_entities(
                [
                    AwtrixActionButton(manager, uid, "next_app", "apps/next", "next_app"),
                    AwtrixActionButton(manager, uid, "previous_app", "apps/previous", "previous_app"),
                    AwtrixActionButton(
                        manager, uid, "dismiss_notification", "notify/dismiss", "dismiss_notification"
                    ),
                    AwtrixActionButton(
                        manager,
                        uid,
                        "reboot",
                        "device/reboot",
                        "reboot",
                        device_class=ButtonDeviceClass.RESTART,
                        entity_category=EntityCategory.CONFIG,
                    ),
                ],
                config_subentry_id=clock.subentry_id,
            )

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixActionButton(AwtrixFleetEntity, ButtonEntity):
    """Button triggering an AWTRIX NG MQTT command."""

    def __init__(
        self,
        manager: FleetManager,
        uid: str,
        key: str,
        cmd_subtopic: str,
        translation_key: str,
        *,
        device_class: ButtonDeviceClass | None = None,
        entity_category: EntityCategory | None = None,
    ) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix=f"btn_{key}",
            object_id_suffix=key,
            entity_domain="button",
        )
        self._cmd_subtopic = cmd_subtopic
        self._attr_translation_key = translation_key
        if device_class is not None:
            self._attr_device_class = device_class
        if entity_category is not None:
            self._attr_entity_category = entity_category

    async def async_press(self) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is not None:
            await bridge.async_publish_command(self._cmd_subtopic, "")
