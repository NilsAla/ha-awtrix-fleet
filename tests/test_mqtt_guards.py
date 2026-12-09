"""Tests for AWTRIX NG MQTT guards (8187 B limit, unknown keys, /result, event/error, reboot)."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
import pytest

from custom_components.awtrix_fleet.api.mqtt_client import (
    MqttPayloadTooLargeError,
    UnsupportedPayloadKeyError,
    check_mqtt_size,
    sanitize_payload_for_clock,
)
from custom_components.awtrix_fleet.const import DOMAIN, MQTT_MAX_MESSAGE_BYTES
from custom_components.awtrix_fleet.models import ClockRuntimeState

from .conftest import (
    SAMPLE_TC001_CAPS_130,
    SAMPLE_TC002_CAPS,
    make_clock_subentry_data,
    make_fleet_entry,
)


def test_mqtt_8187_byte_limit() -> None:
    """Exactly 8187 bytes passes; 8188 bytes raises MqttPayloadTooLargeError."""
    topic = "bu-awtrix/cmd/notify"
    max_payload = "a" * (MQTT_MAX_MESSAGE_BYTES - len(topic.encode("utf-8")))
    assert check_mqtt_size(topic, max_payload) == MQTT_MAX_MESSAGE_BYTES

    with pytest.raises(MqttPayloadTooLargeError):
        check_mqtt_size(topic, max_payload + "x")


def test_capability_and_version_payload_gating() -> None:
    """Never send TC002 layout to 32x8 TC001 or unknown display, and gate pre-1.2.2 volume keys."""
    # Unknown display size -> layout forbidden
    unknown_state = ClockRuntimeState(uid="abc")
    assert "layout" not in sanitize_payload_for_clock(unknown_state, {"text": "hi", "layout": "value"})

    # TC001 32x8 -> layout forbidden (strict raises)
    tc001_state = ClockRuntimeState(
        uid="e8db841e8148",
        device={"version": "1.1.2", "boardType": "awtrixng"},
        capabilities=SAMPLE_TC001_CAPS_130,
    )
    with pytest.raises(UnsupportedPayloadKeyError):
        sanitize_payload_for_clock(tc001_state, {"layout": "value"}, strict=True)

    # Pre-1.2.2 -> new 'volume' key stripped
    filtered = sanitize_payload_for_clock(tc001_state, {"brightness": 100, "volume": 50})
    assert filtered == {"brightness": 100}

    # TC002 with capabilities.layout=True and 52x16 -> layout allowed
    tc002_state = ClockRuntimeState(
        uid="tc002deadbeef",
        device={"version": "1.3.0", "boardType": "tc002"},
        capabilities=SAMPLE_TC002_CAPS,
    )
    allowed = sanitize_payload_for_clock(tc002_state, {"layout": "value", "volume": 40})
    assert allowed == {"layout": "value", "volume": 40}


async def test_mqtt_result_errors_event_error_and_reboot_detection(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Verify /result error capture, oversized publish block, event/error logging, and reboot resync."""
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)

    with (
        patch(
            "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
            new_callable=AsyncMock,
        ),
        patch(
            "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_clock_http",
            new_callable=AsyncMock,
        ) as mock_http_refresh,
        patch(
            "custom_components.awtrix_fleet.api.mqtt_client.DEFAULT_RESYNC_DELAY_SECONDS",
            0.01,
        ),
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

        manager = hass.data[DOMAIN]["manager"]
        uid = "e8db841e8148"
        bridge = manager.bridges[uid]

        # 1. Oversized MQTT publish must NOT publish and must record command error
        with pytest.raises(MqttPayloadTooLargeError):
            await bridge.async_publish_command("notify", {"text": "X" * 8200})
        assert len(patch_mqtt.published) == 0
        assert "cmd/notify" in manager.states[uid].command_errors

        # 2. Rejected /result topic records error; subsequent ok:true clears it
        patch_mqtt.fire(
            "bu-awtrix/cmd/apps/pushed/test_app/result",
            json.dumps({"ok": False, "error": {"code": "validationFailed", "message": "unknown key", "field": "layout"}}),
        )
        await hass.async_block_till_done()
        assert "cmd/apps/pushed/test_app" in manager.states[uid].command_errors

        patch_mqtt.fire(
            "bu-awtrix/cmd/apps/pushed/test_app/result",
            json.dumps({"ok": True}),
        )
        await hass.async_block_till_done()
        assert "cmd/apps/pushed/test_app" not in manager.states[uid].command_errors

        # 3. event/error is persisted in SQLite
        patch_mqtt.fire(
            "bu-awtrix/event/error",
            json.dumps({"source": "mqtt", "request": "bu-awtrix/cmd/notify", "error": {"code": "invalidJson", "message": "invalid JSON"}}),
        )
        await hass.async_block_till_done()
        logs, total = await manager.storage.database.async_query_logs(uid=uid, level="error")
        assert total >= 2

        # 4. Uptime jump detects reboot and schedules resync
        patch_mqtt.fire("bu-awtrix/state/device", json.dumps({"uptimeSeconds": 5000}))
        patch_mqtt.fire("bu-awtrix/state/device", json.dumps({"uptimeSeconds": 12}))
        await hass.async_block_till_done()
        assert manager.states[uid].reboot_count == 1
        assert mock_http_refresh.await_count >= 1
