"""Sensor platform for AWTRIX Fleet (diagnostics, environment, current app + source, MQTT prefix compat)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    LIGHT_LUX,
    PERCENTAGE,
    SIGNAL_STRENGTH_DECIBELS_MILLIWATT,
    EntityCategory,
    UnitOfTemperature,
    UnitOfTime,
)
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
    """Set up AWTRIX Fleet sensors (always creating mandatory compatibility prefix sensor)."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[tuple[str, str]] = set()
    clock_unsubs: set[str] = set()

    @callback
    def _sync_sensors(uid: str | None = None) -> None:
        uids = [uid] if uid else list(manager.clocks.keys())
        for cur_uid in uids:
            clock = manager.clocks.get(cur_uid)
            state = manager.states.get(cur_uid)
            if not clock or not state:
                continue

            if cur_uid not in clock_unsubs:
                clock_unsubs.add(cur_uid)

                @callback
                def _on_clock_update(u: str = cur_uid) -> None:
                    _sync_sensors(u)

                entry.async_on_unload(
                    async_dispatcher_connect(
                        hass,
                        SIGNAL_CLOCK_UPDATED.format(uid=cur_uid),
                        _on_clock_update,
                    )
                )

            to_add: list[SensorEntity] = []

            # Mandatory compatibility sensor: sensor.<room>_awtrix_mqtt_prefix
            if (cur_uid, "mqtt_prefix") not in known:
                known.add((cur_uid, "mqtt_prefix"))
                to_add.append(AwtrixMqttPrefixSensor(manager, cur_uid))

            # Always-present core diagnostics & runtime sensors
            if (cur_uid, "current_app") not in known:
                known.add((cur_uid, "current_app"))
                to_add.append(AwtrixCurrentAppSensor(manager, cur_uid))

            for key, dev_key, dev_class, state_class, unit, category in (
                (
                    "wifi_strength",
                    "wifiRssi",
                    SensorDeviceClass.SIGNAL_STRENGTH,
                    SensorStateClass.MEASUREMENT,
                    SIGNAL_STRENGTH_DECIBELS_MILLIWATT,
                    EntityCategory.DIAGNOSTIC,
                ),
                (
                    "uptime",
                    "uptimeSeconds",
                    SensorDeviceClass.DURATION,
                    SensorStateClass.TOTAL_INCREASING,
                    UnitOfTime.SECONDS,
                    EntityCategory.DIAGNOSTIC,
                ),
                (
                    "version",
                    "version",
                    None,
                    None,
                    None,
                    EntityCategory.DIAGNOSTIC,
                ),
            ):
                if (cur_uid, key) not in known:
                    known.add((cur_uid, key))
                    to_add.append(
                        AwtrixDeviceFieldSensor(
                            manager,
                            cur_uid,
                            key=key,
                            device_key=dev_key,
                            device_class=dev_class,
                            state_class=state_class,
                            unit=unit,
                            entity_category=category,
                        )
                    )

            # Capability-gated sensors
            optional_defs = [
                (
                    state.has_light_sensor,
                    "light_level",
                    "lightLevel",
                    SensorDeviceClass.ILLUMINANCE,
                    SensorStateClass.MEASUREMENT,
                    LIGHT_LUX,
                    None,
                ),
                (
                    state.has_temperature_sensor,
                    "temperature",
                    "temperature",
                    SensorDeviceClass.TEMPERATURE,
                    SensorStateClass.MEASUREMENT,
                    UnitOfTemperature.CELSIUS,
                    None,
                ),
                (
                    state.has_humidity_sensor,
                    "humidity",
                    "humidity",
                    SensorDeviceClass.HUMIDITY,
                    SensorStateClass.MEASUREMENT,
                    PERCENTAGE,
                    None,
                ),
                (
                    state.has_battery,
                    "battery",
                    "batteryPercent",
                    SensorDeviceClass.BATTERY,
                    SensorStateClass.MEASUREMENT,
                    PERCENTAGE,
                    None,
                ),
            ]
            for present, key, dev_key, dev_class, state_class, unit, category in optional_defs:
                if present and (cur_uid, key) not in known:
                    known.add((cur_uid, key))
                    to_add.append(
                        AwtrixDeviceFieldSensor(
                            manager,
                            cur_uid,
                            key=key,
                            device_key=dev_key,
                            device_class=dev_class,
                            state_class=state_class,
                            unit=unit,
                            entity_category=category,
                        )
                    )

            if to_add:
                async_add_entities(to_add, config_subentry_id=clock.subentry_id)

    _sync_sensors()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _sync_sensors))


class AwtrixMqttPrefixSensor(AwtrixFleetEntity, SensorEntity):
    """Mandatory compatibility sensor: sensor.<room>_awtrix_mqtt_prefix.

    Used by existing HA automation templates to resolve target MQTT topics dynamically.
    Always remains available while the clock is configured.
    """

    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_translation_key = "mqtt_prefix"
    _attr_icon = "mdi:identifier"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="mqtt_prefix",
            object_id_suffix="mqtt_prefix",
            entity_domain="sensor",
        )

    @property
    def available(self) -> bool:
        return self._uid in self._manager.clocks

    @property
    def native_value(self) -> str:
        return self.clock_config.mqtt_prefix


class AwtrixCurrentAppSensor(AwtrixFleetEntity, SensorEntity):
    """Currently displayed app on the clock, enriched with HA automation source attribution."""

    _attr_translation_key = "current_app"
    _attr_icon = "mdi:application-outline"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="current_app",
            object_id_suffix="current_app",
            entity_domain="sensor",
        )

    @property
    def native_value(self) -> str | None:
        return self.clock_state.active_app

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        app = self.clock_state.active_app
        if not app:
            return {}
        sources = self._manager.inventory.get_app_sources(app)
        if not sources:
            return {"sources": []}
        return {
            "source_name": sources[0]["name"],
            "source_entity_id": sources[0]["entity_id"],
            "sources": sources,
        }


class AwtrixDeviceFieldSensor(AwtrixFleetEntity, SensorEntity):
    """Generic sensor backed by a field from AWTRIX NG's device state."""

    def __init__(
        self,
        manager: FleetManager,
        uid: str,
        *,
        key: str,
        device_key: str,
        device_class: SensorDeviceClass | None,
        state_class: SensorStateClass | None,
        unit: str | None,
        entity_category: EntityCategory | None,
    ) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix=f"sensor_{key}",
            object_id_suffix=key,
            entity_domain="sensor",
        )
        self._device_key = device_key
        self._attr_translation_key = key
        if device_class is not None:
            self._attr_device_class = device_class
        if state_class is not None:
            self._attr_state_class = state_class
        if unit is not None:
            self._attr_native_unit_of_measurement = unit
        if entity_category is not None:
            self._attr_entity_category = entity_category

    @property
    def native_value(self) -> Any:
        return self.clock_state.device.get(self._device_key)
