"""Managed Fleet Feeds (Zustand -> Pushed App) runtime engine for AWTRIX Fleet."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import contextlib
from datetime import UTC, datetime, timedelta
import logging
import re
from typing import TYPE_CHECKING, Any
import uuid

from homeassistant.core import Event, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.util import dt as dt_util

from .api.mqtt_client import MqttPayloadTooLargeError
from .const import SIGNAL_FEEDS_UPDATED, SIGNAL_FLEET_UPDATED
from .targeting import (
    is_sleep_mode_active,
    is_within_time_window,
    resolve_dynamic_color,
    resolve_target_uids,
)

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)
_APP_NAME_RE = re.compile(r"[^A-Za-z0-9_-]+")


def sanitize_app_name(raw: str) -> str:
    """Normalize a feed app_name to AWTRIX NG's [A-Za-z0-9_-]{1,32} constraint."""
    cleaned = _APP_NAME_RE.sub("_", raw.strip()).strip("_")[:32]
    return cleaned or f"feed_{uuid.uuid4().hex[:6]}"


FEED_TEMPLATES: list[dict[str, Any]] = [
    {
        "template_id": "room_temperature",
        "title_de": "Raumtemperatur",
        "title_en": "Room temperature",
        "description_de": "Zeigt Temperatur mit Farbverlauf (blau → grün → orange → rot).",
        "description_en": "Shows temperature with a color gradient (blue → green → orange → red).",
        "feed": {
            "name": "Raumtemperatur",
            "app_name": "raum_temp",
            "entity_id": "",
            "text_pattern": "{value}°",
            "decimals": 1,
            "color_mode": "gradient",
            "text_color": "#FFFFFF",
            "color_steps": [
                {"value": 17, "color": "#38BDF8"},
                {"value": 21, "color": "#22C55E"},
                {"value": 24, "color": "#F59E0B"},
                {"value": 27, "color": "#EF4444"},
            ],
            "icon": "2422",
            "duration_s": 7,
            "update_mode": "on_change",
            "min_interval_s": 30,
            "hide_in_sleep_mode": True,
            "disappear_mode": "unavailable",
            "targets": {"mode": "all", "uids": [], "area_ids": []},
        },
    },
    {
        "template_id": "printer_progress",
        "title_de": "3D-Drucker Fortschritt",
        "title_en": "3D printer progress",
        "description_de": "Zeigt Prozent + Fortschrittsbalken, verschwindet bei 0 % oder offline.",
        "description_en": "Shows percentage + progress bar, hides when 0% or unavailable.",
        "feed": {
            "name": "3D-Drucker Fortschritt",
            "app_name": "drucker_progress",
            "entity_id": "",
            "text_pattern": "{value}%",
            "decimals": 0,
            "color_mode": "fixed",
            "text_color": "#38BDF8",
            "color_steps": [],
            "icon": "10527",
            "show_progress": True,
            "progress_min": 0,
            "progress_max": 100,
            "progress_color": "#0EA5E9",
            "duration_s": 7,
            "update_mode": "on_change",
            "min_interval_s": 30,
            "hide_in_sleep_mode": False,
            "disappear_mode": "zero",
            "targets": {"mode": "all", "uids": [], "area_ids": []},
        },
    },
    {
        "template_id": "waste_collection",
        "title_de": "Müllabfuhr",
        "title_en": "Waste collection",
        "description_de": "Zeigt die nächste Abholung, sobald der Sensor einen Wert liefert.",
        "description_en": "Displays the next waste collection when the sensor is active.",
        "feed": {
            "name": "Müllabfuhr",
            "app_name": "muellabfuhr",
            "entity_id": "",
            "text_pattern": "{value}",
            "decimals": None,
            "color_mode": "fixed",
            "text_color": "#F59E0B",
            "color_steps": [],
            "icon": "5453",
            "duration_s": 8,
            "update_mode": "5m",
            "min_interval_s": 60,
            "hide_in_sleep_mode": True,
            "disappear_mode": "unavailable",
            "targets": {"mode": "all", "uids": [], "area_ids": []},
        },
    },
    {
        "template_id": "now_playing",
        "title_de": "Now Playing (Musik)",
        "title_en": "Now Playing (Music)",
        "description_de": "Zeigt den aktuellen Titel deines Media-Players, verschwindet bei Pause.",
        "description_en": "Shows the current track of your media player, hides when paused.",
        "feed": {
            "name": "Now Playing",
            "app_name": "now_playing",
            "entity_id": "",
            "attribute": "media_title",
            "text_pattern": "{value}",
            "decimals": None,
            "color_mode": "fixed",
            "text_color": "#22C55E",
            "color_steps": [],
            "icon": "57796",
            "duration_s": 10,
            "update_mode": "on_change",
            "min_interval_s": 5,
            "hide_in_sleep_mode": True,
            "disappear_mode": "unavailable",
            "visibility_state": "playing",
            "targets": {"mode": "all", "uids": [], "area_ids": []},
        },
    },
]


