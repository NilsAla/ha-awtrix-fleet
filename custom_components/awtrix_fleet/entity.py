"""Base entity class for AWTRIX Fleet clock entities."""

from __future__ import annotations

from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import Entity

from .const import DOMAIN, SIGNAL_CLOCK_UPDATED
from .coordinator import FleetManager
from .models import ClockConfig, ClockRuntimeState


class AwtrixFleetEntity(Entity):
    """Base class for all per-clock AWTRIX Fleet entities."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(
        self,
        manager: FleetManager,
        uid: str,
        *,
        unique_suffix: str,
        object_id_suffix: str,
        entity_domain: str,
    ) -> None:
        self._manager = manager
        self._uid = uid.lower()
        self._attr_unique_id = f"{self._uid}_{unique_suffix}"
        slug = self.clock_config.slug
        self.entity_id = f"{entity_domain}.{slug}_awtrix_{object_id_suffix}"

    @property
    def clock_config(self) -> ClockConfig:
        return self._manager.clocks[self._uid]

    @property
    def clock_state(self) -> ClockRuntimeState:
        return self._manager.states[self._uid]

    @property
    def available(self) -> bool:
        return self._uid in self._manager.clocks and self.clock_state.online

    @property
    def device_info(self) -> DeviceInfo:
        cfg = self.clock_config
        state = self.clock_state
        board = str(state.device.get("boardType", "")).upper()
        model = "Ulanzi TC002 (AWTRIX NG)" if board == "TC002" else "Ulanzi TC001 / AWTRIX NG"
        url = f"http://{cfg.host}" if cfg.port == 80 else f"http://{cfg.host}:{cfg.port}"
        return DeviceInfo(
            identifiers={(DOMAIN, self._uid)},
            manufacturer="Blueforcer",
            model=model,
            name=cfg.device_name or cfg.hostname or self._uid,
            sw_version=state.version,
            configuration_url=url,
        )

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass,
                SIGNAL_CLOCK_UPDATED.format(uid=self._uid),
                self._handle_state_update,
            )
        )

    @callback
    def _handle_state_update(self) -> None:
        if self._uid in self._manager.clocks:
            self.async_write_ha_state()
