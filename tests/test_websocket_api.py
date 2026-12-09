"""Tests for AWTRIX Fleet WebSocket API commands."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant

from custom_components.awtrix_fleet.const import CONF_EXPERT_MODE, DOMAIN
from custom_components.awtrix_fleet.models import LogEntry

from .conftest import make_clock_subentry_data, make_fleet_entry


async def test_websocket_fleet_logs_inventory_and_settings(
    hass: HomeAssistant, hass_ws_client, patch_mqtt
) -> None:
    """Verify awtrix_fleet/* WebSocket commands return structured data and update options."""
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)

    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    manager = hass.data[DOMAIN]["manager"]
    await manager.storage.database.async_insert_logs(
        [
            LogEntry(
                uid="e8db841e8148",
                timestamp="2026-12-09T21:00:00+00:00",
                source="http_log",
                level="error",
                message="Test error line",
            )
        ]
    )

    client = await hass_ws_client(hass)

    # 1. fleet/get
    await client.send_json({"id": 1, "type": "awtrix_fleet/fleet/get"})
    resp = await client.receive_json()
    assert resp["success"] is True
    assert len(resp["result"]["clocks"]) == 1
    assert resp["result"]["clocks"][0]["mqtt_prefix"] == "bu-awtrix"
    assert "mqtt_pass" not in resp["result"]["options"]
    assert resp["result"]["options"]["has_mqtt_pass"] is True

    # 2. logs/query
    await client.send_json(
        {"id": 2, "type": "awtrix_fleet/logs/query", "uid": "e8db841e8148", "level": "error"}
    )
    resp2 = await client.receive_json()
    assert resp2["success"] is True
    assert resp2["result"]["total"] == 1
    assert resp2["result"]["items"][0]["message"] == "Test error line"

    # 3. inventory/get
    await client.send_json({"id": 3, "type": "awtrix_fleet/inventory/get", "rescan": False})
    resp3 = await client.receive_json()
    assert resp3["success"] is True
    assert isinstance(resp3["result"]["items"], list)

    # 4. settings/update
    await client.send_json(
        {"id": 4, "type": "awtrix_fleet/settings/update", CONF_EXPERT_MODE: True}
    )
    resp4 = await client.receive_json()
    assert resp4["success"] is True
    assert entry.options[CONF_EXPERT_MODE] is True
