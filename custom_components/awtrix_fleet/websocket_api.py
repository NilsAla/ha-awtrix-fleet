"""WebSocket API commands (awtrix_fleet/*) for the AWTRIX Fleet sidebar panel."""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
import voluptuous as vol

from .api.http_client import AwtrixApiError
from .api.mqtt_client import MqttPayloadTooLargeError, UnsupportedPayloadKeyError
from .const import (
    CONF_EXPERT_MODE,
    CONF_LOG_RETENTION_DAYS,
    CONF_MQTT_HOST,
    CONF_MQTT_PASS,
    CONF_MQTT_PORT,
    CONF_MQTT_USER,
    CONF_UDP_BROADCAST,
    DEFAULT_LOG_RETENTION_DAYS,
    DEFAULT_MQTT_PORT,
    DEFAULT_UDP_BROADCAST,
    DOMAIN,
)
from .coordinator import FleetManager
from .wizard import suggest_clock_naming


def _get_manager(hass: HomeAssistant) -> FleetManager | None:
    return hass.data.get(DOMAIN, {}).get("manager")


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register all awtrix_fleet/* WebSocket commands."""
    commands = [
        ws_fleet_get,
        ws_discovery_scan,
        ws_clock_detail,
        ws_clock_screen,
        ws_clock_identify,
        ws_clock_rotate_auth,
        ws_clock_test_message,
        ws_clock_update_firmware,
        ws_wizard_inspect,
        ws_wizard_suggest,
        ws_wizard_plan,
        ws_wizard_apply,
        ws_logs_query,
        ws_inventory_get,
        ws_settings_update,
    ]
    for cmd in commands:
        websocket_api.async_register_command(hass, cmd)


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/fleet/get"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_fleet_get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return full fleet state: clocks, discovery inbox, latest release, options, areas."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return

    area_reg = ar.async_get(hass)
    areas = [
        {"area_id": a.id, "name": a.name}
        for a in sorted(area_reg.async_list_areas(), key=lambda x: x.name.lower())
    ]

    opts = manager.entry.options
    public_options = {
        CONF_MQTT_HOST: opts.get(CONF_MQTT_HOST, ""),
        CONF_MQTT_PORT: opts.get(CONF_MQTT_PORT, DEFAULT_MQTT_PORT),
        CONF_MQTT_USER: opts.get(CONF_MQTT_USER, ""),
        "has_mqtt_pass": bool(opts.get(CONF_MQTT_PASS)),
        CONF_LOG_RETENTION_DAYS: opts.get(CONF_LOG_RETENTION_DAYS, DEFAULT_LOG_RETENTION_DAYS),
        CONF_UDP_BROADCAST: opts.get(CONF_UDP_BROADCAST, DEFAULT_UDP_BROADCAST),
        CONF_EXPERT_MODE: bool(opts.get(CONF_EXPERT_MODE, False)),
    }

    connection.send_result(
        msg["id"],
        {
            "clocks": [manager.build_clock_snapshot(uid) for uid in sorted(manager.clocks)],
            "inbox": [item.to_dict() for item in manager.discovery.inbox],
            "latest_release": (
                manager.latest_release.to_dict() if manager.latest_release else None
            ),
            "inventory_count": len(manager.inventory.items),
            "options": public_options,
            "areas": areas,
            "storage": {
                "yaml_mirror": str(manager.storage.yaml_mirror_path),
                "database": str(manager.storage.db_path),
                "icons_dir": str(manager.storage.icons_dir),
            },
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/discovery/scan",
        vol.Optional("broadcast"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_discovery_scan(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Trigger an active UDP broadcast discovery scan."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    broadcast = msg.get("broadcast") or manager.entry.options.get(
        CONF_UDP_BROADCAST, DEFAULT_UDP_BROADCAST
    )
    found = await manager.discovery.async_scan_udp(broadcast_ip=str(broadcast))
    connection.send_result(
        msg["id"],
        {
            "found": [item.to_dict() for item in found],
            "inbox": [item.to_dict() for item in manager.discovery.inbox],
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/detail",
        vol.Required("uid"): str,
        vol.Optional("refresh", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_detail(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return detailed state for one clock, optionally refreshing via HTTP."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    if msg.get("refresh"):
        await manager.async_refresh_clock_http(uid)
    connection.send_result(msg["id"], manager.build_clock_snapshot(uid))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/screen",
        vol.Required("uid"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_screen(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Fetch live pixel matrix from GET /api/v1/display/screen."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    try:
        screen = await manager.get_http_client(uid, timeout=4.0).get_screen()
        connection.send_result(msg["id"], screen)
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], "clock_error", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/identify",
        vol.Required("host"): str,
        vol.Optional("port", default=80): int,
        vol.Optional("uid"): str,
        vol.Optional("label", default="AWTRIX FLEET"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_identify(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Blink indicator + display text on a clock to identify it physically."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    uid = (msg.get("uid") or "").lower()
    auth_user = ""
    auth_pass = ""
    if uid and uid in manager.clocks and manager.clocks[uid].auth_enabled:
        auth_user = manager.clocks[uid].auth_user
        auth_pass = manager.clocks[uid].auth_pass
    try:
        await manager.wizard.async_identify(
            msg["host"],
            msg["port"],
            auth_user=auth_user,
            auth_pass=auth_pass,
            label=msg["label"],
        )
        connection.send_result(msg["id"], {"ok": True})
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], "clock_error", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/rotate_auth",
        vol.Required("uid"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_rotate_auth(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Rotate random HTTP Basic Auth credentials for a managed clock."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    try:
        await manager.async_rotate_clock_auth(uid)
        connection.send_result(msg["id"], {"ok": True})
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], "rotate_failed", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/test_message",
        vol.Required("uid"): str,
        vol.Required("text"): str,
        vol.Optional("color", default="#00D4FF"): str,
        vol.Optional("duration_ms", default=5000): int,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_test_message(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send a guarded test notification to a clock."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.bridges:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    try:
        await manager.bridges[uid].async_publish_command(
            "notify",
            {
                "text": msg["text"],
                "textColor": msg["color"],
                "durationMs": msg["duration_ms"],
                "wakeup": True,
            },
        )
        connection.send_result(msg["id"], {"ok": True})
    except (MqttPayloadTooLargeError, UnsupportedPayloadKeyError) as exc:
        connection.send_error(msg["id"], "payload_rejected", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/clock/update_firmware",
        vol.Required("uid"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_update_firmware(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Trigger OTA firmware installation via POST /update and verify."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    try:
        res = await manager.async_install_firmware(uid)
        connection.send_result(msg["id"], res)
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], "update_failed", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/wizard/inspect",
        vol.Required("host"): str,
        vol.Optional("port", default=80): int,
        vol.Optional("auth_user", default=""): str,
        vol.Optional("auth_pass", default=""): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_wizard_inspect(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Step 1 (Prüfen): Inspect a clock before onboarding/adopting."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        info = await manager.wizard.async_inspect(
            msg["host"],
            msg["port"],
            auth_user=msg["auth_user"],
            auth_pass=msg["auth_pass"],
        )
        connection.send_result(msg["id"], info)
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], exc.code or "inspect_failed", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/wizard/suggest",
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("area_name", default=""): str,
        vol.Optional("position", default=""): str,
        vol.Optional("uid"): vol.Any(str, None),
    }
)
@websocket_api.require_admin
@callback
def ws_wizard_suggest(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Step 3 (Raum & Name): Suggest naming & prefix with collision detection."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    area_name = msg.get("area_name") or ""
    if not area_name and msg.get("area_id"):
        area = ar.async_get(hass).async_get_area(msg["area_id"])
        if area:
            area_name = area.name

    suggestion = suggest_clock_naming(
        area_name=area_name,
        existing_clocks=list(manager.clocks.values()),
        known_mqtt_prefixes=manager.discovery.known_mqtt_prefixes,
        position=msg.get("position", ""),
        ignore_uid=msg.get("uid"),
    )
    connection.send_result(msg["id"], suggestion)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/wizard/plan",
        vol.Required("current_system"): dict,
        vol.Required("hostname"): str,
        vol.Required("mqtt_prefix"): str,
        vol.Optional("enable_auth", default=True): bool,
    }
)
@websocket_api.require_admin
@callback
def ws_wizard_plan(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Step 7 (Prüfen & Anwenden): Preview exact diff and migration warnings."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        diff = manager.wizard.build_plan(
            current_system=msg["current_system"],
            hostname=msg["hostname"],
            mqtt_prefix=msg["mqtt_prefix"],
            enable_auth=msg["enable_auth"],
            auth_user="(auto-generated)",
            auth_pass="(auto-generated)",
            integration_options=dict(manager.entry.options),
            inventory_items=manager.inventory.items,
        )
        connection.send_result(msg["id"], diff.public_dict())
    except ValueError as exc:
        connection.send_error(msg["id"], "invalid_input", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/wizard/apply",
        vol.Required("uid"): str,
        vol.Required("host"): str,
        vol.Optional("port", default=80): int,
        vol.Required("room_code"): str,
        vol.Optional("position", default=""): str,
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Required("device_name"): str,
        vol.Required("hostname"): str,
        vol.Required("mqtt_prefix"): str,
        vol.Optional("enable_auth", default=True): bool,
        vol.Optional("current_auth_user", default=""): str,
        vol.Optional("current_auth_pass", default=""): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_wizard_apply(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Execute onboarding/adoption with snapshot, verify, cleanup, and rollback."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    result = await manager.async_apply_wizard(msg)
    connection.send_result(
        msg["id"],
        {
            "ok": result.ok,
            "step": result.step,
            "rolled_back": result.rolled_back,
            "cleaned_mqtt_entities": result.cleaned_mqtt_entities,
            "error": result.error,
            "clock": result.clock_config.public_dict() if result.clock_config else None,
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/logs/query",
        vol.Optional("uid"): vol.Any(str, None),
        vol.Optional("level"): vol.Any(str, None),
        vol.Optional("search"): vol.Any(str, None),
        vol.Optional("limit", default=100): vol.All(vol.Coerce(int), vol.Range(min=1, max=500)),
        vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(min=0)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_logs_query(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Query paginated and filtered clock logs from SQLite."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    items, total = await manager.storage.database.async_query_logs(
        uid=msg.get("uid") or None,
        level=msg.get("level") or None,
        search=msg.get("search") or None,
        limit=msg["limit"],
        offset=msg["offset"],
    )
    connection.send_result(
        msg["id"],
        {
            "items": items,
            "total": total,
            "limit": msg["limit"],
            "offset": msg["offset"],
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/inventory/get",
        vol.Optional("rescan", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_inventory_get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return read-only Bestandsaufnahme of existing AWTRIX automations & scripts."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    if msg.get("rescan"):
        await manager.async_refresh_inventory()
    connection.send_result(
        msg["id"],
        {
            "items": [item.to_dict() for item in manager.inventory.items],
            "hardcoded_count": len(manager.inventory.get_hardcoded_prefix_usages()),
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/settings/update",
        vol.Optional(CONF_MQTT_HOST): str,
        vol.Optional(CONF_MQTT_PORT): vol.All(vol.Coerce(int), vol.Range(min=1, max=65535)),
        vol.Optional(CONF_MQTT_USER): str,
        vol.Optional(CONF_MQTT_PASS): str,
        vol.Optional(CONF_LOG_RETENTION_DAYS): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
        vol.Optional(CONF_UDP_BROADCAST): str,
        vol.Optional(CONF_EXPERT_MODE): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_settings_update(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Update integration options from the panel Settings view."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    new_opts = dict(manager.entry.options)
    for key in (
        CONF_MQTT_HOST,
        CONF_MQTT_PORT,
        CONF_MQTT_USER,
        CONF_MQTT_PASS,
        CONF_LOG_RETENTION_DAYS,
        CONF_UDP_BROADCAST,
        CONF_EXPERT_MODE,
    ):
        if key in msg:
            # Keep existing password if panel sent empty string intentionally omitted
            if key == CONF_MQTT_PASS and msg[key] == "":
                continue
            new_opts[key] = msg[key]

    hass.config_entries.async_update_entry(manager.entry, options=new_opts)
    await manager.async_sync_config_mirror()
    connection.send_result(msg["id"], {"ok": True})
