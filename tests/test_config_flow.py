"""Tests for AWTRIX Fleet Config Flow, Options Flow, Zeroconf, and Clock Subentries."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.awtrix_fleet.const import (
    CONF_EXPERT_MODE,
    CONF_HOST,
    CONF_LOG_RETENTION_DAYS,
    CONF_MQTT_HOST,
    CONF_MQTT_PASS,
    CONF_MQTT_PORT,
    CONF_MQTT_PREFIX,
    CONF_ROOM_CODE,
    CONF_UID,
    DOMAIN,
    NAME,
    SUBENTRY_TYPE_CLOCK,
)

from .conftest import make_fleet_entry


async def test_user_flow_single_instance(hass: HomeAssistant, patch_mqtt) -> None:
    """Test creating the single AWTRIX Fleet entry and blocking duplicates."""
    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_USER}
        )
        assert result["type"] is FlowResultType.FORM
        assert result["step_id"] == "user"

        result2 = await hass.config_entries.flow.async_configure(
            result["flow_id"],
            {
                CONF_MQTT_HOST: "192.168.42.10",
                CONF_MQTT_PORT: 1883,
                CONF_LOG_RETENTION_DAYS: 14,
            },
        )
        assert result2["type"] is FlowResultType.CREATE_ENTRY
        assert result2["title"] == NAME
        assert result2["options"][CONF_MQTT_HOST] == "192.168.42.10"
        assert result2["options"][CONF_LOG_RETENTION_DAYS] == 14

        # Second attempt must abort
        result3 = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_USER}
        )
        assert result3["type"] is FlowResultType.ABORT
        assert result3["reason"] == "single_instance_allowed"


async def test_options_flow(hass: HomeAssistant, patch_mqtt) -> None:
    """Test updating options via OptionsFlow."""
    entry = make_fleet_entry()
    entry.add_to_hass(hass)
    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

        result = await hass.config_entries.options.async_init(entry.entry_id)
        assert result["type"] is FlowResultType.FORM

        result2 = await hass.config_entries.options.async_configure(
            result["flow_id"],
            {
                CONF_MQTT_HOST: "192.168.42.10",
                CONF_MQTT_PORT: 1883,
                CONF_MQTT_PASS: "new_secret",
                CONF_LOG_RETENTION_DAYS: 45,
                CONF_EXPERT_MODE: True,
            },
        )
        assert result2["type"] is FlowResultType.CREATE_ENTRY
        assert entry.options[CONF_LOG_RETENTION_DAYS] == 45
        assert entry.options[CONF_EXPERT_MODE] is True


async def test_zeroconf_routes_to_inbox_when_configured(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Zeroconf discovery on an active fleet registers clock in inbox and aborts flow."""
    entry = make_fleet_entry()
    entry.add_to_hass(hass)
    with (
        patch(
            "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
            new_callable=AsyncMock,
        ),
        patch(
            "custom_components.awtrix_fleet.api.discovery.FleetDiscoveryManager.async_register_host",
            new_callable=AsyncMock,
        ) as mock_register,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

        info = SimpleNamespace(host="192.168.99.157", port=80, hostname="bu-awtrix.local.")
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": config_entries.SOURCE_ZEROCONF}, data=info
        )
        await hass.async_block_till_done()

        assert result["type"] is FlowResultType.ABORT
        assert result["reason"] == "already_configured"
        mock_register.assert_awaited_once_with(
            "192.168.99.157", 80, source="zeroconf", hostname="bu-awtrix.local"
        )


async def test_clock_subentry_flow_and_duplicate_guard(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Test native ConfigSubentryFlow adding a clock and blocking duplicate UID."""
    entry = make_fleet_entry()
    entry.add_to_hass(hass)
    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

        result = await hass.config_entries.subentries.async_init(
            (entry.entry_id, SUBENTRY_TYPE_CLOCK),
            context={"source": "user"},
        )
        assert result["type"] is FlowResultType.FORM

        result2 = await hass.config_entries.subentries.async_configure(
            result["flow_id"],
            {
                CONF_UID: "e8db841e8148",
                CONF_HOST: "192.168.99.157",
                CONF_ROOM_CODE: "bu",
                CONF_MQTT_PREFIX: "bu-awtrix",
            },
        )
        assert result2["type"] is FlowResultType.CREATE_ENTRY
        assert len(entry.subentries) == 1

        # Duplicate UID must show error
        result3 = await hass.config_entries.subentries.async_init(
            (entry.entry_id, SUBENTRY_TYPE_CLOCK),
            context={"source": "user"},
        )
        result4 = await hass.config_entries.subentries.async_configure(
            result3["flow_id"],
            {
                CONF_UID: "e8db841e8148",
                CONF_HOST: "192.168.99.157",
                CONF_ROOM_CODE: "bu",
                CONF_MQTT_PREFIX: "bu-awtrix",
            },
        )
        assert result4["type"] is FlowResultType.FORM
        assert result4["errors"]["base"] == "already_configured"