def normalize_feed(raw: dict[str, Any]) -> dict[str, Any]:
    """Normalize and apply defaults to a feed configuration dict."""
    feed_id = str(raw.get("id") or f"feed_{uuid.uuid4().hex[:8]}")
    name = str(raw.get("name") or "Neuer Inhalt").strip()
    app_name = sanitize_app_name(str(raw.get("app_name") or name))
    targets = raw.get("targets") if isinstance(raw.get("targets"), dict) else {}
    time_window = raw.get("time_window") if isinstance(raw.get("time_window"), dict) else {}
    decimals = raw.get("decimals")
    if decimals == "" or decimals is None:
        decimals_val: int | None = None
    else:
        try:
            decimals_val = max(0, min(4, int(decimals)))
        except (TypeError, ValueError):
            decimals_val = None

    return {
        "id": feed_id,
        "name": name,
        "app_name": app_name,
        "enabled": bool(raw.get("enabled", True)),
        "entity_id": str(raw.get("entity_id") or "").strip(),
        "attribute": str(raw.get("attribute") or "").strip(),
        "text_pattern": str(raw.get("text_pattern") or "{value}"),
        "decimals": decimals_val,
        "color_mode": str(raw.get("color_mode") or "fixed"),
        "text_color": str(raw.get("text_color") or "#FFFFFF").upper(),
        "color_steps": list(raw.get("color_steps") or []),
        "icon": str(raw.get("icon") or "").strip(),
        "show_progress": bool(raw.get("show_progress", False)),
        "progress_entity_id": str(raw.get("progress_entity_id") or "").strip(),
        "progress_min": float(raw.get("progress_min", 0)),
        "progress_max": float(raw.get("progress_max", 100)),
        "progress_color": str(raw.get("progress_color") or "#00FF00").upper(),
        "duration_s": max(2, min(60, int(raw.get("duration_s", 7)))),
        "update_mode": str(raw.get("update_mode") or "on_change"),
        "min_interval_s": max(0, min(3600, int(raw.get("min_interval_s", 30)))),
        "time_window": {
            "enabled": bool(time_window.get("enabled", False)),
            "start": str(time_window.get("start") or "07:00"),
            "end": str(time_window.get("end") or "23:00"),
            "days": list(time_window.get("days", [0, 1, 2, 3, 4, 5, 6])),
        },
        "hide_in_sleep_mode": bool(raw.get("hide_in_sleep_mode", True)),
        "disappear_mode": str(raw.get("disappear_mode") or "unavailable"),
        "stale_minutes": max(1, min(1440, int(raw.get("stale_minutes", 30)))),
        "visibility_entity_id": str(raw.get("visibility_entity_id") or "").strip(),
        "visibility_state": str(raw.get("visibility_state") or "").strip(),
        "targets": {
            "mode": str(targets.get("mode") or "all"),
            "uids": [str(u).lower() for u in targets.get("uids", [])],
            "area_ids": [str(a) for a in targets.get("area_ids", [])],
        },
        "paused_until": raw.get("paused_until"),
        "source_migration_id": raw.get("source_migration_id"),
    }


