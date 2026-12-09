"""Tests for SQLite log collector, reboot cursor recovery, YAML mirror, backup hooks, and Repairs."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir

from custom_components.awtrix_fleet.backup import async_post_backup, async_pre_backup
from custom_components.awtrix_fleet.const import DOMAIN
from custom_components.awtrix_fleet.models import FirmwareRelease
from custom_components.awtrix_fleet.repairs import async_update_clock_repairs
from custom_components.awtrix_fleet.storage.database import FleetDatabase

from .conftest import make_clock_subentry_data, make_fleet_entry


async def test_log_collector_cursor_reboot_and_persistence(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Logs persist across restarts and reset cursor cleanly when clock reboots."""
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
    uid = "e8db841e8148"
    manager.states[uid].last_uptime = 1000

    # Poll 1: normal log lines (cursor 0 -> 12)
    with patch(
        "custom_components.awtrix_fleet.api.http_client.AwtrixHttpClient.get_logs",
        new_callable=AsyncMock,
        return_value={"next": 12, "lines": ["12:00:01 Wi-Fi connected", "12:00:02 ERROR mqtt failed"]},
    ):
        inserted = await manager.async_poll_clock_logs(uid)
        assert inserted == 2

    cursor, saved_uptime = await manager.storage.database.async_get_cursor(uid)
    assert cursor == 12
    assert saved_uptime == 1000

    # Simulate HA restart: open a fresh FleetDatabase pointing to the same SQLite file
    reopened = FleetDatabase(hass, manager.storage.db_path)
    await reopened.async_initialize()
    r_cursor, _ = await reopened.async_get_cursor(uid)
    assert r_cursor == 12
    items, total = await reopened.async_query_logs(uid=uid, level="error")
    assert total == 1
    assert "ERROR mqtt failed" in items[0]["message"]

    # Simulate clock reboot (uptime drops 1000 -> 5, next cursor resets to 2)
    manager.states[uid].last_uptime = 5
    with patch(
        "custom_components.awtrix_fleet.api.http_client.AwtrixHttpClient.get_logs",
        new_callable=AsyncMock,
        return_value={"next": 2, "lines": ["[    1s] Booting AWTRIX NG", "[    4s] Wi-Fi ok"]},
    ) as mock_get_logs:
        inserted2 = await manager.async_poll_clock_logs(uid)
        assert inserted2 == 2
        mock_get_logs.assert_awaited_once_with(after=0)

    cursor2, _ = await manager.storage.database.async_get_cursor(uid)
    assert cursor2 == 2


async def test_yaml_mirror_has_no_secrets_and_backup_hooks(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """YAML mirror contains config without secrets; backup hooks flush WAL cleanly."""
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
    yaml_path: Path = manager.storage.yaml_mirror_path
    assert yaml_path.is_file()
    content = yaml_path.read_text(encoding="utf-8")
    assert "bu-awtrix" in content
    assert "secret_pass_bu" not in content
    assert "super_secret_mqtt_pw" not in content

    # Backup pre/post hooks run cleanly and allow writes afterward
    await async_pre_backup(hass)
    await async_post_backup(hass)
    await manager.storage.database.async_set_cursor("e8db841e8148", 99, 123)
    c, _ = await manager.storage.database.async_get_cursor("e8db841e8148")
    assert c == 99


async def test_repairs_issues_create_and_clear(hass: HomeAssistant, patch_mqtt) -> None:
    """Repairs issues trigger for offline >5m, outdated firmware, and >=5 recent errors."""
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
    uid = "e8db841e8148"
    clock = manager.clocks[uid]
    state = manager.states[uid]
    state.online = False
    state.offline_since = datetime.now(UTC) - timedelta(minutes=6)
    state.device = {"version": "1.1.2"}

    release = FirmwareRelease(
        tag="v1.3.0",
        version="1.3.0",
        published_at="2026-11-27T23:43:45Z",
        html_url="https://github.com/Blueforcer/awtrix-ng/releases/tag/v1.3.0",
        release_notes="",
        assets={"firmware-awtrix-ng.bin": {"url": "https://example.invalid/fw.bin", "size": 100}},
    )

    async_update_clock_repairs(hass, clock, state, release, recent_error_count=6)
    issue_reg = ir.async_get(hass)
    assert issue_reg.async_get_issue(DOMAIN, f"clock_offline_{uid}") is not None
    assert issue_reg.async_get_issue(DOMAIN, f"firmware_outdated_{uid}") is not None
    assert issue_reg.async_get_issue(DOMAIN, f"repeated_errors_{uid}") is not None

    # Resolve all conditions -> all issues cleared
    state.online = True
    state.offline_since = None
    state.device = {"version": "1.3.0"}
    async_update_clock_repairs(hass, clock, state, release, recent_error_count=0)
    assert issue_reg.async_get_issue(DOMAIN, f"clock_offline_{uid}") is None
    assert issue_reg.async_get_issue(DOMAIN, f"firmware_outdated_{uid}") is None
    assert issue_reg.async_get_issue(DOMAIN, f"repeated_errors_{uid}") is None
