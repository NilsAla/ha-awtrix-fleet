"""Light platform for AWTRIX Fleet (LED Matrix + Indicators 1..3)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_RGB_COLOR,
    ColorMode,
    LightEntity,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager
from .entity import AwtrixFleetEntity


def _hex_to_rgb(hex_color: str | None) -> tuple[int, int, int]:
    if not hex_color:
        return (255, 255, 255)
    s = hex_color.strip().lstrip("#")
    if len(s) != 6:
        return (255, 255, 255)
    try:
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
    except ValueError:
        return (255, 255, 255)


def _rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return f"#{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}"


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet matrix & indicator lights."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[str] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            if uid in known:
                continue
            known.add(uid)
            entities: list[LightEntity] = [
                AwtrixMatrixLight(manager, uid),
                AwtrixIndicatorLight(manager, uid, 1),
                AwtrixIndicatorLight(manager, uid, 2),
                AwtrixIndicatorLight(manager, uid, 3),
            ]
            async_add_entities(entities, config_subentry_id=clock.subentry_id)

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixMatrixLight(AwtrixFleetEntity, LightEntity):
    """Main LED matrix power & brightness control (light.<room>_awtrix_matrix)."""

    _attr_supported_color_modes = {ColorMode.BRIGHTNESS}
    _attr_color_mode = ColorMode.BRIGHTNESS
    _attr_translation_key = "matrix"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="matrix",
            object_id_suffix="matrix",
            entity_domain="light",
        )

    @property
    def is_on(self) -> bool | None:
        val = self.clock_state.device.get("matrixPower")
        return bool(val) if val is not None else None

    @property
    def brightness(self) -> int | None:
        val = self.clock_state.device.get("brightness")
        if val is None:
            val = self.clock_state.settings.get("brightness")
        return int(val) if isinstance(val, (int, float)) else None

    async def async_turn_on(self, **kwargs: Any) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is None:
            return
        await bridge.async_publish_command("display", {"power": True})
        if ATTR_BRIGHTNESS in kwargs:
            bri = max(0, min(255, int(kwargs[ATTR_BRIGHTNESS])))
            await bridge.async_publish_command("settings", {"brightness": bri})

    async def async_turn_off(self, **kwargs: Any) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is not None:
            await bridge.async_publish_command("display", {"power": False})


class AwtrixIndicatorLight(AwtrixFleetEntity, LightEntity):
    """Corner indicator LED 1–3 (light.<room>_awtrix_indicator_<1..3>)."""

    _attr_supported_color_modes = {ColorMode.RGB}
    _attr_color_mode = ColorMode.RGB

    def __init__(self, manager: FleetManager, uid: str, index: int) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix=f"indicator_{index}",
            object_id_suffix=f"indicator_{index}",
            entity_domain="light",
        )
        self._index = index
        self._attr_translation_key = f"indicator_{index}"

    def _indicator_state(self) -> dict[str, Any]:
        indicators = self.clock_state.device.get("indicators")
        if isinstance(indicators, list) and len(indicators) >= self._index:
            item = indicators[self._index - 1]
            if isinstance(item, dict):
                return item
        return {}

    @property
    def is_on(self) -> bool:
        return bool(self._indicator_state().get("on", False))

    @property
    def rgb_color(self) -> tuple[int, int, int] | None:
        color = self._indicator_state().get("color")
        if isinstance(color, str):
            return _hex_to_rgb(color)
        return (255, 255, 255)

    async def async_turn_on(self, **kwargs: Any) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is None:
            return
        rgb = kwargs.get(ATTR_RGB_COLOR) or self.rgb_color or (255, 255, 255)
        await bridge.async_publish_command(
            f"indicators/{self._index}",
            {"color": _rgb_to_hex(tuple(rgb))},
        )

    async def async_turn_off(self, **kwargs: Any) -> None:
        bridge = self._manager.bridges.get(self._uid)
        if bridge is not None:
            await bridge.async_publish_command(f"indicators/{self._index}", "")
