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
    CONF_SLEEP_MODE_ENTITY,
    CONF_UDP_BROADCAST,
    DEFAULT_LOG_RETENTION_DAYS,
    DEFAULT_MQTT_PORT,
    DEFAULT_SLEEP_MODE_ENTITY,
    DEFAULT_UDP_BROADCAST,
    DOMAIN,
)
from .coordinator import FleetManager
from .feeds import FEED_TEMPLATES
from .wizard import suggest_clock_naming


def _get_manager(hass: HomeAssistant) -> FleetManager | None:
    return hass.data.get(DOMAIN, {}).get("manager")


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    """Register all awtrix_fleet/* WebSocket commands."""
    commands = [
        ws_fleet_get,
        ws_discovery_scan,
        ws_discovery_dismiss,
        ws_clock_detail,
        ws_clock_screen,
        ws_clock_identify,
        ws_clock_rotate_auth,
        ws_clock_credentials,
        ws_clock_test_message,
        ws_clock_update_firmware,
        ws_wizard_inspect,
        ws_wizard_suggest,
        ws_wizard_plan,
        ws_wizard_apply,
        ws_logs_query,
        ws_inventory_get,
        ws_settings_update,
        # Phase 2: Feeds & Ablaufplan
        ws_feeds_list,
        ws_feeds_save,
        ws_feeds_delete,
        ws_feeds_preview,
        ws_feeds_test,
        ws_feeds_pause,
        ws_apps_order_get,
        ws_apps_order_set,
        # Phase 2: Notifications & History
        ws_notifications_list,
        ws_notifications_save,
        ws_notifications_delete,
        ws_notifications_preview,
        ws_notifications_test,
        ws_notifications_history,
        ws_notifications_resend,
        # Phase 2: Indicators
        ws_indicators_list,
        ws_indicators_save,
        ws_indicators_delete,
        # Phase 2: Zeitplan
        ws_timeline_get,
        # Phase 2: Icons & LaMetric
        ws_icons_list,
        ws_icons_upload,
        ws_icons_delete,
        ws_icons_lametric_search,
        ws_icons_lametric_import,
        ws_icons_sync,
        # Phase 2: Migration Assistant
        ws_migration_analyze,
        ws_migration_apply,
        ws_migration_undo,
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
        CONF_SLEEP_MODE_ENTITY: opts.get(CONF_SLEEP_MODE_ENTITY, DEFAULT_SLEEP_MODE_ENTITY),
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
            "feeds_count": len(manager.feeds.list_feeds()),
            "notifications_count": len(manager.notifications.list_notifications()),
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
        vol.Required("type"): "awtrix_fleet/discovery/dismiss",
        vol.Optional("uid"): vol.Any(str, None),
        vol.Optional("host"): vol.Any(str, None),
        vol.Optional("mqtt_prefix"): vol.Any(str, None),
        vol.Optional("clear_retained_mqtt", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_discovery_dismiss(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Dismiss a discovered clock from the inbox and optionally clear stale retained MQTT topics."""
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    await manager.discovery.async_dismiss_item(
        uid=msg.get("uid") or None,
        host=msg.get("host") or None,
        prefix=msg.get("mqtt_prefix") or None,
        clear_retained_mqtt=bool(msg.get("clear_retained_mqtt", False)),
    )
    connection.send_result(msg["id"], {"ok": True})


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
        vol.Required("type"): "awtrix_fleet/clock/credentials",
        vol.Required("uid"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_clock_credentials(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Return Web-UI Basic Auth credentials on explicit admin request (never logged/mirrored)."""
    manager = _get_manager(hass)
    uid = msg["uid"].lower()
    if manager is None or uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Clock {uid} not found")
        return
    clock = manager.clocks[uid]
    connection.send_result(
        msg["id"],
        {
            "uid": uid,
            "auth_enabled": clock.auth_enabled,
            "auth_user": clock.auth_user if clock.auth_enabled else "",
            "auth_pass": clock.auth_pass if clock.auth_enabled else "",
            "web_ui_url": (
                f"http://{clock.host}" if clock.port == 80 else f"http://{clock.host}:{clock.port}"
            ),
        },
    )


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
        vol.Optional(CONF_SLEEP_MODE_ENTITY): str,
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
        CONF_SLEEP_MODE_ENTITY,
    ):
        if key in msg:
            # Keep existing password if panel sent empty string intentionally omitted
            if key == CONF_MQTT_PASS and msg[key] == "":
                continue
            new_opts[key] = msg[key]

    hass.config_entries.async_update_entry(manager.entry, options=new_opts)
    await manager.async_sync_config_mirror()
    await manager.feeds.async_reload_listeners()
    connection.send_result(msg["id"], {"ok": True})


# ======================================================================
# Phase 2 WebSocket Commands: Feeds, Ablaufplan, Notifications, Indicators,
# Zeitplan, Icons/LaMetric, Migration Assistant
# ======================================================================


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/feeds/list"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_list(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    feeds = manager.feeds.list_feeds()
    stats = await manager.storage.database.async_delivery_stats("feed", days=30)
    enriched = []
    for f in feeds:
        preview = manager.feeds.render_feed(f)
        enriched.append({**f, "preview": preview, "stats": stats.get(f["id"], {})})
    connection.send_result(msg["id"], {"items": enriched, "templates": FEED_TEMPLATES})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/feeds/save", vol.Required("feed"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    saved = await manager.feeds.async_save_feed(msg["feed"])
    connection.send_result(msg["id"], {"feed": saved, "preview": manager.feeds.render_feed(saved)})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/feeds/delete", vol.Required("id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    deleted = await manager.feeds.async_delete_feed(msg["id"])
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/feeds/preview", vol.Required("feed"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_preview(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    connection.send_result(msg["id"], manager.feeds.render_feed(msg["feed"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/feeds/test",
        vol.Required("feed"): dict,
        vol.Optional("target_uids"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_test(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.feeds.async_test_feed(msg["feed"], target_uids=msg.get("target_uids"))
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/feeds/pause",
        vol.Required("id"): str,
        vol.Optional("resume", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_feeds_pause(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    updated = await manager.feeds.async_pause_feed_today(msg["id"], resume=bool(msg.get("resume")))
    if not updated:
        connection.send_error(msg["id"], "not_found", f"Feed '{msg['id']}' not found")
        return
    connection.send_result(msg["id"], {"feed": updated})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/apps/order/get", vol.Required("uid"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_apps_order_get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    uid = msg["uid"].lower()
    if uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Unknown clock '{uid}'")
        return
    await manager.async_refresh_clock_http(uid)
    snap = manager.build_clock_snapshot(uid)
    connection.send_result(msg["id"], {"uid": uid, "apps": snap["apps"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/apps/order/set",
        vol.Required("uid"): str,
        vol.Required("order"): [str],
        vol.Required("disabled"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_apps_order_set(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    uid = msg["uid"].lower()
    if uid not in manager.clocks:
        connection.send_error(msg["id"], "not_found", f"Unknown clock '{uid}'")
        return
    client = manager.get_http_client(uid, timeout=10.0)
    try:
        resp = await client.put_apps_order(order=msg["order"], disabled=msg["disabled"])
        await manager.async_refresh_clock_http(uid)
        connection.send_result(msg["id"], {"ok": True, "response": resp})
    except AwtrixApiError as exc:
        connection.send_error(msg["id"], "api_error", str(exc))


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/notifications/list"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_list(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    notifs = manager.notifications.list_notifications()
    stats = await manager.storage.database.async_delivery_stats("notification", days=30)
    enriched = [
        {
            **n,
            "preview": manager.notifications.build_preview(n),
            "stats": stats.get(n["id"], {"count_30d": 0, "last_fired": None}),
        }
        for n in notifs
    ]
    connection.send_result(msg["id"], {"items": enriched})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/notifications/save", vol.Required("notification"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    saved = await manager.notifications.async_save_notification(msg["notification"])
    connection.send_result(
        msg["id"],
        {"notification": saved, "preview": manager.notifications.build_preview(saved)},
    )


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/notifications/delete", vol.Required("id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    deleted = await manager.notifications.async_delete_notification(msg["id"])
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/notifications/preview",
        vol.Required("notification"): dict,
        vol.Optional("lang", default="de"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_preview(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    connection.send_result(
        msg["id"],
        manager.notifications.build_preview(msg["notification"], lang=msg.get("lang", "de")),
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/notifications/test",
        vol.Required("notification"): dict,
        vol.Optional("target_uids"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_test(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.notifications.async_fire_notification(
        msg["notification"],
        is_test=True,
        override_targets=msg.get("target_uids"),
    )
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/notifications/history",
        vol.Optional("notification_id"): vol.Any(str, None),
        vol.Optional("limit", default=50): vol.All(vol.Coerce(int), vol.Range(min=1, max=300)),
        vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(min=0)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_history(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    items, total = await manager.storage.database.async_query_deliveries(
        item_type="notification",
        item_id=msg.get("notification_id") or None,
        limit=msg["limit"],
        offset=msg["offset"],
    )
    connection.send_result(msg["id"], {"items": items, "total": total})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/notifications/resend", vol.Required("record_id"): int}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_notifications_resend(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        res = await manager.notifications.async_resend_history_item(msg["record_id"])
        connection.send_result(msg["id"], res)
    except ValueError as exc:
        connection.send_error(msg["id"], "not_found", str(exc))


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/indicators/list"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_indicators_list(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    connection.send_result(msg["id"], {"items": manager.indicators.list_indicators()})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/indicators/save", vol.Required("indicator"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_indicators_save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    saved = await manager.indicators.async_save_indicator(msg["indicator"])
    connection.send_result(msg["id"], {"indicator": saved})


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/indicators/delete", vol.Required("id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_indicators_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    deleted = await manager.indicators.async_delete_indicator(msg["id"])
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/timeline/get"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_timeline_get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    connection.send_result(msg["id"], await manager.async_build_timeline())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/icons/list",
        vol.Optional("search"): vol.Any(str, None),
        vol.Optional("source"): vol.Any(str, None),
        vol.Optional("limit", default=200): vol.All(vol.Coerce(int), vol.Range(min=1, max=500)),
        vol.Optional("offset", default=0): vol.All(vol.Coerce(int), vol.Range(min=0)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_list(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.icons.async_list_icons(
        search=msg.get("search") or None,
        source=msg.get("source") or None,
        limit=msg["limit"],
        offset=msg["offset"],
    )
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/icons/upload",
        vol.Required("icon_id"): str,
        vol.Required("data_base64"): str,
        vol.Optional("alias"): vol.Any(str, None),
        vol.Optional("tags"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_upload(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        res = await manager.icons.async_upload_base64(
            icon_id=msg["icon_id"],
            data_base64=msg["data_base64"],
            alias=msg.get("alias"),
            tags=msg.get("tags"),
        )
        connection.send_result(msg["id"], {"icon": res})
    except Exception as exc:  # noqa: BLE001
        connection.send_error(msg["id"], "upload_failed", str(exc))


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/icons/delete", vol.Required("icon_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    deleted = await manager.icons.async_delete_icon(msg["icon_id"])
    connection.send_result(msg["id"], {"deleted": deleted})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/icons/lametric/search",
        vol.Optional("query", default=""): str,
        vol.Optional("page", default=0): vol.All(vol.Coerce(int), vol.Range(min=0)),
        vol.Optional("page_size", default=24): vol.All(vol.Coerce(int), vol.Range(min=1, max=60)),
        vol.Optional("refresh_remote", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_lametric_search(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.icons.async_search_lametric(
        query=msg["query"],
        page=msg["page"],
        page_size=msg["page_size"],
        refresh_remote=bool(msg["refresh_remote"]),
    )
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/icons/lametric/import",
        vol.Required("lametric_id"): str,
        vol.Optional("alias"): vol.Any(str, None),
        vol.Optional("tags"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_lametric_import(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        res = await manager.icons.async_import_lametric(
            msg["lametric_id"],
            alias=msg.get("alias"),
            tags=msg.get("tags"),
        )
        connection.send_result(msg["id"], {"icon": res})
    except Exception as exc:  # noqa: BLE001
        connection.send_error(msg["id"], "import_failed", str(exc))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/icons/sync",
        vol.Optional("target_uids"): [str],
        vol.Optional("icon_ids"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_icons_sync(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.icons.async_sync_to_clocks(
        target_uids=msg.get("target_uids"),
        icon_ids=msg.get("icon_ids"),
    )
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command({vol.Required("type"): "awtrix_fleet/migration/analyze"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_migration_analyze(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    connection.send_result(msg["id"], await manager.migration.async_analyze())


@websocket_api.websocket_command(
    {
        vol.Required("type"): "awtrix_fleet/migration/apply",
        vol.Required("automation_entity_id"): str,
        vol.Required("target_kind"): vol.In(["feed", "notification"]),
        vol.Required("proposal"): dict,
        vol.Optional("disable_original", default=True): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_migration_apply(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    res = await manager.migration.async_apply_migration(
        automation_entity_id=msg["automation_entity_id"],
        target_kind=msg["target_kind"],
        proposal=msg["proposal"],
        disable_original=bool(msg.get("disable_original", True)),
    )
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {vol.Required("type"): "awtrix_fleet/migration/undo", vol.Required("migration_id"): str}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_migration_undo(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    manager = _get_manager(hass)
    if manager is None:
        connection.send_error(msg["id"], "not_loaded", "AWTRIX Fleet is not loaded")
        return
    try:
        res = await manager.migration.async_undo_migration(msg["migration_id"])
        connection.send_result(msg["id"], res)
    except ValueError as exc:
        connection.send_error(msg["id"], "undo_failed", str(exc))
