"""Rule-based Migration Assistant built on Phase 1 Bestandsaufnahme (disable, never delete, 14d undo)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
import logging
import re
from typing import TYPE_CHECKING, Any
import uuid

from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import MIGRATION_UNDO_DAYS, SIGNAL_FLEET_UPDATED, SIGNAL_INVENTORY_UPDATED
from .feeds import sanitize_app_name

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)
_ENTITY_IN_TEMPLATE_RE = re.compile(
    r"states\(\s*['\"]([a-z0-9_]+\.[a-z0-9_]+)['\"]\s*\)|state_attr\(\s*['\"]([a-z0-9_]+\.[a-z0-9_]+)['\"]"
)
_ICON_RE = re.compile(r"['\"]?icon['\"]?\s*[:=]\s*['\"]?([A-Za-z0-9_-]{1,32})['\"]?")


def _extract_source_entities(raw_config: dict[str, Any]) -> list[str]:
    """Extract likely source data entities from triggers and action templates."""
    found: list[str] = []
    triggers = raw_config.get("triggers") or raw_config.get("trigger") or []
    if isinstance(triggers, dict):
        triggers = [triggers]
    for trig in triggers:
        if not isinstance(trig, dict):
            continue
        ent = trig.get("entity_id")
        if isinstance(ent, str) and ent not in found:
            found.append(ent)
        elif isinstance(ent, list):
            for e in ent:
                if isinstance(e, str) and e not in found:
                    found.append(e)

    text = str(raw_config)
    for match in _ENTITY_IN_TEMPLATE_RE.finditer(text):
        ent = match.group(1) or match.group(2)
        if ent and "_awtrix_" not in ent and ent not in found:
            found.append(ent)
    return found


def _has_non_awtrix_actions(raw_config: dict[str, Any]) -> bool:
    """Detect whether an automation performs side effects outside AWTRIX MQTT (e.g. lights, telegram)."""
    text = str(raw_config.get("actions") or raw_config.get("action") or "")
    for marker in ("light.turn_", "notify.", "media_player.", "switch.turn_", "tts.", "telegram"):
        if marker in text:
            return True
    return False


def _resolve_target_dict(fleet: FleetManager, target_clocks: list[str]) -> dict[str, Any]:
    if not target_clocks or "all" in target_clocks:
        return {"mode": "all", "uids": [], "area_ids": []}
    uids: list[str] = []
    wanted_rooms = {c.lower() for c in target_clocks}
    for uid, clk in fleet.clocks.items():
        if clk.room_code.lower() in wanted_rooms or clk.mqtt_prefix.lower() in wanted_rooms:
            uids.append(uid)
    if not uids or len(uids) == len(fleet.clocks):
        return {"mode": "all", "uids": [], "area_ids": []}
    return {"mode": "clocks", "uids": uids, "area_ids": []}


class MigrationAssistant:
    """Analyzes existing AWTRIX automations, proposes Fleet equivalents, and supports 14-day undo."""

    def __init__(self, fleet: FleetManager) -> None:
        self._fleet = fleet

    def list_migrations(self) -> list[dict[str, Any]]:
        raw = self._fleet.storage.config_store.data.get("migrations", [])
        return [m for m in raw if isinstance(m, dict)]

    async def async_analyze(self) -> dict[str, Any]:
        """Classify every scanned AWTRIX automation into direct / partial / manual with proposals."""
        await self._fleet.async_refresh_inventory()
        existing_migrations = {
            m.get("automation_entity_id"): m
            for m in self.list_migrations()
            if not m.get("undone")
        }
        now = datetime.now(UTC)

        candidates: list[dict[str, Any]] = []
        for item in self._fleet.inventory.items:
            if item.kind != "automation":
                continue

            raw_cfg = await self._async_get_automation_config(item.entity_id)
            source_entities = _extract_source_entities(raw_cfg) if raw_cfg else []
            has_extra_logic = _has_non_awtrix_actions(raw_cfg) if raw_cfg else False
            icon_match = _ICON_RE.search(str(raw_cfg)) if raw_cfg else None
            detected_icon = icon_match.group(1) if icon_match else ""

            classification = "manual"
            reason_de = "Steuert Uhren-Entities oder komplexe Zusatzlogik – bleibt als HA-Automation."
            reason_en = "Controls clock entities or complex logic – keep as HA automation."
            target_kind: str | None = None
            proposal: dict[str, Any] | None = None

            cmds = set(item.commands)
            targets = _resolve_target_dict(self._fleet, item.target_clocks)

            # Case 1: Blueprint instance
            if item.blueprint_path:
                classification = "direct"
                target_kind = "feed"
                reason_de = f"Bekannter Blueprint ({item.blueprint_name}) – Inputs direkt übernehmbar."
                reason_en = f"Known blueprint ({item.blueprint_name}) – inputs directly mappable."
                proposal = {
                    "name": item.name,
                    "app_name": sanitize_app_name(item.pushed_apps[0] if item.pushed_apps else item.name),
                    "entity_id": source_entities[0] if source_entities else "",
                    "icon": detected_icon,
                    "targets": targets,
                }
            # Case 2: Notification automation (e.g. Klingel, Fertig-Meldung, Tür offen)
            elif "notify" in cmds and "notify/dismiss" not in cmds:
                target_kind = "notification"
                if has_extra_logic:
                    classification = "partial"
                    reason_de = "Anzeige/Notification übernehmbar; Zusatzlogik (z. B. Licht/Telegram) bleibt in HA."
                    reason_en = "Notification part adoptable; extra HA logic (e.g. lights/notify) stays in HA."
                else:
                    classification = "direct"
                    reason_de = "Ereignis → Notification direkt als AWTRIX-Fleet-Notification übernehmbar."
                    reason_en = "Event → Notification directly adoptable as an AWTRIX Fleet notification."
                trig_ent = source_entities[0] if source_entities else ""
                proposal = {
                    "name": item.name,
                    "trigger": {
                        "type": "automation" if has_extra_logic else ("state" if trig_ent else "action_only"),
                        "entity_id": trig_ent,
                        "to_state": "on",
                        "automation_entity_id": item.entity_id if has_extra_logic else "",
                    },
                    "tokens": [
                        {"type": "text", "value": f"{item.name}: "},
                        {"type": "chip", "chip": "state", "entity_id": trig_ent}
                        if trig_ent
                        else {"type": "text", "value": "Aktiv"},
                    ],
                    "icon": detected_icon,
                    "color": "#F59E0B",
                    "wakeup": True,
                    "targets": targets,
                }
            # Case 3: Pushed App(s) (e.g. Raumklima, Drucker, Airfryer, Spotify)
            elif "apps/pushed" in cmds and item.pushed_apps:
                target_kind = "feed"
                if len(item.pushed_apps) == 1 and not has_extra_logic:
                    classification = "direct"
                    reason_de = f"Zustand → Anzeige ({item.pushed_apps[0]}) direkt als Fleet-Inhalt übernehmbar."
                    reason_en = f"State → display ({item.pushed_apps[0]}) directly adoptable as a Fleet feed."
                else:
                    classification = "partial"
                    reason_de = (
                        f"Pusht {len(item.pushed_apps)} Apps ({', '.join(item.pushed_apps)}); "
                        "Anzeige übernehmbar (bei mehreren Apps pro Sensor ein Inhalt)."
                    )
                    reason_en = (
                        f"Pushes {len(item.pushed_apps)} apps ({', '.join(item.pushed_apps)}); "
                        "display adoptable (one feed per sensor)."
                    )
                proposal = {
                    "name": item.name,
                    "app_name": sanitize_app_name(item.pushed_apps[0]),
                    "entity_id": source_entities[0] if source_entities else "",
                    "text_pattern": "{value}{unit}",
                    "decimals": 1,
                    "icon": detected_icon,
                    "duration_s": 7,
                    "disappear_mode": "unavailable",
                    "targets": targets,
                }
            # Case 4: Exclusive notify + dismiss (e.g. Küchentimer) or pure entity control
            elif "notify/dismiss" in cmds:
                classification = "manual"
                reason_de = "Komplexe Hold-/Dismiss-Steuerung (z. B. Timer) – bleibt als HA-Automation sichtbar."
                reason_en = "Complex hold/dismiss logic (e.g. timers) – stays visible as HA automation."

            mig_rec = existing_migrations.get(item.entity_id)
            can_undo = False
            if mig_rec:
                try:
                    exp = datetime.fromisoformat(str(mig_rec.get("undo_expires_at")))
                    can_undo = now < exp
                except ValueError:
                    can_undo = False

            candidates.append(
                {
                    "entity_id": item.entity_id,
                    "name": item.name,
                    "enabled": item.enabled,
                    "edit_url": item.edit_url,
                    "target_clocks": item.target_clocks,
                    "pushed_apps": item.pushed_apps,
                    "commands": item.commands,
                    "source_entities": source_entities,
                    "classification": classification,  # direct | partial | manual
                    "target_kind": target_kind,  # feed | notification | None
                    "reason_de": reason_de,
                    "reason_en": reason_en,
                    "proposal": proposal,
                    "migration": mig_rec,
                    "can_undo": can_undo,
                }
            )

        return {
            "items": candidates,
            "summary": {
                "direct": sum(1 for c in candidates if c["classification"] == "direct"),
                "partial": sum(1 for c in candidates if c["classification"] == "partial"),
                "manual": sum(1 for c in candidates if c["classification"] == "manual"),
                "migrated": sum(1 for c in candidates if c["migration"] is not None),
            },
        }

    async def _async_get_automation_config(self, entity_id: str) -> dict[str, Any] | None:
        comp = self._fleet.hass.data.get("automation")
        if comp is None:
            return None
        ent = comp.get_entity(entity_id) if hasattr(comp, "get_entity") else None
        raw = getattr(ent, "raw_config", None) if ent is not None else None
        return raw if isinstance(raw, dict) else None

    async def async_apply_migration(
        self,
        *,
        automation_entity_id: str,
        target_kind: str,
        proposal: dict[str, Any],
        disable_original: bool = True,
    ) -> dict[str, Any]:
        """Create the Fleet Feed/Notification and disable (never delete) the old automation."""
        mig_id = f"mig_{uuid.uuid4().hex[:8]}"
        now = datetime.now(UTC)
        expires = now + timedelta(days=MIGRATION_UNDO_DAYS)

        payload = {**proposal, "source_migration_id": mig_id}
        if target_kind == "notification":
            created = await self._fleet.notifications.async_save_notification(payload)
            created_id = created["id"]
        else:
            created = await self._fleet.feeds.async_save_feed(payload)
            created_id = created["id"]

        disabled_ok = False
        if disable_original and self._fleet.hass.services.has_service("automation", "turn_off"):
            try:
                await self._fleet.hass.services.async_call(
                    "automation",
                    "turn_off",
                    {"entity_id": automation_entity_id, "stop_actions": False},
                    blocking=True,
                )
                disabled_ok = True
            except Exception as exc:  # noqa: BLE001
                _LOGGER.warning("Could not disable %s during migration: %s", automation_entity_id, exc)

        record = {
            "id": mig_id,
            "automation_entity_id": automation_entity_id,
            "target_kind": target_kind,
            "created_item_id": created_id,
            "disabled_original": disabled_ok,
            "created_at": now.isoformat(),
            "undo_expires_at": expires.isoformat(),
            "undone": False,
        }
        data = dict(self._fleet.storage.config_store.data)
        migrations = [m for m in data.get("migrations", []) if isinstance(m, dict)]
        migrations.append(record)
        data["migrations"] = migrations
        await self._fleet.storage.config_store.async_save(data)
        await self._fleet.async_refresh_inventory()
        async_dispatcher_send(self._fleet.hass, SIGNAL_INVENTORY_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return {"migration": record, "created": created}

    async def async_undo_migration(self, migration_id: str) -> dict[str, Any]:
        """Undo a migration within the 14-day window: re-enable old automation & remove Fleet item."""
        data = dict(self._fleet.storage.config_store.data)
        migrations = [m for m in data.get("migrations", []) if isinstance(m, dict)]
        rec = next((m for m in migrations if m.get("id") == migration_id), None)
        if not rec:
            raise ValueError(f"Migration '{migration_id}' not found")
        if rec.get("undone"):
            raise ValueError(f"Migration '{migration_id}' already undone")

        expires = datetime.fromisoformat(str(rec["undo_expires_at"]))
        if datetime.now(UTC) > expires:
            raise ValueError("14-day undo window has expired")

        if rec["target_kind"] == "notification":
            await self._fleet.notifications.async_delete_notification(rec["created_item_id"])
        else:
            await self._fleet.feeds.async_delete_feed(rec["created_item_id"])

        re_enabled = False
        if rec.get("disabled_original") and self._fleet.hass.services.has_service("automation", "turn_on"):
            try:
                await self._fleet.hass.services.async_call(
                    "automation",
                    "turn_on",
                    {"entity_id": rec["automation_entity_id"]},
                    blocking=True,
                )
                re_enabled = True
            except Exception as exc:  # noqa: BLE001
                _LOGGER.warning("Could not re-enable %s: %s", rec["automation_entity_id"], exc)

        rec["undone"] = True
        rec["undone_at"] = datetime.now(UTC).isoformat()
        data["migrations"] = migrations
        await self._fleet.storage.config_store.async_save(data)
        await self._fleet.async_refresh_inventory()
        async_dispatcher_send(self._fleet.hass, SIGNAL_INVENTORY_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return {"ok": True, "re_enabled": re_enabled, "migration": rec}
