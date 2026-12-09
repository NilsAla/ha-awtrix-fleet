"""Tests for entities, compatibility prefix sensors, capability gating, and source attribution."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from custom_components.awtrix_fleet.const import DOMAIN
from custom_components.awtrix_fleet.models import InventoryItem

from .conftest import (
    SAMPLE_TC001_CAPS_130,
    SAMPLE_TC001_DEVICE_112,
    make_clock_subentry_data,
    make_fleet_entry,
)


async def test_three_clocks_entities_and_compat_prefix_sensors(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Verify exact compatibility entity IDs (no _2 suffix) and runtime MQTT updates."""
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e68e0", host="192.168.99.159", room_code="wz", mqtt_prefix="wz-awtrix"
            ),
            make_clock_subentry_data(
                uid="8c4f0005e9e8", host="192.168.99.158", room_code="ki", mqtt_prefix="ki-awtrix"
            ),
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            ),
        ]
    )
    entry.add_to_hass(hass)

    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

    # Check 3 HA devices under single AWTRIX Fleet entry
    dev_reg = dr.async_get(hass)
    devices = dr.async_entries_for_config_entry(dev_reg, entry.entry_id)
    assert len(devices) == 3

    # Mandatory compatibility sensors with EXACT IDs and ZERO _2 suffixes
    for room, expected_prefix in (
        ("wz", "wz-awtrix"),
        ("ki", "ki-awtrix"),
        ("bu", "bu-awtrix"),
    ):
        eid = f"sensor.{room}_awtrix_mqtt_prefix"
        state = hass.states.get(eid)
        assert state is not None, f"Missing compatibility sensor {eid}"
        assert state.state == expected_prefix
        assert hass.states.get(f"{eid}_2") is None

    # Inject inventory item for BU pushed app 'buero_temp'
    manager = hass.data[DOMAIN]["manager"]
    manager.inventory._items = [
        InventoryItem(
            entity_id="automation.bu_awtrix_raumklima_anzeige",
            kind="automation",
            name="BU AWTRIX – Raumklima Anzeige",
            enabled=True,
            last_triggered=None,
            edit_url="/config/automation/edit/123",
            target_clocks=["BU"],
            pushed_apps=["buero_temp"],
            commands=["apps/pushed"],
        )
    ]
    manager.inventory._app_sources = {
        "buero_temp": [
            {
                "entity_id": "automation.bu_awtrix_raumklima_anzeige",
                "name": "BU AWTRIX – Raumklima Anzeige",
                "kind": "automation",
                "edit_url": "/config/automation/edit/123",
                "enabled": True,
            }
        ]
    }

    # Publish MQTT runtime messages for BU clock
    patch_mqtt.fire("bu-awtrix/availability", "online", retain=True)
    patch_mqtt.fire("bu-awtrix/state/capabilities", json.dumps(SAMPLE_TC001_CAPS_130), retain=True)
    patch_mqtt.fire("bu-awtrix/state/device", json.dumps(SAMPLE_TC001_DEVICE_112), retain=True)
    patch_mqtt.fire("bu-awtrix/state/settings", json.dumps({"brightness": 110, "transitionEffect": "Slide"}), retain=True)
    await hass.async_block_till_done()

    assert hass.states.get("binary_sensor.bu_awtrix_online").state == "on"
    assert hass.states.get("light.bu_awtrix_matrix").state == "on"
    assert hass.states.get("light.bu_awtrix_indicator_2").state == "on"
    assert hass.states.get("select.bu_awtrix_transition_effect").state == "Slide"
    assert hass.states.get("sensor.bu_awtrix_version").state == "1.1.2"
    assert hass.states.get("sensor.bu_awtrix_light_level").state == "24.5"
    assert hass.states.get("sensor.bu_awtrix_temperature").state == "22.1"

    # Current app must show source attribution from Bestandsaufnahme!
    app_state = hass.states.get("sensor.bu_awtrix_current_app")
    assert app_state is not None
    assert app_state.state == "buero_temp"
    assert app_state.attributes["source_name"] == "BU AWTRIX – Raumklima Anzeige"

    # NG 1.1.2 must NOT create v1.2.2 volume numbers
    ent_reg = er.async_get(hass)
    assert ent_reg.async_get("number.bu_awtrix_volume") is None

    # Physical button MQTT event triggers HA EventEntity
    patch_mqtt.fire("bu-awtrix/state/buttons/left", "1", retain=False)
    await hass.async_block_till_done()
    btn_state = hass.states.get("event.bu_awtrix_button_left")
    assert btn_state is not None
    assert btn_state.attributes["event_type"] == "press"

    # Matrix light turn_off publishes MQTT display command
    await hass.services.async_call(
        "light", "turn_off", {"entity_id": "light.bu_awtrix_matrix"}, blocking=True
    )
    assert any(
        topic == "bu-awtrix/cmd/display" and json.loads(payload) == {"power": False}
        for topic, payload, _, _ in patch_mqtt.published
    )
