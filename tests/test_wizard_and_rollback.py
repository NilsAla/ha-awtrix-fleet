"""Tests for Onboarding & Adoption Wizard including Verify, MQTT cleanup, Rollback, and Auth Rotation."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from custom_components.awtrix_fleet.models import ClockConfig, InventoryItem
from custom_components.awtrix_fleet.wizard import (
    OnboardingWizard,
    suggest_clock_naming,
)


def test_suggest_clock_naming_and_collisions() -> None:
    """Verify HA area -> naming convention, second clock position prompt, and collision detection."""
    s1 = suggest_clock_naming(
        area_name="Wohnzimmer",
        existing_clocks=[],
        known_mqtt_prefixes={"BU_AWTRIX"},
    )
    assert s1["room_code"] == "wz"
    assert s1["device_name"] == "WZ AWTRIX Ulanzi"
    assert s1["hostname"] == "wz-awtrix"
    assert s1["mqtt_prefix"] == "wz-awtrix"
    assert s1["needs_position"] is False
    assert s1["collision"] is False

    existing = [
        ClockConfig(
            uid="e8db841e68e0",
            host="192.168.99.159",
            room_code="wz",
            mqtt_prefix="wz-awtrix",
        )
    ]
    s2 = suggest_clock_naming(
        area_name="Wohnzimmer",
        existing_clocks=existing,
        known_mqtt_prefixes=set(),
    )
    assert s2["needs_position"] is True
    assert s2["collision"] is True

    s3 = suggest_clock_naming(
        area_name="Wohnzimmer",
        existing_clocks=existing,
        known_mqtt_prefixes=set(),
        position="Sofa",
    )
    assert s3["device_name"] == "WZ AWTRIX Ulanzi Sofa"
    assert s3["mqtt_prefix"] == "wz-awtrix-sofa"
    assert s3["needs_position"] is False
    assert s3["collision"] is False


def test_wizard_plan_keeps_existing_broker_and_flags_hardcoded_prefixes(hass: HomeAssistant) -> None:
    """Adopted clocks keep broker host/pass untouched; new clocks get broker from options."""
    wizard = OnboardingWizard(hass)
    inv = [
        InventoryItem(
            entity_id="automation.bu_raumklima",
            kind="automation",
            name="BU AWTRIX – Raumklima Anzeige",
            enabled=True,
            last_triggered=None,
            edit_url="/config/automation/edit/1",
            hardcoded_prefixes=["BU_AWTRIX"],
            pushed_apps=["buero_temp"],
        )
    ]

    # Existing clock adoption
    adopt_diff = wizard.build_plan(
        current_system={
            "hostname": "awtrix-bu",
            "mqttEnabled": True,
            "mqttHost": "192.168.42.10",
            "mqttPort": 1883,
            "mqttPrefix": "BU_AWTRIX",
            "haDiscovery": True,
            "authEnabled": False,
        },
        hostname="bu-awtrix",
        mqtt_prefix="bu-awtrix",
        enable_auth=True,
        auth_user="awtrix_abc",
        auth_pass="secret123",
        integration_options={"mqtt_host": "10.0.0.1", "mqtt_pass": "other"},
        inventory_items=inv,
    )
    assert adopt_diff.is_adoption is True
    assert "mqttHost" not in adopt_diff.system_payload
    assert "mqttPass" not in adopt_diff.system_payload
    assert adopt_diff.system_payload["mqttPrefix"] == "bu-awtrix"
    assert adopt_diff.system_payload["haDiscovery"] is False
    assert adopt_diff.system_payload["authEnabled"] is True
    assert len(adopt_diff.migration_warnings) == 1
    assert adopt_diff.public_dict()["system_changes"]["authPass"]["new"] == "***"

    # Brand new clock (no broker configured yet)
    new_diff = wizard.build_plan(
        current_system={"hostname": "awtrixng-123456", "mqttEnabled": False, "mqttHost": ""},
        hostname="sz-awtrix",
        mqtt_prefix="sz-awtrix",
        enable_auth=True,
        auth_user="awtrix_xyz",
        auth_pass="secret456",
        integration_options={"mqtt_host": "192.168.42.10", "mqtt_port": 1883, "mqtt_user": "u", "mqtt_pass": "p"},
        inventory_items=[],
    )
    assert new_diff.is_adoption is False
    assert new_diff.system_payload["mqttHost"] == "192.168.42.10"
    assert new_diff.system_payload["mqttPass"] == "p"


async def test_wizard_apply_cleans_old_mqtt_registry_entries(hass: HomeAssistant) -> None:
    """Successful adoption cleans stale MQTT Discovery entities to prevent _2 suffix."""
    # Pre-seed an old MQTT Discovery device & sensor.bu_awtrix_mqtt_prefix
    dev_reg = dr.async_get(hass)
    ent_reg = er.async_get(hass)
    mqtt_entry = AsyncMock()
    mqtt_entry.entry_id = "mqtt_entry_1"
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    fake_mqtt_ce = MockConfigEntry(domain="mqtt", title="MQTT")
    fake_mqtt_ce.add_to_hass(hass)
    old_dev = dev_reg.async_get_or_create(
        config_entry_id=fake_mqtt_ce.entry_id,
        identifiers={("mqtt", "e8db841e8148")},
        name="BU AWTRIX",
    )
    ent_reg.async_get_or_create(
        "sensor",
        "mqtt",
        "e8db841e8148_prefix",
        device_id=old_dev.id,
        suggested_object_id="bu_awtrix_mqtt_prefix",
    )
    assert ent_reg.async_get("sensor.bu_awtrix_mqtt_prefix") is not None

    wizard = OnboardingWizard(hass, wait_for_availability=AsyncMock(return_value=True))
    with (
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.get_system",
            new_callable=AsyncMock,
            return_value={
                "hostname": "old-bu",
                "mqttEnabled": True,
                "mqttHost": "192.168.42.10",
                "mqttPrefix": "BU_AWTRIX",
                "haDiscovery": True,
                "authEnabled": False,
            },
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.get_settings",
            new_callable=AsyncMock,
            return_value={"brightness": 80},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.put_system",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.post_reboot",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.get_device",
            new_callable=AsyncMock,
            return_value={"uid": "e8db841e8148", "version": "1.1.2"},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.post_notification",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ),
    ):
        res = await wizard.async_apply_and_verify(
            uid="e8db841e8148",
            host="192.168.99.157",
            port=80,
            room_code="bu",
            position="",
            area_id="buro",
            device_name="BU AWTRIX Ulanzi",
            hostname="bu-awtrix",
            mqtt_prefix="bu-awtrix",
            enable_auth=True,
            integration_options={},
            inventory_items=[],
        )

    assert res.ok is True
    assert res.rolled_back is False
    assert "sensor.bu_awtrix_mqtt_prefix" in res.cleaned_mqtt_entities
    assert ent_reg.async_get("sensor.bu_awtrix_mqtt_prefix") is None
    assert res.clock_config is not None
    assert res.clock_config.auth_enabled is True
    assert len(res.clock_config.auth_pass) >= 16


async def test_wizard_verify_failure_triggers_rollback(hass: HomeAssistant) -> None:
    """Simulated failure during Verify restores the snapshot ZIP and reboots the clock."""
    wizard = OnboardingWizard(hass, wait_for_availability=AsyncMock(return_value=False))
    with (
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.get_system",
            new_callable=AsyncMock,
            return_value={
                "hostname": "old-bu",
                "mqttEnabled": True,
                "mqttHost": "192.168.42.10",
                "mqttPrefix": "BU_AWTRIX",
                "haDiscovery": True,
                "authEnabled": False,
            },
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.get_settings",
            new_callable=AsyncMock,
            return_value={"brightness": 80},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.put_system",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ),
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.post_reboot",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ) as mock_reboot,
        patch(
            "custom_components.awtrix_fleet.wizard.AwtrixHttpClient.post_restore",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ) as mock_restore,
    ):
        res = await wizard.async_apply_and_verify(
            uid="e8db841e8148",
            host="192.168.99.157",
            port=80,
            room_code="bu",
            position="",
            area_id="buro",
            device_name="BU AWTRIX Ulanzi",
            hostname="bu-awtrix",
            mqtt_prefix="bu-awtrix",
            enable_auth=True,
            integration_options={},
            inventory_items=[],
            simulate_verify_failure=True,
        )

    assert res.ok is False
    assert res.step == "verify"
    assert res.rolled_back is True
    assert mock_restore.await_count == 1
    assert mock_reboot.await_count == 2  # once after apply, once after rollback
