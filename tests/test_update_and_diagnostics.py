"""Tests for firmware UpdateEntity, OTA upload, and Diagnostics redaction."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, MagicMock, patch

from homeassistant.components.update import UpdateEntityFeature
from homeassistant.core import HomeAssistant

from custom_components.awtrix_fleet.const import DOMAIN
from custom_components.awtrix_fleet.diagnostics import async_get_config_entry_diagnostics
from custom_components.awtrix_fleet.models import FirmwareRelease

from .conftest import SAMPLE_TC001_DEVICE_112, make_clock_subentry_data, make_fleet_entry


async def test_update_entity_breaking_change_notes_and_ota_install(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Update entity advertises 1.1.2 -> 1.3.0, shows volume breaking change, and installs via POST /update."""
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
    manager.latest_release = FirmwareRelease(
        tag="v1.3.0",
        version="1.3.0",
        published_at="2026-11-27T23:43:45Z",
        html_url="https://github.com/Blueforcer/awtrix-ng/releases/tag/v1.3.0",
        release_notes="### New\n- Script host",
        assets={
            "firmware-awtrix-ng.bin": {
                "url": "https://github.com/Blueforcer/awtrix-ng/releases/download/v1.3.0/firmware-awtrix-ng.bin",
                "size": 1582304,
            }
        },
        has_breaking_changes=True,
        breaking_summary="v1.2.2: Breaking Changes",
    )

    patch_mqtt.fire("bu-awtrix/availability", "online", retain=True)
    patch_mqtt.fire("bu-awtrix/state/device", json.dumps(SAMPLE_TC001_DEVICE_112), retain=True)
    await hass.async_block_till_done()

    upd_state = hass.states.get("update.bu_awtrix_firmware")
    assert upd_state is not None
    assert upd_state.state == "on"
    assert upd_state.attributes["installed_version"] == "1.1.2"
    assert upd_state.attributes["latest_version"] == "1.3.0"
    assert upd_state.attributes["supported_features"] & UpdateEntityFeature.INSTALL

    # Check release notes include Breaking Change warning for 1.1.2 -> 1.3.0
    from custom_components.awtrix_fleet.update import AwtrixFirmwareUpdateEntity

    ent = AwtrixFirmwareUpdateEntity(manager, "e8db841e8148")
    notes = await ent.async_release_notes()
    assert notes is not None
    assert "Breaking Change ab 1.2.2" in notes
    assert "volume" in notes

    # Mock GitHub download + POST /update + post-reboot device verify
    mock_resp = AsyncMock()
    mock_resp.status = 200
    mock_resp.read = AsyncMock(return_value=b"FAKE_ESP32_FIRMWARE_BIN")
    mock_ctx = AsyncMock()
    mock_ctx.__aenter__.return_value = mock_resp
    mock_ctx.__aexit__.return_value = None
    mock_session = MagicMock()
    mock_session.get.return_value = mock_ctx

    with (
        patch(
            "custom_components.awtrix_fleet.coordinator.async_get_clientsession",
            return_value=mock_session,
        ),
        patch(
            "custom_components.awtrix_fleet.api.http_client.AwtrixHttpClient.upload_firmware",
            new_callable=AsyncMock,
            return_value={"ok": True},
        ) as mock_upload,
        patch(
            "custom_components.awtrix_fleet.api.http_client.AwtrixHttpClient.get_device",
            new_callable=AsyncMock,
            return_value={**SAMPLE_TC001_DEVICE_112, "version": "1.3.0"},
        ),
        patch("custom_components.awtrix_fleet.coordinator.asyncio.sleep", new_callable=AsyncMock),
    ):
        res = await manager.async_install_firmware("e8db841e8148")
        assert res["ok"] is True
        assert res["asset"] == "firmware-awtrix-ng.bin"
        assert res["verified_version"] == "1.3.0"
        mock_upload.assert_awaited_once_with(b"FAKE_ESP32_FIRMWARE_BIN", "firmware-awtrix-ng.bin")


async def test_diagnostics_redacts_all_secrets(hass: HomeAssistant, patch_mqtt) -> None:
    """Diagnostics must never leak authUser, authPass, or mqtt_pass."""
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

    diag = await async_get_config_entry_diagnostics(hass, entry)
    serialized = json.dumps(diag)
    assert "secret_pass_bu" not in serialized
    assert "awtrix_bu" not in serialized
    assert "super_secret_mqtt_pw" not in serialized
    assert "**REDACTED**" in serialized
