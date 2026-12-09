"""Number platform for AWTRIX Fleet (brightness and version-aware volume controls)."""

from __future__ import annotations

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import PERCENTAGE, EntityCategory
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_CLOCK_UPDATED, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager
from .entity import AwtrixFleetEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet number entities (capability & version gated)."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[tuple[str, str]] = set()

    @callback
    def _sync_entities(uid: str | None = None) -> None:
        uids = [uid] if uid else list(manager.clocks.keys())
        for cur_uid in uids:
            clock = manager.clocks.get(cur_uid)
            state = manager.states.get(cur_uid)
            if not clock or not state:
                continue
            to_add: list[NumberEntity] = []

            if (cur_uid, "brightness") not in known:
                known.add((cur_uid, "brightness"))
                to_add.append(
                    AwtrixSettingNumber(
                        manager,
                        cur_uid,
                        key="brightness",
                        setting_key="brightness",
                        min_val=0,
                        max_val=255,
                        step=1,
                        unit=None,
                    )
                )

            audio = state.capabilities.get("audio")
            has_audio = not isinstance(audio, dict) or any(bool(v) for v in audio.values())
            if has_audio and state.supports_v122_volume():
                for key, setting_key in (
                    ("volume", "volume"),
                    ("app_volume", "appVolume"),
                    ("alert_volume", "alertVolume"),
                ):
                    if (cur_uid, key) not in known:
                        known.add((cur_uid, key))
                        to_add.append(
                            AwtrixSettingNumber(
                                manager,
                                cur_uid,
                                key=key,
                                setting_key=setting_key,
                                min_val=0,
                                max_val=100,
                                step=1,
                                unit=PERCENTAGE,
                            )
                        )

            if to_add:
                async_add_entities(to_add, config_subentry_id=clock.subentry_id)

    _sync_entities()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _sync_entities))
    for uid in list(manager.clocks):
        @callback
        def _on_clock_update(u: str = uid) -> None:
            _sync_entities(u)

        entry.async_on_unload(
            async_dispatcher_connect(hass, SIGNAL_CLOCK_UPDATED.format(uid=uid), _on_clock_update)
        )


class AwtrixSettingNumber(AwtrixFleetEntity, NumberEntity):
    """Numeric setting slider backed by AWTRIX NG settings via MQTT."""

    _attr_mode = NumberMode.SLIDER
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(
        self,
        manager: FleetManager,
        uid: str,
        *,
        key: str,
        setting_key: str,
        min_val: float,
        max_val: float,
        step: float,
        unit: str | None,
    ) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix=f"num_{key}",
            object_id_suffix=key,
            entity_domain="number",
        )
        self._setting_key = setting_key
        self._attr_translation_key = key
        self._attr_native_min_value = min_val
        self._attr_native_max_value = max_val
        self._attr_native_step = step
        self._attr_native_unit_of_measurement = unit

    @property
    def native_value(self) -> float | None:
        val = self.clock_state.settings.get(self._setting_key)
        if val is None and self._setting_key == "brightness":
            val = self.clock_state.device.get("brightness")
        return float(val) if isinstance(val, (int, float)) else None

    async def async_set_native_value(self, value: float) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is not None:
            await bridge.async_publish_command("settings", {self._setting_key: int(value)})