class FeedEngine:
    """Evaluates managed fleet feeds and publishes/removes them on target clocks."""

    def __init__(self, fleet: FleetManager) -> None:
        self._fleet = fleet
        self._unsubs: list[Callable[[], None]] = []
        self._last_sent_at: dict[str, datetime] = {}
        self._active_on_clocks: dict[str, set[str]] = {}  # feed_id -> set of uids currently pushed
        self._last_render: dict[str, dict[str, Any]] = {}

    def list_feeds(self) -> list[dict[str, Any]]:
        raw = self._fleet.storage.config_store.data.get("feeds", [])
        return [normalize_feed(item) for item in raw if isinstance(item, dict)]

    def get_feed(self, feed_id: str) -> dict[str, Any] | None:
        return next((f for f in self.list_feeds() if f["id"] == feed_id), None)

    async def async_start(self) -> None:
        """Bind HA state listeners and periodic tick for all feeds."""
        await self.async_reload_listeners()
        self._unsubs.append(
            async_track_time_interval(
                self._fleet.hass,
                self._async_periodic_tick,
                timedelta(minutes=1),
            )
        )

    async def async_stop(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

    async def async_reload_listeners(self) -> None:
        """Re-subscribe to all HA entities referenced by enabled feeds."""
        # Keep the periodic timer (index 0 if present? Better: clear all state listeners separately)
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

        entities: set[str] = set()
        for feed in self.list_feeds():
            if not feed["enabled"]:
                continue
            for key in ("entity_id", "progress_entity_id", "visibility_entity_id"):
                ent = feed.get(key)
                if ent:
                    entities.add(ent)

        sleep_ent = str(
            self._fleet.entry.options.get("sleep_mode_entity", "input_boolean.schlafmodus") or ""
        ).strip()
        if sleep_ent:
            entities.add(sleep_ent)

        if entities:
            self._unsubs.append(
                async_track_state_change_event(
                    self._fleet.hass,
                    sorted(entities),
                    self._handle_entity_changed,
                )
            )
        self._unsubs.append(
            async_track_time_interval(
                self._fleet.hass,
                self._async_periodic_tick,
                timedelta(minutes=1),
            )
        )

    @callback
    def _handle_entity_changed(self, event: Event) -> None:
        entity_id = event.data.get("entity_id")
        if not entity_id:
            return
        for feed in self.list_feeds():
            if not feed["enabled"]:
                continue
            watched = {
                feed.get("entity_id"),
                feed.get("progress_entity_id"),
                feed.get("visibility_entity_id"),
            }
            sleep_ent = self._fleet.entry.options.get(
                "sleep_mode_entity", "input_boolean.schlafmodus"
            )
            if (entity_id in watched or entity_id == sleep_ent) and (
                feed["update_mode"] == "on_change" or entity_id == sleep_ent
            ):
                self._fleet.hass.async_create_task(
                    self.async_evaluate_feed(feed, reason=f"state:{entity_id}")
                )

    async def _async_periodic_tick(self, now: datetime) -> None:
        minute = dt_util.as_local(now).minute
        for feed in self.list_feeds():
            if not feed["enabled"]:
                continue
            mode = feed["update_mode"]
            should_run = (
                mode == "1m"
                or (mode == "5m" and minute % 5 == 0)
                or feed["time_window"].get("enabled")
                or feed["disappear_mode"] == "stale"
                or bool(feed.get("paused_until"))
            )
            if should_run:
                await self.async_evaluate_feed(feed, reason="schedule")

    def render_feed(self, feed: dict[str, Any]) -> dict[str, Any]:
        """Compute live display visibility, text, color, and exact AWTRIX NG JSON payload."""
        norm = normalize_feed(feed)
        now = datetime.now(UTC)

        # Pause check ("Heute pausieren")
        paused_until = norm.get("paused_until")
        if paused_until:
            try:
                until_dt = datetime.fromisoformat(str(paused_until))
                if until_dt.tzinfo is None:
                    until_dt = until_dt.replace(tzinfo=UTC)
                if now < until_dt:
                    return {
                        "visible": False,
                        "reason": "paused",
                        "text": "",
                        "payload": {},
                        "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
                    }
            except ValueError:
                pass

        if norm["hide_in_sleep_mode"] and is_sleep_mode_active(self._fleet):
            return {
                "visible": False,
                "reason": "sleep_mode",
                "text": "",
                "payload": {},
                "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
            }

        if not is_within_time_window(norm["time_window"], now):
            return {
                "visible": False,
                "reason": "outside_time_window",
                "text": "",
                "payload": {},
                "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
            }

        # Visibility condition entity
        vis_ent = norm["visibility_entity_id"] or norm["entity_id"]
        vis_state_req = norm["visibility_state"]
        if vis_ent and vis_state_req:
            vst = self._fleet.hass.states.get(vis_ent)
            if vst is None or vst.state.lower() != vis_state_req.lower():
                return {
                    "visible": False,
                    "reason": f"condition_not_met:{vis_ent}!={vis_state_req}",
                    "text": "",
                    "payload": {},
                    "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
                }

        entity_id = norm["entity_id"]
        state_obj = self._fleet.hass.states.get(entity_id) if entity_id else None
        raw_val: Any = None
        if state_obj is not None:
            raw_val = state_obj.attributes.get(norm["attribute"]) if norm["attribute"] else state_obj.state

        is_missing = (
            state_obj is None
            or raw_val is None
            or str(raw_val).strip() == ""
            or str(raw_val).lower() in ("unavailable", "unknown", "none")
        )

        if norm["disappear_mode"] == "unavailable" and is_missing:
            return {
                "visible": False,
                "reason": "entity_unavailable",
                "text": "",
                "payload": {},
                "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
            }

        if norm["disappear_mode"] == "stale" and state_obj is not None:
            age = now - state_obj.last_updated.astimezone(UTC)
            if age > timedelta(minutes=norm["stale_minutes"]):
                return {
                    "visible": False,
                    "reason": "entity_stale",
                    "text": "",
                    "payload": {},
                    "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
                }

        numeric_val: float | None = None
        if not is_missing:
            try:
                numeric_val = float(str(raw_val).replace(",", "."))
            except ValueError:
                numeric_val = None

        if norm["disappear_mode"] == "zero" and (is_missing or numeric_val == 0.0):
            return {
                "visible": False,
                "reason": "value_zero",
                "text": "",
                "payload": {},
                "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
            }

        # Format display value
        if is_missing:
            formatted_val = "–"
        elif numeric_val is not None and norm["decimals"] is not None:
            formatted_val = f"{numeric_val:.{norm['decimals']}f}"
        else:
            formatted_val = str(raw_val)

        unit = ""
        if state_obj is not None:
            unit = str(state_obj.attributes.get("unit_of_measurement") or "")

        pattern = norm["text_pattern"] or "{value}"
        text = (
            pattern.replace("{value}", formatted_val)
            .replace("{Wert}", formatted_val)
            .replace("{unit}", unit)
            .replace("{Einheit}", unit)
            .strip()
        )

        color = resolve_dynamic_color(
            color_mode=norm["color_mode"],
            fixed_color=norm["text_color"],
            color_steps=norm["color_steps"],
            numeric_value=numeric_val,
        )

        payload: dict[str, Any] = {
            "text": text,
            "textColor": color,
            "durationMs": int(norm["duration_s"]) * 1000,
        }
        if norm["icon"]:
            payload["icon"] = norm["icon"]

        if norm["show_progress"]:
            p_val = numeric_val
            if norm["progress_entity_id"]:
                pst = self._fleet.hass.states.get(norm["progress_entity_id"])
                if pst is not None:
                    try:
                        p_val = float(str(pst.state).replace(",", "."))
                    except ValueError:
                        p_val = None
            if p_val is not None:
                pmin = norm["progress_min"]
                pmax = norm["progress_max"]
                pct = 0 if pmax <= pmin else int(round(((p_val - pmin) / (pmax - pmin)) * 100))
                payload["progress"] = max(0, min(100, pct))
                payload["progressColor"] = norm["progress_color"]

        if norm["disappear_mode"] == "stale":
            payload["lifetimeMs"] = int(norm["stale_minutes"]) * 60 * 1000
            payload["lifetimeExpiry"] = "remove"

        return {
            "visible": True,
            "reason": "ok",
            "text": text,
            "color": color,
            "numeric_value": numeric_val,
            "payload": payload,
            "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
            "topic_suffix": f"cmd/apps/pushed/{norm['app_name']}",
        }

    async def async_evaluate_feed(
        self,
        feed: dict[str, Any],
        *,
        force: bool = False,
        reason: str = "manual",
    ) -> dict[str, Any]:
        """Render and publish (or remove) a managed feed on its target clocks."""
        norm = normalize_feed(feed)
        feed_id = norm["id"]
        now = datetime.now(UTC)

        if not force and norm["min_interval_s"] > 0:
            last = self._last_sent_at.get(feed_id)
            if last and (now - last).total_seconds() < norm["min_interval_s"]:
                return {"skipped": True, "reason": "min_interval"}

        rendered = self.render_feed(norm)
        self._last_render[feed_id] = rendered
        target_uids = rendered["target_uids"]
        prev_uids = self._active_on_clocks.get(feed_id, set())

        # Remove from clocks no longer targeted (or all clocks if feed hidden/disabled)
        remove_uids = prev_uids if (not norm["enabled"] or not rendered["visible"]) else (prev_uids - set(target_uids))
        for uid in sorted(remove_uids):
            bridge = self._fleet.bridges.get(uid)
            if bridge:
                try:
                    await bridge.async_publish_command(f"apps/pushed/{norm['app_name']}", "")
                except Exception as exc:  # noqa: BLE001
                    _LOGGER.debug("Failed removing pushed app %s on %s: %s", norm["app_name"], uid, exc)
        if not norm["enabled"] or not rendered["visible"]:
            self._active_on_clocks[feed_id] = set()
            if prev_uids:
                await self._fleet.storage.database.async_insert_delivery(
                    item_type="feed",
                    item_id=feed_id,
                    rendered_text=None,
                    target_uids=sorted(prev_uids),
                    status="suppressed" if rendered["reason"] in ("sleep_mode", "paused") else "removed",
                    reason=rendered["reason"],
                    trigger_context={"reason": reason},
                )
            return {"visible": False, "reason": rendered["reason"], "removed_from": sorted(remove_uids)}

        sent_uids: list[str] = []
        errors: dict[str, str] = {}
        for uid in target_uids:
            bridge = self._fleet.bridges.get(uid)
            if not bridge:
                continue
            try:
                await bridge.async_publish_command(
                    f"apps/pushed/{norm['app_name']}",
                    rendered["payload"],
                )
                sent_uids.append(uid)
            except MqttPayloadTooLargeError as exc:
                errors[uid] = str(exc)
            except Exception as exc:  # noqa: BLE001
                errors[uid] = str(exc)

        self._active_on_clocks[feed_id] = set(sent_uids)
        self._last_sent_at[feed_id] = now

        status = "sent" if sent_uids and not errors else ("rejected" if errors else "skipped")
        await self._fleet.storage.database.async_insert_delivery(
            item_type="feed",
            item_id=feed_id,
            rendered_text=rendered["text"],
            target_uids=sent_uids or target_uids,
            status=status,
            reason="; ".join(f"{u}: {m}" for u, m in errors.items()) if errors else reason,
            trigger_context={"app_name": norm["app_name"], "reason": reason},
        )
        return {"visible": True, "sent_uids": sent_uids, "errors": errors, "payload": rendered["payload"]}

    async def async_resync_clock(self, uid: str) -> int:
        """Re-push all enabled visible feeds targeting a clock (called after clock reboot)."""
        count = 0
        for feed in self.list_feeds():
            if not feed["enabled"]:
                continue
            rendered = self.render_feed(feed)
            if not rendered["visible"] or uid not in rendered["target_uids"]:
                continue
            bridge = self._fleet.bridges.get(uid)
            if not bridge:
                continue
            try:
                await bridge.async_publish_command(
                    f"apps/pushed/{feed['app_name']}", rendered["payload"]
                )
                self._active_on_clocks.setdefault(feed["id"], set()).add(uid)
                count += 1
                await asyncio.sleep(0.05)
            except Exception as exc:  # noqa: BLE001
                _LOGGER.debug("Resync feed %s to %s failed: %s", feed["app_name"], uid, exc)
        return count

    async def async_save_feed(self, raw: dict[str, Any]) -> dict[str, Any]:
        """Create or update a feed in config store, reload listeners, and evaluate immediately."""
        norm = normalize_feed(raw)
        data = dict(self._fleet.storage.config_store.data)
        feeds = [normalize_feed(f) for f in data.get("feeds", []) if isinstance(f, dict)]
        existing_idx = next((i for i, f in enumerate(feeds) if f["id"] == norm["id"]), None)
        old_app_name = feeds[existing_idx]["app_name"] if existing_idx is not None else None
        if existing_idx is not None:
            feeds[existing_idx] = norm
        else:
            feeds.append(norm)
        data["feeds"] = feeds
        await self._fleet.storage.config_store.async_save(data)

        # Clean up old app_name on clocks if renamed
        if old_app_name and old_app_name != norm["app_name"]:
            for uid in list(self._active_on_clocks.get(norm["id"], set())):
                bridge = self._fleet.bridges.get(uid)
                if bridge:
                    await bridge.async_publish_command(f"apps/pushed/{old_app_name}", "")

        await self.async_reload_listeners()
        await self.async_evaluate_feed(norm, force=True, reason="saved")
        async_dispatcher_send(self._fleet.hass, SIGNAL_FEEDS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return norm

    async def async_delete_feed(self, feed_id: str) -> bool:
        """Delete a feed and remove its pushed app from all clocks."""
        feed = self.get_feed(feed_id)
        if not feed:
            return False

        for uid in list(self._fleet.clocks.keys()):
            bridge = self._fleet.bridges.get(uid)
            if bridge:
                with contextlib.suppress(Exception):
                    await bridge.async_publish_command(f"apps/pushed/{feed['app_name']}", "")
        self._active_on_clocks.pop(feed_id, None)

        data = dict(self._fleet.storage.config_store.data)
        data["feeds"] = [
            f for f in data.get("feeds", []) if isinstance(f, dict) and f.get("id") != feed_id
        ]
        await self._fleet.storage.config_store.async_save(data)
        await self.async_reload_listeners()
        async_dispatcher_send(self._fleet.hass, SIGNAL_FEEDS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return True

    async def async_pause_feed_today(self, feed_id: str, *, resume: bool = False) -> dict[str, Any] | None:
        """Pause a feed until local midnight (or resume immediately)."""
        feed = self.get_feed(feed_id)
        if not feed:
            return None
        if resume:
            feed["paused_until"] = None
        else:
            local_now = dt_util.now()
            tomorrow = (local_now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
            feed["paused_until"] = tomorrow.astimezone(UTC).isoformat()
        return await self.async_save_feed(feed)

    async def async_test_feed(
        self,
        raw: dict[str, Any],
        *,
        target_uids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Temporarily preview a feed on one or more clocks using a short notification."""
        norm = normalize_feed(raw)
        rendered = self.render_feed(norm)
        uids = target_uids or rendered["target_uids"]
        preview_text = rendered["text"] or norm["name"]
        payload: dict[str, Any] = {
            "text": preview_text,
            "textColor": rendered.get("color", norm["text_color"]),
            "durationMs": min(10000, int(norm["duration_s"]) * 1000),
            "wakeup": True,
        }
        if norm["icon"]:
            payload["icon"] = norm["icon"]
        if "progress" in rendered.get("payload", {}):
            payload["progress"] = rendered["payload"]["progress"]
            payload["progressColor"] = rendered["payload"]["progressColor"]

        sent: list[str] = []
        errors: dict[str, str] = {}
        for uid in uids:
            bridge = self._fleet.bridges.get(uid)
            if not bridge:
                continue
            try:
                await bridge.async_publish_command("notify", payload)
                sent.append(uid)
            except Exception as exc:  # noqa: BLE001
                errors[uid] = str(exc)
        return {"sent_uids": sent, "errors": errors, "payload": payload, "text": preview_text}
