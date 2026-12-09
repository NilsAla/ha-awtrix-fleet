"""Shared pytest fixtures for AWTRIX Fleet tests."""

from __future__ import annotations

from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.awtrix_fleet.const import (
    CONF_AREA_ID,
    CONF_AUTH_ENABLED,
    CONF_AUTH_PASS,
    CONF_AUTH_USER,
    CONF_DEVICE_NAME,
    CONF_HOST,
    CONF_HOSTNAME,
    CONF_LOG_RETENTION_DAYS,
    CONF_MQTT_HOST,
    CONF_MQTT_PASS,
    CONF_MQTT_PORT,
    CONF_MQTT_PREFIX,
    CONF_MQTT_USER,
    CONF_PORT,
    CONF_ROOM_CODE,
    CONF_UID,
    DOMAIN,
    NAME,
    SUBENTRY_TYPE_CLOCK,
)

SAMPLE_TC001_DEVICE_112: dict[str, Any] = {
    "version": "1.1.2",
    "uid": "e8db841e8148",
    "boardType": "awtrixng",
    "soc": "esp32",
    "ipAddress": "192.168.99.157",
    "hostname": "bu-awtrix",
    "wifiRssi": -56,
    "uptimeSeconds": 376850,
    "brightness": 95,
    "lightLevel": 24.5,
    "temperature": 22.1,
    "humidity": 46,
    "batteryPercent": 100,
    "matrixPower": True,
    "currentApp": "buero_temp",
    "indicators": [
        {"on": False, "color": "#000000", "blinkMs": 0, "fadeMs": 0},
        {"on": True, "color": "#00FF00", "blinkMs": 0, "fadeMs": 0},
        {"on": False, "color": "#000000", "blinkMs": 0, "fadeMs": 0},
    ],
}

SAMPLE_TC001_CAPS_130: dict[str, Any] = {
    "display": {"width": 32, "height": 8},
    "effects": ["Matrix", "Plasma", "Radar"],
    "transitions": ["Random", "Slide", "Dim", "Zoom", "Fade"],
    "overlays": ["rain", "snow"],
    "palettes": ["Cloud", "Lava", "Ocean"],
    "audio": {"mp3": False, "rtttl": True, "track": False, "radio": False},
    "sensors": {"light": True},
}

SAMPLE_TC002_CAPS: dict[str, Any] = {
    "display": {"width": 52, "height": 16},
    "layout": True,
    "effects": ["Matrix", "Plasma"],
    "transitions": ["Random", "Slide", "Fade"],
    "audio": {"mp3": True, "rtttl": True, "speech": True, "radio": True},
    "sensors": {"light": False},
}


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: Any) -> None:
    """Enable loading custom_components/awtrix_fleet in all HA tests."""


@pytest.fixture
def mock_mqtt_client() -> MagicMock:
    """Provide a lightweight in-memory MQTT pub/sub mock compatible with HA mqtt component."""
    subscribers: list[tuple[str, Any]] = []
    published: list[tuple[str, str, int, bool]] = []

    def _topic_matches(pattern: str, topic: str) -> bool:
        p_parts = pattern.split("/")
        t_parts = topic.split("/")
        for idx, p in enumerate(p_parts):
            if p == "#":
                return True
            if idx >= len(t_parts):
                return False
            if p != "+" and p != t_parts[idx]:
                return False
        return len(p_parts) == len(t_parts)

    async def _subscribe(hass: Any, topic: str, msg_callback: Any, qos: int = 0) -> Any:
        entry = (topic, msg_callback)
        subscribers.append(entry)

        def _unsub() -> None:
            if entry in subscribers:
                subscribers.remove(entry)

        return _unsub

    async def _publish(
        hass: Any, topic: str, payload: str, qos: int = 0, retain: bool = False
    ) -> None:
        published.append((topic, payload, qos, retain))

    def _fire(topic: str, payload: str, retain: bool = False) -> None:
        msg = MagicMock(topic=topic, payload=payload, retain=retain)
        for pattern, cb in list(subscribers):
            if _topic_matches(pattern, topic):
                cb(msg)

    mock = MagicMock()
    mock.published = published
    mock.subscribers = subscribers
    mock.fire = _fire
    mock.subscribe = _subscribe
    mock.publish = _publish
    return mock


