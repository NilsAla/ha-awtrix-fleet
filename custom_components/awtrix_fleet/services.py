"""Home Assistant service actions for AWTRIX Fleet (notify, push_app, dismiss, indicator, sync_icons)."""

from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers import config_validation as cv
import voluptuous as vol

from .const import DOMAIN
from .targeting import resolve_target_uids

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)


def _get_fleet(hass: HomeAssistant) -> FleetManager | None:
    entries = hass.data.get(DOMAIN, {})
    for val in entries.values():
        if hasattr(val, "clocks") and hasattr(val, "notifications"):
            return val
    return None


def _parse_targets(fleet: FleetManager, data: dict[str, Any]) -> list[str]:
    uids = data.get("uids")
    area_ids = data.get("area_ids")
    mode = str(data.get("target_mode") or "").lower()
    if uids:
        return resolve_target_uids(fleet, {"mode": "clocks", "uids": list(uids)})
    if area_ids:
        return resolve_target_uids(fleet, {"mode": "areas", "area_ids": list(area_ids)})
    if mode in ("all", "presence"):
        return resolve_target_uids(fleet, {"mode": mode})
    return resolve_target_uids(fleet, {"mode": "all"})


async def async_register_services(hass: HomeAssistant) -> None:
    """Register all AWTRIX Fleet HA services once."""
    if hass.services.has_service(DOMAIN, "notify"):
        return

    async def handle_notify(call: ServiceCall) -> None:
        fleet = _get_fleet(hass)
        if not fleet:
            return
        d = dict(call.data)
        notif_id = d.get("notification_id")
        target_uids = (
            _parse_targets(fleet, d)
            if any(k in d for k in ("uids", "area_ids", "target_mode"))
            else None
        )
        if notif_id:
            notif = fleet.notifications.get_notification(str(notif_id))
            if not notif:
                _LOGGER.warning("awtrix_fleet.notify: unknown notification_id '%s'", notif_id)
                return
            await fleet.notifications.async_fire_notification(
                notif,
                override_text=d.get("text"),
                override_targets=target_uids,
                trigger_context={"trigger": "service"},
            )
            return

        # Ad-hoc notification
        ad_hoc = {
            "id": "service_adhoc",
            "slug": str(d.get("name") or "service"),
            "name": str(d.get("name") or "Service Notification"),
            "tokens": [{"type": "text", "value": str(d.get("text") or "")}],
            "icon": str(d.get("icon") or ""),
            "color": str(d.get("color") or "#FFFFFF"),
            "sound": str(d.get("sound") or ""),
            "wakeup": bool(d.get("wakeup", True)),
            "stack": bool(d.get("stack", True)),
            "behavior": {
                "display_mode": "hold" if d.get("hold") else "once",
                "duration_s": int(d.get("duration_s", 10)),
            },
        }
        await fleet.notifications.async_fire_notification(
            ad_hoc,
            override_targets=target_uids or _parse_targets(fleet, d),
            trigger_context={"trigger": "service_adhoc"},
        )

    async def handle_push_app(call: ServiceCall) -> None:
        fleet = _get_fleet(hass)
        if not fleet:
            return
        d = dict(call.data)
        app_name = str(d["app_name"])
        uids = _parse_targets(fleet, d)
        if d.get("delete"):
            payload: dict[str, Any] | str = ""
        else:
            payload = {"text": str(d.get("text") or "")}
            if d.get("icon"):
                payload["icon"] = str(d["icon"])
            if d.get("color"):
                payload["textColor"] = str(d["color"])
            if d.get("duration_s"):
                payload["durationMs"] = int(d["duration_s"]) * 1000
            if d.get("progress") is not None:
                payload["progress"] = int(d["progress"])
        for uid in uids:
            bridge = fleet.bridges.get(uid)
            if bridge:
                await bridge.async_publish_command(f"apps/pushed/{app_name}", payload)

    async def handle_dismiss(call: ServiceCall) -> None:
        fleet = _get_fleet(hass)
        if not fleet:
            return
        d = dict(call.data)
        uids = _parse_targets(fleet, d)
        name = str(d.get("name") or "").strip()
        subtopic = f"notify/dismiss/{name}" if name else "notify/dismiss"
        for uid in uids:
            bridge = fleet.bridges.get(uid)
            if bridge:
                await bridge.async_publish_command(subtopic, "")

    async def handle_indicator(call: ServiceCall) -> None:
        fleet = _get_fleet(hass)
        if not fleet:
            return
        d = dict(call.data)
        slot = max(1, min(3, int(d.get("indicator", 1))))
        uids = _parse_targets(fleet, d)
        payload: dict[str, Any] | str = (
            ""
            if d.get("clear")
            else {
                "color": str(d.get("color") or "#F59E0B"),
                "blinkMs": int(d.get("blink_ms", 0)),
                "fadeMs": int(d.get("fade_ms", 0)),
            }
        )
        for uid in uids:
            bridge = fleet.bridges.get(uid)
            if bridge:
                await bridge.async_publish_command(f"indicators/{slot}", payload)

    async def handle_sync_icons(call: ServiceCall) -> None:
        fleet = _get_fleet(hass)
        if not fleet:
            return
        d = dict(call.data)
        uids = _parse_targets(fleet, d) if any(k in d for k in ("uids", "area_ids")) else None
        await fleet.icons.async_sync_to_clocks(target_uids=uids)

    hass.services.async_register(
        DOMAIN,
        "notify",
        handle_notify,
        schema=vol.Schema(
            {
                vol.Optional("notification_id"): cv.string,
                vol.Optional("name"): cv.string,
                vol.Optional("text"): cv.string,
                vol.Optional("icon"): cv.string,
                vol.Optional("color"): cv.string,
                vol.Optional("sound"): cv.string,
                vol.Optional("duration_s", default=10): vol.All(vol.Coerce(int), vol.Range(min=2, max=120)),
                vol.Optional("hold", default=False): cv.boolean,
                vol.Optional("wakeup", default=True): cv.boolean,
                vol.Optional("stack", default=True): cv.boolean,
                vol.Optional("target_mode"): vol.In(["all", "presence"]),
                vol.Optional("uids"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional("area_ids"): vol.All(cv.ensure_list, [cv.string]),
            }
        ),
    )

    hass.services.async_register(
        DOMAIN,
        "push_app",
        handle_push_app,
        schema=vol.Schema(
            {
                vol.Required("app_name"): cv.string,
                vol.Optional("text"): cv.string,
                vol.Optional("icon"): cv.string,
                vol.Optional("color"): cv.string,
                vol.Optional("duration_s"): vol.All(vol.Coerce(int), vol.Range(min=2, max=60)),
                vol.Optional("progress"): vol.All(vol.Coerce(int), vol.Range(min=0, max=100)),
                vol.Optional("delete", default=False): cv.boolean,
                vol.Optional("target_mode"): vol.In(["all", "presence"]),
                vol.Optional("uids"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional("area_ids"): vol.All(cv.ensure_list, [cv.string]),
            }
        ),
    )

    hass.services.async_register(
        DOMAIN,
        "dismiss",
        handle_dismiss,
        schema=vol.Schema(
            {
                vol.Optional("name"): cv.string,
                vol.Optional("uids"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional("area_ids"): vol.All(cv.ensure_list, [cv.string]),
            }
        ),
    )

    hass.services.async_register(
        DOMAIN,
        "indicator",
        handle_indicator,
        schema=vol.Schema(
            {
                vol.Optional("indicator", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=3)),
                vol.Optional("color", default="#F59E0B"): cv.string,
                vol.Optional("blink_ms", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=5000)),
                vol.Optional("fade_ms", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=5000)),
                vol.Optional("clear", default=False): cv.boolean,
                vol.Optional("uids"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional("area_ids"): vol.All(cv.ensure_list, [cv.string]),
            }
        ),
    )

    hass.services.async_register(
        DOMAIN,
        "sync_icons",
        handle_sync_icons,
        schema=vol.Schema(
            {
                vol.Optional("uids"): vol.All(cv.ensure_list, [cv.string]),
                vol.Optional("area_ids"): vol.All(cv.ensure_list, [cv.string]),
            }
        ),
    )
