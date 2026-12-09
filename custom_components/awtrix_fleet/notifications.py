"""Notification Engine (Kernfeature Phase 2): token editor, triggers, reminders, dismiss, history."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import contextlib
from datetime import UTC, datetime, timedelta
import logging
import re
from typing import TYPE_CHECKING, Any
import uuid

from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event

from .api.mqtt_client import MqttPayloadTooLargeError
from .const import SIGNAL_FLEET_UPDATED, SIGNAL_NOTIFICATIONS_UPDATED
from .targeting import is_sleep_mode_active, resolve_target_uids

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)
_SLUG_RE = re.compile(r"[^A-Za-z0-9_-]+")


def _slugify(raw: str) -> str:
    return _SLUG_RE.sub("-", raw.strip().lower()).strip("-")[:32] or f"notif-{uuid.uuid4().hex[:6]}"


def normalize_notification(raw: dict[str, Any]) -> dict[str, Any]:
    """Normalize a notification rule dict with complete Phase 2 defaults."""
    notif_id = str(raw.get("id") or f"notif_{uuid.uuid4().hex[:8]}")
    name = str(raw.get("name") or "Neue Benachrichtigung").strip()
    slug = _slugify(str(raw.get("slug") or name or notif_id))
    trigger = raw.get("trigger") if isinstance(raw.get("trigger"), dict) else {}
    behavior = raw.get("behavior") if isinstance(raw.get("behavior"), dict) else {}
    quiet = raw.get("quiet") if isinstance(raw.get("quiet"), dict) else {}
    targets = raw.get("targets") if isinstance(raw.get("targets"), dict) else {}

    tokens = raw.get("tokens")
    if not isinstance(tokens, list) or not tokens:
        fallback_text = str(raw.get("text") or name)
        tokens = [{"type": "text", "value": fallback_text}]

    return {
        "id": notif_id,
        "slug": slug,
        "name": name,
        "enabled": bool(raw.get("enabled", True)),
        "trigger": {
            "type": str(trigger.get("type") or "state"),  # state | threshold | automation | action_only
            "entity_id": str(trigger.get("entity_id") or "").strip(),
            "to_state": str(trigger.get("to_state") or "on").strip(),
            "for_seconds": max(0, int(trigger.get("for_seconds", 0))),
            "operator": str(trigger.get("operator") or "above"),  # above | below
            "threshold": float(trigger.get("threshold", 0)) if trigger.get("threshold") not in (None, "") else 0.0,
            "automation_entity_id": str(trigger.get("automation_entity_id") or "").strip(),
        },
        "tokens": tokens,
        "icon": str(raw.get("icon") or "").strip(),
        "color": str(raw.get("color") or "#F59E0B").upper(),
        "sound": str(raw.get("sound") or "").strip(),
        "wakeup": bool(raw.get("wakeup", True)),
        "stack": bool(raw.get("stack", True)),
        "priority": str(raw.get("priority") or "normal"),  # low | normal | high
        "also_mobile_service": str(raw.get("also_mobile_service") or "").strip(),
        "behavior": {
            "display_mode": str(behavior.get("display_mode") or "once"),  # once | hold | while_active
            "duration_s": max(2, min(120, int(behavior.get("duration_s", 15)))),
            "repeat_mode": str(behavior.get("repeat_mode") or "none"),  # none | interval | every_trigger
            "repeat_interval_min": max(1, min(180, int(behavior.get("repeat_interval_min", 10)))),
            "repeat_max_count": max(1, min(20, int(behavior.get("repeat_max_count", 3)))),
            "dismiss_mode": str(behavior.get("dismiss_mode") or "after_duration"),
            # after_duration | on_state_change | on_button | on_other_entity
            "dismiss_state": str(behavior.get("dismiss_state") or "off").strip(),
            "dismiss_entity_id": str(behavior.get("dismiss_entity_id") or "").strip(),
            "dismiss_entity_state": str(behavior.get("dismiss_entity_state") or "off").strip(),
        },
        "targets": {
            "mode": str(targets.get("mode") or "all"),
            "uids": [str(u).lower() for u in targets.get("uids", [])],
            "area_ids": [str(a) for a in targets.get("area_ids", [])],
        },
        "quiet": {
            "cooldown_s": max(0, min(86400, int(quiet.get("cooldown_s", 0)))),
            "sleep_behavior": str(quiet.get("sleep_behavior") or "normal"),
            # normal | indicator_only | suppress
            "sleep_indicator_id": max(1, min(3, int(quiet.get("sleep_indicator_id", 1)))),
            "sleep_indicator_color": str(quiet.get("sleep_indicator_color") or "#F59E0B").upper(),
        },
        "source_migration_id": raw.get("source_migration_id"),
    }


def _format_duration_human(delta: timedelta) -> str:
    total_s = max(0, int(delta.total_seconds()))
    if total_s < 60:
        return f"{total_s} s"
    mins = total_s // 60
    if mins < 60:
        return f"{mins} min"
    hours = mins // 60
    rem = mins % 60
    return f"{hours} h {rem} min" if rem else f"{hours} h"


def render_tokens(
    hass: HomeAssistant,
    notif: dict[str, Any],
    context: dict[str, Any] | None = None,
) -> tuple[str, list[dict[str, str]] | None]:
    """Render token list into (plain_text, optional_colored_fragments).

    Supports chips: name, state, duration, time, previous_state, other_entity.
    """
    ctx = context or {}
    trigger = notif.get("trigger", {})
    default_entity_id = str(ctx.get("entity_id") or trigger.get("entity_id") or "")
    default_color = str(notif.get("color") or "#FFFFFF").upper()

    plain_parts: list[str] = []
    fragments: list[dict[str, str]] = []
    has_custom_chip_color = False

    for token in notif.get("tokens", []):
        if not isinstance(token, dict):
            continue
        ttype = token.get("type", "text")
        if ttype == "text":
            val = str(token.get("value", ""))
            plain_parts.append(val)
            fragments.append({"text": val, "color": default_color})
            continue

        chip = str(token.get("chip") or "state")
        ent_id = str(token.get("entity_id") or default_entity_id)
        st = hass.states.get(ent_id) if ent_id else None
        rendered = ""

        if chip == "name":
            if st is not None:
                rendered = str(st.attributes.get("friendly_name") or ent_id)
            else:
                rendered = ent_id or notif.get("name", "")
        elif chip == "state":
            raw_s = ctx.get("new_state") if "new_state" in ctx else (st.state if st else "–")
            attr = str(token.get("attribute") or "")
            if attr and st is not None:
                raw_s = st.attributes.get(attr, "–")
            rendered = _format_chip_value(raw_s, token, st)
        elif chip == "previous_state":
            raw_p = ctx.get("old_state") or "–"
            rendered = _format_chip_value(raw_p, token, st)
        elif chip == "duration":
            if st is not None and st.last_changed:
                rendered = _format_duration_human(datetime.now(UTC) - st.last_changed.astimezone(UTC))
            else:
                rendered = "0 min"
        elif chip == "time":
            rendered = datetime.now().strftime("%H:%M")
        elif chip == "other_entity":
            other_id = str(token.get("entity_id") or "")
            ost = hass.states.get(other_id) if other_id else None
            attr = str(token.get("attribute") or "")
            raw_o = (
                ost.attributes.get(attr, "–")
                if (ost and attr)
                else (ost.state if ost else "–")
            )
            rendered = _format_chip_value(raw_o, token, ost)

        chip_color = str(token.get("color") or "").strip().upper()
        if chip_color and chip_color.startswith("#") and chip_color != default_color:
            has_custom_chip_color = True
        plain_parts.append(rendered)
        fragments.append({"text": rendered, "color": chip_color or default_color})

    plain_text = "".join(plain_parts).strip()
    return plain_text, (fragments if has_custom_chip_color else None)


def _format_chip_value(raw: Any, token: dict[str, Any], state_obj: Any) -> str:
    val_str = str(raw)
    decimals = token.get("decimals")
    if decimals not in (None, ""):
        with contextlib.suppress(TypeError, ValueError):
            val_str = f"{float(val_str.replace(',', '.')):.{int(decimals)}f}"
    unit = str(token.get("unit") or "").strip()
    if not unit and token.get("include_unit") and state_obj is not None:
        unit = str(state_obj.attributes.get("unit_of_measurement") or "")
    return f"{val_str}{unit}" if unit else val_str


def tokens_to_jinja(notif: dict[str, Any]) -> str:
    """Generate a readable Home Assistant Jinja2 template from tokens (for Expert Mode)."""
    trigger = notif.get("trigger", {})
    default_ent = str(trigger.get("entity_id") or "sensor.example")
    parts: list[str] = []
    for token in notif.get("tokens", []):
        if not isinstance(token, dict):
            continue
        if token.get("type") == "text":
            parts.append(str(token.get("value", "")))
            continue
        chip = str(token.get("chip") or "state")
        ent = str(token.get("entity_id") or default_ent)
        if chip == "name":
            parts.append(f"{{{{ state_attr('{ent}', 'friendly_name') }}}}")
        elif chip == "state":
            attr = token.get("attribute")
            expr = f"state_attr('{ent}', '{attr}')" if attr else f"states('{ent}')"
            if token.get("decimals") not in (None, ""):
                expr = f"{expr} | float(0) | round({int(token['decimals'])})"
            parts.append(f"{{{{ {expr} }}}}{token.get('unit') or ''}")
        elif chip == "previous_state":
            parts.append("{{ trigger.from_state.state }}")
        elif chip == "duration":
            parts.append(f"{{{{ relative_time(states['{ent}'].last_changed) }}}}")
        elif chip == "time":
            parts.append("{{ now().strftime('%H:%M') }}")
        elif chip == "other_entity":
            other = str(token.get("entity_id") or "sensor.other")
            attr = token.get("attribute")
            expr = f"state_attr('{other}', '{attr}')" if attr else f"states('{other}')"
            if token.get("decimals") not in (None, ""):
                expr = f"{expr} | float(0) | round({int(token['decimals'])})"
            parts.append(f"{{{{ {expr} }}}}{token.get('unit') or ''}")
    return "".join(parts)


def summarize_behavior(notif: dict[str, Any], lang: str = "de") -> str:
    """Generate the human-readable Klartext summary for 'Wie lange, wie oft, wann weg?'."""
    norm = normalize_notification(notif)
    b = norm["behavior"]
    dmode = b["display_mode"]
    rmode = b["repeat_mode"]
    xmode = b["dismiss_mode"]
    dur = b["duration_s"]

    if lang == "en":
        if dmode == "hold":
            s1 = "Stays on screen until dismissed on the clock"
        elif dmode == "while_active":
            s1 = "Stays visible while the trigger condition is active"
        else:
            s1 = f"Shows the message for {dur} s"

        if rmode == "interval":
            s2 = (
                f", reminds every {b['repeat_interval_min']} min "
                f"(up to {b['repeat_max_count']}×) while still active"
            )
        elif rmode == "every_trigger":
            s2 = ", repeats on every new trigger"
        else:
            s2 = ""

        if xmode == "on_state_change":
            s3 = f", and disappears as soon as state changes to '{b['dismiss_state']}'."
        elif xmode == "on_button":
            s3 = ", and disappears when a clock button is pressed."
        elif xmode == "on_other_entity":
            s3 = f", and disappears when {b['dismiss_entity_id'] or 'the entity'} becomes '{b['dismiss_entity_state']}'."
        else:
            s3 = "."
        return s1 + s2 + s3

    if dmode == "hold":
        s1 = "Bleibt stehen, bis an der Uhr weggedrückt wird"
    elif dmode == "while_active":
        s1 = "Bleibt sichtbar, solange der Auslöser zutrifft"
    else:
        s1 = f"Zeigt die Nachricht {dur} s lang"

    if rmode == "interval":
        s2 = (
            f", erinnert alle {b['repeat_interval_min']} min "
            f"(höchstens {b['repeat_max_count']}×), solange der Auslöser noch zutrifft"
        )
    elif rmode == "every_trigger":
        s2 = ", wiederholt bei jeder neuen Auslösung"
    else:
        s2 = ""

    if xmode == "on_state_change":
        s3 = f" und verschwindet sofort, sobald der Zustand zu „{b['dismiss_state']}“ wechselt."
    elif xmode == "on_button":
        s3 = " und verschwindet per Tastendruck an der Uhr."
    elif xmode == "on_other_entity":
        s3 = f" und verschwindet, sobald {b['dismiss_entity_id'] or 'die gewählte Entität'} zu „{b['dismiss_entity_state']}“ wechselt."
    else:
        s3 = "."
    return s1 + s2 + s3


class NotificationEngine:
    """Manages triggers, delayed holds, self-scheduled reminders, auto-dismiss, and SQLite history."""

    def __init__(self, fleet: FleetManager) -> None:
        self._fleet = fleet
        self._unsubs: list[Callable[[], None]] = []
        self._for_tasks: dict[str, asyncio.Task[None]] = {}
        self._reminder_tasks: dict[str, asyncio.Task[None]] = {}
        self._last_fired: dict[str, datetime] = {}
        self._active_conditions: dict[str, bool] = {}

    def list_notifications(self) -> list[dict[str, Any]]:
        raw = self._fleet.storage.config_store.data.get("notifications", [])
        return [normalize_notification(item) for item in raw if isinstance(item, dict)]

    def get_notification(self, notif_id: str) -> dict[str, Any] | None:
        return next(
            (n for n in self.list_notifications() if n["id"] == notif_id or n["slug"] == notif_id),
            None,
        )

    async def async_start(self) -> None:
        await self.async_reload_listeners()

    async def async_stop(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        for task in [*self._for_tasks.values(), *self._reminder_tasks.values()]:
            if not task.done():
                task.cancel()
        self._for_tasks.clear()
        self._reminder_tasks.clear()

    async def async_reload_listeners(self) -> None:
        """Bind state-change and automation_triggered listeners for all enabled notifications."""
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

        watched_entities: set[str] = set()
        has_automation_trigger = False
        for n in self.list_notifications():
            if not n["enabled"]:
                continue
            trig = n["trigger"]
            if trig["type"] in ("state", "threshold") and trig["entity_id"]:
                watched_entities.add(trig["entity_id"])
            elif trig["type"] == "automation" and trig["automation_entity_id"]:
                has_automation_trigger = True
            if n["behavior"]["dismiss_mode"] == "on_other_entity" and n["behavior"]["dismiss_entity_id"]:
                watched_entities.add(n["behavior"]["dismiss_entity_id"])

        if watched_entities:
            self._unsubs.append(
                async_track_state_change_event(
                    self._fleet.hass,
                    sorted(watched_entities),
                    self._handle_state_change,
                )
            )
        if has_automation_trigger:
            self._unsubs.append(
                self._fleet.hass.bus.async_listen(
                    "automation_triggered",
                    self._handle_automation_triggered,
                )
            )

    def _cancel_timers(self, notif_id: str) -> None:
        for store in (self._for_tasks, self._reminder_tasks):
            t = store.pop(notif_id, None)
            if t and not t.done():
                t.cancel()

    def _matches_trigger_condition(self, notif: dict[str, Any], state_str: str) -> bool:
        trig = notif["trigger"]
        if trig["type"] == "state":
            return state_str.lower() == trig["to_state"].lower()
        if trig["type"] == "threshold":
            try:
                num = float(state_str.replace(",", "."))
            except ValueError:
                return False
            if trig["operator"] == "below":
                return num < trig["threshold"]
            return num > trig["threshold"]
        return False

    @callback
    def _handle_automation_triggered(self, event: Event) -> None:
        auto_id = str(event.data.get("entity_id") or "")
        if not auto_id:
            return
        for notif in self.list_notifications():
            if not notif["enabled"]:
                continue
            if (
                notif["trigger"]["type"] == "automation"
                and notif["trigger"]["automation_entity_id"] == auto_id
            ):
                self._fleet.hass.async_create_task(
                    self.async_fire_notification(
                        notif,
                        trigger_context={"trigger": "automation", "entity_id": auto_id},
                    )
                )

    @callback
    def _handle_state_change(self, event: Event) -> None:
        entity_id = str(event.data.get("entity_id") or "")
        new_st = event.data.get("new_state")
        old_st = event.data.get("old_state")
        if new_st is None:
            return
        new_val = str(new_st.state)
        old_val = str(old_st.state) if old_st is not None else ""

        for notif in self.list_notifications():
            if not notif["enabled"]:
                continue
            nid = notif["id"]
            trig = notif["trigger"]
            beh = notif["behavior"]

            # 1. Check dismiss via another entity
            if (
                beh["dismiss_mode"] == "on_other_entity"
                and beh["dismiss_entity_id"] == entity_id
                and new_val.lower() == beh["dismiss_entity_state"].lower()
            ):
                self._active_conditions[nid] = False
                self._cancel_timers(nid)
                self._fleet.hass.async_create_task(self.async_dismiss_notification(notif))

            # 2. Check trigger entity
            if trig["type"] not in ("state", "threshold") or trig["entity_id"] != entity_id:
                continue

            now_matches = self._matches_trigger_condition(notif, new_val)
            was_matching = self._matches_trigger_condition(notif, old_val) if old_val else False

            if now_matches:
                self._active_conditions[nid] = True
                if not was_matching or beh["repeat_mode"] == "every_trigger":
                    ctx = {
                        "trigger": trig["type"],
                        "entity_id": entity_id,
                        "old_state": old_val,
                        "new_state": new_val,
                    }
                    delay_s = int(trig.get("for_seconds", 0))
                    if delay_s > 0:
                        self._schedule_for_delay(notif, delay_s, ctx)
                    else:
                        self._fleet.hass.async_create_task(
                            self.async_fire_notification(notif, trigger_context=ctx)
                        )
            else:
                self._active_conditions[nid] = False
                self._cancel_timers(nid)
                should_dismiss = (
                    beh["display_mode"] == "while_active"
                    or (
                        beh["dismiss_mode"] == "on_state_change"
                        and (
                            not beh["dismiss_state"]
                            or new_val.lower() == beh["dismiss_state"].lower()
                        )
                    )
                )
                if should_dismiss:
                    self._fleet.hass.async_create_task(self.async_dismiss_notification(notif))

    def _schedule_for_delay(
        self,
        notif: dict[str, Any],
        delay_s: int,
        ctx: dict[str, Any],
    ) -> None:
        nid = notif["id"]
        prev = self._for_tasks.pop(nid, None)
        if prev and not prev.done():
            prev.cancel()

        async def _wait_and_fire() -> None:
            await asyncio.sleep(delay_s)
            if self._active_conditions.get(nid):
                await self.async_fire_notification(notif, trigger_context=ctx)

        self._for_tasks[nid] = self._fleet.hass.async_create_task(_wait_and_fire())

    def _schedule_reminders(self, notif: dict[str, Any], ctx: dict[str, Any]) -> None:
        nid = notif["id"]
        prev = self._reminder_tasks.pop(nid, None)
        if prev and not prev.done():
            prev.cancel()

        beh = notif["behavior"]
        if beh["repeat_mode"] != "interval":
            return
        interval_s = max(60, int(beh["repeat_interval_min"]) * 60)
        max_count = int(beh["repeat_max_count"])

        async def _reminder_loop() -> None:
            for attempt in range(1, max_count + 1):
                await asyncio.sleep(interval_s)
                if not self._active_conditions.get(nid):
                    return
                await self.async_fire_notification(
                    notif,
                    trigger_context={**ctx, "reminder": attempt},
                    is_reminder=True,
                )

        self._reminder_tasks[nid] = self._fleet.hass.async_create_task(_reminder_loop())

    def build_preview(
        self, raw: dict[str, Any], context: dict[str, Any] | None = None, lang: str = "de"
    ) -> dict[str, Any]:
        """Build live preview payload, rendered text, Jinja export, and Klartext summary."""
        norm = normalize_notification(raw)
        plain_text, fragments = render_tokens(self._fleet.hass, norm, context)
        payload = self._build_ng_payload(norm, plain_text, fragments)
        return {
            "text": plain_text,
            "fragments": fragments,
            "payload": payload,
            "jinja": tokens_to_jinja(norm),
            "summary": summarize_behavior(norm, lang=lang),
            "target_uids": resolve_target_uids(self._fleet, norm["targets"]),
        }

    def _build_ng_payload(
        self,
        norm: dict[str, Any],
        plain_text: str,
        fragments: list[dict[str, str]] | None,
    ) -> dict[str, Any]:
        beh = norm["behavior"]
        payload: dict[str, Any] = {
            "name": norm["slug"],
            "text": fragments if fragments else plain_text,
            "textColor": norm["color"],
            "wakeup": bool(norm["wakeup"]),
            "stack": bool(norm["stack"]),
        }
        if beh["display_mode"] in ("hold", "while_active"):
            payload["hold"] = True
        else:
            payload["durationMs"] = int(beh["duration_s"]) * 1000
        if norm["icon"]:
            payload["icon"] = norm["icon"]
        if norm["sound"]:
            payload["sound"] = norm["sound"]
        return payload

    async def async_fire_notification(
        self,
        notif: dict[str, Any],
        *,
        trigger_context: dict[str, Any] | None = None,
        is_test: bool = False,
        is_reminder: bool = False,
        override_text: str | None = None,
        override_targets: list[str] | None = None,
    ) -> dict[str, Any]:
        """Deliver a notification with cooldown, sleep-mode handling, MQTT publish, and SQLite logging."""
        norm = normalize_notification(notif)
        nid = norm["id"]
        now = datetime.now(UTC)
        ctx = trigger_context or {}

        if override_text is not None:
            plain_text, fragments = override_text, None
        else:
            plain_text, fragments = render_tokens(self._fleet.hass, norm, ctx)

        target_uids = override_targets or resolve_target_uids(self._fleet, norm["targets"])

        # Cooldown check (skip for explicit tests & scheduled reminders)
        cooldown_s = int(norm["quiet"]["cooldown_s"])
        if not is_test and not is_reminder and cooldown_s > 0:
            last = self._last_fired.get(nid)
            if last and (now - last).total_seconds() < cooldown_s:
                await self._fleet.storage.database.async_insert_delivery(
                    item_type="notification",
                    item_id=nid,
                    rendered_text=plain_text,
                    target_uids=target_uids,
                    status="suppressed",
                    reason="cooldown",
                    trigger_context=ctx,
                )
                return {"status": "suppressed", "reason": "cooldown", "text": plain_text}

        # Sleep mode check (skip for explicit test button)
        if not is_test and is_sleep_mode_active(self._fleet):
            sbeh = norm["quiet"]["sleep_behavior"]
            if sbeh == "suppress":
                await self._fleet.storage.database.async_insert_delivery(
                    item_type="notification",
                    item_id=nid,
                    rendered_text=plain_text,
                    target_uids=target_uids,
                    status="suppressed",
                    reason="sleep_mode",
                    trigger_context=ctx,
                )
                return {"status": "suppressed", "reason": "sleep_mode", "text": plain_text}
            if sbeh == "indicator_only":
                ind_id = norm["quiet"]["sleep_indicator_id"]
                ind_col = norm["quiet"]["sleep_indicator_color"]
                for uid in target_uids:
                    bridge = self._fleet.bridges.get(uid)
                    if bridge:
                        await bridge.async_publish_command(
                            f"indicators/{ind_id}",
                            {"color": ind_col, "blinkMs": 800, "fadeMs": 0},
                        )
                await self._fleet.storage.database.async_insert_delivery(
                    item_type="notification",
                    item_id=nid,
                    rendered_text=plain_text,
                    target_uids=target_uids,
                    status="suppressed",
                    reason="sleep_mode_indicator_only",
                    trigger_context=ctx,
                )
                return {
                    "status": "suppressed",
                    "reason": "sleep_mode_indicator_only",
                    "text": plain_text,
                }

        payload = self._build_ng_payload(norm, plain_text, fragments)
        sent_uids: list[str] = []
        errors: dict[str, str] = {}

        for uid in target_uids:
            bridge = self._fleet.bridges.get(uid)
            if not bridge:
                continue
            try:
                await bridge.async_publish_command("notify", payload)
                sent_uids.append(uid)
            except MqttPayloadTooLargeError as exc:
                errors[uid] = str(exc)
            except Exception as exc:  # noqa: BLE001
                errors[uid] = str(exc)

        # Optional mirror to HA mobile/Telegram notify service
        mobile_svc = norm.get("also_mobile_service")
        if mobile_svc and "." in mobile_svc:
            dom, svc = mobile_svc.split(".", 1)
            try:
                await self._fleet.hass.services.async_call(
                    dom,
                    svc,
                    {"title": norm["name"], "message": plain_text},
                    blocking=False,
                )
            except Exception as exc:  # noqa: BLE001
                _LOGGER.debug("Optional mobile notify %s failed: %s", mobile_svc, exc)

        self._last_fired[nid] = now
        if not is_test and not is_reminder and self._active_conditions.get(nid):
            self._schedule_reminders(norm, ctx)

        status = "sent" if sent_uids and not errors else ("rejected" if errors else "skipped")
        await self._fleet.storage.database.async_insert_delivery(
            item_type="notification",
            item_id=nid,
            rendered_text=plain_text,
            target_uids=sent_uids or target_uids,
            status=status,
            reason="; ".join(f"{u}: {m}" for u, m in errors.items()) if errors else None,
            trigger_context={**ctx, "test": is_test},
        )
        async_dispatcher_send(self._fleet.hass, SIGNAL_NOTIFICATIONS_UPDATED)
        return {
            "status": status,
            "sent_uids": sent_uids,
            "errors": errors,
            "text": plain_text,
            "payload": payload,
        }

    async def async_dismiss_notification(
        self,
        notif: dict[str, Any],
        *,
        target_uids: list[str] | None = None,
    ) -> list[str]:
        """Dismiss a named notification across target clocks via cmd/notify/dismiss/<slug>."""
        norm = normalize_notification(notif)
        uids = target_uids or resolve_target_uids(self._fleet, norm["targets"])
        dismissed: list[str] = []
        for uid in uids:
            bridge = self._fleet.bridges.get(uid)
            if not bridge:
                continue
            try:
                await bridge.async_publish_command(f"notify/dismiss/{norm['slug']}", "")
                dismissed.append(uid)
            except Exception as exc:  # noqa: BLE001
                _LOGGER.debug("Dismiss %s on %s failed: %s", norm["slug"], uid, exc)
        return dismissed

    async def async_save_notification(self, raw: dict[str, Any]) -> dict[str, Any]:
        norm = normalize_notification(raw)
        data = dict(self._fleet.storage.config_store.data)
        notifs = [
            normalize_notification(n) for n in data.get("notifications", []) if isinstance(n, dict)
        ]
        idx = next((i for i, n in enumerate(notifs) if n["id"] == norm["id"]), None)
        if idx is not None:
            notifs[idx] = norm
        else:
            notifs.append(norm)
        data["notifications"] = notifs
        await self._fleet.storage.config_store.async_save(data)
        await self.async_reload_listeners()
        async_dispatcher_send(self._fleet.hass, SIGNAL_NOTIFICATIONS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return norm

    async def async_delete_notification(self, notif_id: str) -> bool:
        notif = self.get_notification(notif_id)
        if not notif:
            return False
        self._cancel_timers(notif["id"])
        self._active_conditions.pop(notif["id"], None)
        data = dict(self._fleet.storage.config_store.data)
        data["notifications"] = [
            n
            for n in data.get("notifications", [])
            if isinstance(n, dict) and n.get("id") != notif["id"]
        ]
        await self._fleet.storage.config_store.async_save(data)
        await self.async_reload_listeners()
        async_dispatcher_send(self._fleet.hass, SIGNAL_NOTIFICATIONS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return True

    async def async_resend_history_item(self, record_id: int) -> dict[str, Any]:
        rec = await self._fleet.storage.database.async_get_delivery_by_id(record_id)
        if not rec:
            raise ValueError(f"History entry {record_id} not found")
        notif = self.get_notification(rec["item_id"])
        if not notif:
            raise ValueError(f"Notification {rec['item_id']} no longer exists")
        return await self.async_fire_notification(
            notif,
            override_text=rec.get("rendered_text") or notif["name"],
            override_targets=rec.get("target_uids") or None,
            is_test=True,
            trigger_context={"resent_from_id": record_id},
        )
