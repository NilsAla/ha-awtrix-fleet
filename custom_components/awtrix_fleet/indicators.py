"""Managed corner indicator rules (1..3) for AWTRIX Fleet."""

from __future__ import annotations

from collections.abc import Callable
import contextlib
import logging
from typing import TYPE_CHECKING, Any
import uuid

from homeassistant.core import Event, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event

from .const import SIGNAL_FEEDS_UPDATED, SIGNAL_FLEET_UPDATED
from .targeting import resolve_target_uids

if TYPE_CHECKING:
    from .coordinator import FleetManager

_LOGGER = logging.getLogger(__name__)


def normalize_indicator(raw: dict[str, Any]) -> dict[str, Any]:
    """Normalize an indicator rule dictionary."""
    ind_id = str(raw.get("id") or f"ind_{uuid.uuid4().hex[:8]}")
    targets = raw.get("targets") if isinstance(raw.get("targets"), dict) else {}
    return {
        "id": ind_id,
        "name": str(raw.get("name") or "Indikator").strip(),
        "enabled": bool(raw.get("enabled", True)),
        "indicator_slot": max(1, min(3, int(raw.get("indicator_slot", 1)))),
        "entity_id": str(raw.get("entity_id") or "").strip(),
        "active_state": str(raw.get("active_state") or "on").strip(),
        "color": str(raw.get("color") or "#F59E0B").upper(),
        "blink_ms": max(0, min(5000, int(raw.get("blink_ms", 0)))),
        "fade_ms": max(0, min(5000, int(raw.get("fade_ms", 0)))),
        "targets": {
            "mode": str(targets.get("mode") or "all"),
            "uids": [str(u).lower() for u in targets.get("uids", [])],
            "area_ids": [str(a) for a in targets.get("area_ids", [])],
        },
    }


class IndicatorEngine:
    """Evaluates indicator rules and updates indicators 1..3 via MQTT."""

    def __init__(self, fleet: FleetManager) -> None:
        self._fleet = fleet
        self._unsubs: list[Callable[[], None]] = []

    def list_indicators(self) -> list[dict[str, Any]]:
        raw = self._fleet.storage.config_store.data.get("indicators", [])
        return [normalize_indicator(i) for i in raw if isinstance(i, dict)]

    async def async_start(self) -> None:
        await self.async_reload_listeners()

    async def async_stop(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

    async def async_reload_listeners(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

        entities = sorted(
            {
                ind["entity_id"]
                for ind in self.list_indicators()
                if ind["enabled"] and ind["entity_id"]
            }
        )
        if entities:
            self._unsubs.append(
                async_track_state_change_event(
                    self._fleet.hass, entities, self._handle_state_change
                )
            )

    @callback
    def _handle_state_change(self, event: Event) -> None:
        ent = event.data.get("entity_id")
        if not ent:
            return
        for ind in self.list_indicators():
            if ind["enabled"] and ind["entity_id"] == ent:
                self._fleet.hass.async_create_task(self.async_evaluate_indicator(ind))

    async def async_evaluate_indicator(self, ind: dict[str, Any]) -> None:
        norm = normalize_indicator(ind)
        uids = resolve_target_uids(self._fleet, norm["targets"])
        st = self._fleet.hass.states.get(norm["entity_id"]) if norm["entity_id"] else None
        is_active = (
            norm["enabled"]
            and st is not None
            and st.state.lower() == norm["active_state"].lower()
        )
        slot = norm["indicator_slot"]
        payload: dict[str, Any] | str = (
            {
                "color": norm["color"],
                "blinkMs": norm["blink_ms"],
                "fadeMs": norm["fade_ms"],
            }
            if is_active
            else ""
        )
        for uid in uids:
            bridge = self._fleet.bridges.get(uid)
            if bridge:
                try:
                    await bridge.async_publish_command(f"indicators/{slot}", payload)
                except Exception as exc:  # noqa: BLE001
                    _LOGGER.debug("Indicator %s on %s failed: %s", slot, uid, exc)

    async def async_resync_clock(self, uid: str) -> None:
        for ind in self.list_indicators():
            if not ind["enabled"]:
                continue
            if uid in resolve_target_uids(self._fleet, ind["targets"]):
                await self.async_evaluate_indicator(ind)

    async def async_save_indicator(self, raw: dict[str, Any]) -> dict[str, Any]:
        norm = normalize_indicator(raw)
        data = dict(self._fleet.storage.config_store.data)
        items = [normalize_indicator(i) for i in data.get("indicators", []) if isinstance(i, dict)]
        idx = next((i for i, it in enumerate(items) if it["id"] == norm["id"]), None)
        if idx is not None:
            items[idx] = norm
        else:
            items.append(norm)
        data["indicators"] = items
        await self._fleet.storage.config_store.async_save(data)
        await self.async_reload_listeners()
        await self.async_evaluate_indicator(norm)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FEEDS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return norm

    async def async_delete_indicator(self, ind_id: str) -> bool:
        existing = next((i for i in self.list_indicators() if i["id"] == ind_id), None)
        if not existing:
            return False
        for uid in resolve_target_uids(self._fleet, existing["targets"]):
            bridge = self._fleet.bridges.get(uid)
            if bridge:
                with contextlib.suppress(Exception):
                    await bridge.async_publish_command(f"indicators/{existing['indicator_slot']}", "")
        data = dict(self._fleet.storage.config_store.data)
        data["indicators"] = [
            i for i in data.get("indicators", []) if isinstance(i, dict) and i.get("id") != ind_id
        ]
        await self._fleet.storage.config_store.async_save(data)
        await self.async_reload_listeners()
        async_dispatcher_send(self._fleet.hass, SIGNAL_FEEDS_UPDATED)
        async_dispatcher_send(self._fleet.hass, SIGNAL_FLEET_UPDATED)
        return True
