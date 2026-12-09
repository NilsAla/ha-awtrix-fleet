"""Home Assistant Repairs issues for AWTRIX Fleet health monitoring."""

from __future__ import annotations

from datetime import UTC, datetime

from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir

from .const import (
    DEFAULT_OFFLINE_REPAIR_SECONDS,
    DEFAULT_REPEATED_ERROR_THRESHOLD,
    DOMAIN,
)
from .models import ClockConfig, ClockRuntimeState, FirmwareRelease, parse_semver


def async_update_clock_repairs(
    hass: HomeAssistant,
    clock: ClockConfig,
    state: ClockRuntimeState,
    latest_release: FirmwareRelease | None,
    recent_error_count: int,
) -> None:
    """Create or clear Repairs issues for offline clocks, outdated firmware, and repeated errors."""
    label = clock.device_name or clock.hostname or clock.uid

    # 1. Offline > 5 minutes
    offline_issue_id = f"clock_offline_{clock.uid}"
    is_offline_long = False
    if not state.online and state.offline_since is not None:
        elapsed = (datetime.now(UTC) - state.offline_since).total_seconds()
        is_offline_long = elapsed >= DEFAULT_OFFLINE_REPAIR_SECONDS

    if is_offline_long:
        ir.async_create_issue(
            hass,
            DOMAIN,
            offline_issue_id,
            is_fixable=False,
            is_persistent=False,
            severity=ir.IssueSeverity.WARNING,
            translation_key="clock_offline",
            translation_placeholders={
                "clock_name": label,
                "host": clock.host,
            },
        )
    else:
        ir.async_delete_issue(hass, DOMAIN, offline_issue_id)

    # 2. Outdated firmware
    fw_issue_id = f"firmware_outdated_{clock.uid}"
    is_outdated = (
        latest_release is not None
        and state.version is not None
        and parse_semver(latest_release.version) > parse_semver(state.version)
    )
    if is_outdated and latest_release is not None and state.version is not None:
        ir.async_create_issue(
            hass,
            DOMAIN,
            fw_issue_id,
            is_fixable=False,
            is_persistent=False,
            severity=ir.IssueSeverity.WARNING,
            translation_key="firmware_outdated",
            translation_placeholders={
                "clock_name": label,
                "installed": state.version,
                "latest": latest_release.version,
            },
        )
    else:
        ir.async_delete_issue(hass, DOMAIN, fw_issue_id)

    # 3. Repeated errors
    err_issue_id = f"repeated_errors_{clock.uid}"
    if recent_error_count >= DEFAULT_REPEATED_ERROR_THRESHOLD:
        ir.async_create_issue(
            hass,
            DOMAIN,
            err_issue_id,
            is_fixable=False,
            is_persistent=False,
            severity=ir.IssueSeverity.ERROR,
            translation_key="repeated_errors",
            translation_placeholders={
                "clock_name": label,
                "count": str(recent_error_count),
            },
        )
    else:
        ir.async_delete_issue(hass, DOMAIN, err_issue_id)


def async_clear_clock_repairs(hass: HomeAssistant, uid: str) -> None:
    """Remove all Repairs issues associated with a removed clock."""
    for prefix in ("clock_offline", "firmware_outdated", "repeated_errors"):
        ir.async_delete_issue(hass, DOMAIN, f"{prefix}_{uid}")