@pytest.fixture(autouse=True)
def isolate_fleet_storage(tmp_path: Any):
    """Redirect FleetStorage base_dir to an isolated per-test tmp_path."""
    from custom_components.awtrix_fleet.storage import FleetStorage

    orig_init = FleetStorage.__init__

    def _patched_init(self: Any, hass: Any) -> None:
        orig_init(self, hass)
        self.base_dir = tmp_path / "awtrix_fleet"
        self.icons_dir = self.base_dir / "icons"
        self.yaml_mirror_path = self.base_dir / "config.yaml"
        self.db_path = self.base_dir / "fleet.db"
        self.config_store._yaml_mirror_path = self.yaml_mirror_path
        self.database._db_path = self.db_path

    with patch.object(FleetStorage, "__init__", _patched_init):
        yield


@pytest.fixture
def patch_mqtt(hass: Any, mock_mqtt_client: MagicMock):
    """Patch homeassistant.components.mqtt subscribe/publish across integration modules."""
    for comp in ("frontend", "panel_custom", "mqtt"):
        hass.config.components.add(comp)

    with (
        patch(
            "custom_components.awtrix_fleet.api.mqtt_client.mqtt.async_subscribe",
            side_effect=mock_mqtt_client.subscribe,
        ),
        patch(
            "custom_components.awtrix_fleet.api.mqtt_client.mqtt.async_publish",
            side_effect=mock_mqtt_client.publish,
        ),
        patch(
            "custom_components.awtrix_fleet.api.discovery.mqtt.async_subscribe",
            side_effect=mock_mqtt_client.subscribe,
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.mqtt.async_subscribe",
            side_effect=mock_mqtt_client.subscribe,
        ),
        patch(
            "custom_components.awtrix_fleet.async_register_panel",
            new_callable=AsyncMock,
        ),
    ):
        yield mock_mqtt_client


def make_clock_subentry_data(
    *,
    uid: str,
    host: str,
    room_code: str,
    mqtt_prefix: str,
    area_id: str | None = None,
    auth_enabled: bool = True,
) -> dict[str, Any]:
    """Build clock subentry payload."""
    return {
        CONF_UID: uid,
        CONF_HOST: host,
        CONF_PORT: 80,
        CONF_ROOM_CODE: room_code,
        CONF_AREA_ID: area_id,
        CONF_DEVICE_NAME: f"{room_code.upper()} AWTRIX Ulanzi",
        CONF_HOSTNAME: mqtt_prefix,
        CONF_MQTT_PREFIX: mqtt_prefix,
        CONF_AUTH_ENABLED: auth_enabled,
        CONF_AUTH_USER: f"awtrix_{room_code}",
        CONF_AUTH_PASS: f"secret_pass_{room_code}",
    }


def make_fleet_entry(subentries: list[dict[str, Any]] | None = None) -> MockConfigEntry:
    """Create a MockConfigEntry for AWTRIX Fleet with optional clock subentries."""
    sub_list = []
    for item in subentries or []:
        sub_list.append(
            {
                "data": item,
                "subentry_type": SUBENTRY_TYPE_CLOCK,
                "title": item[CONF_DEVICE_NAME],
                "unique_id": item[CONF_UID],
            }
        )
    return MockConfigEntry(
        domain=DOMAIN,
        title=NAME,
        data={},
        options={
            CONF_MQTT_HOST: "192.168.42.10",
            CONF_MQTT_PORT: 1883,
            CONF_MQTT_USER: "awtrix",
            CONF_MQTT_PASS: "super_secret_mqtt_pw",
            CONF_LOG_RETENTION_DAYS: 30,
        },
        subentries_data=sub_list,
    )
