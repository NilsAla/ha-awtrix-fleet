"""Shared targeting, time-window, sleep-mode, and color helpers for AWTRIX Fleet."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .const import CONF_SLEEP_MODE_ENTITY, DEFAULT_SLEEP_MODE_ENTITY

if TYPE_CHECKING:
    from .coordinator import FleetManager

_PRESENCE_DEVICE_CLASSES = {"occupancy", "presence", "motion"}


def is_sleep_mode_active(fleet: FleetManager) -> bool:
    """Return True if the configured sleep-mode entity is currently 'on'."""
    entity_id = str(
        fleet.entry.options.get(CONF_SLEEP_MODE_ENTITY, DEFAULT_SLEEP_MODE_ENTITY) or ""
    ).strip()
    if not entity_id:
        return False
    st = fleet.hass.states.get(entity_id)
    return st is not None and st.state.lower() in ("on", "true", "home")


def is_within_time_window(
    time_window: dict[str, Any] | None,
    now: datetime | None = None,
) -> bool:
    """Evaluate an optional time window ({enabled, start: 'HH:MM', end: 'HH:MM', days: [0..6]})."""
    if not time_window or not time_window.get("enabled"):
        return True

    local_now = dt_util.as_local(now) if now else dt_util.now()
    days = time_window.get("days")
    if isinstance(days, list) and days and local_now.weekday() not in [int(d) for d in days]:
        return False

    start_s = str(time_window.get("start") or "00:00")
    end_s = str(time_window.get("end") or "23:59")
    try:
        sh, sm = (int(p) for p in start_s.split(":", 1))
        eh, em = (int(p) for p in end_s.split(":", 1))
    except ValueError:
        return True

    cur_m = local_now.hour * 60 + local_now.minute
    start_m = sh * 60 + sm
    end_m = eh * 60 + em
    if start_m <= end_m:
        return start_m <= cur_m <= end_m
    # Overnight window (e.g. 22:00 – 07:00)
    return cur_m >= start_m or cur_m <= end_m


def _occupied_area_ids(hass: HomeAssistant) -> set[str]:
    """Find HA areas that currently have an active occupancy/presence/motion sensor."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    occupied: set[str] = set()
    for state in hass.states.async_all("binary_sensor"):
        if state.state != "on":
            continue
        dc = str(state.attributes.get("device_class") or "").lower()
        if dc not in _PRESENCE_DEVICE_CLASSES:
            continue
        ent_entry = ent_reg.async_get(state.entity_id)
        if ent_entry is None:
            continue
        area_id = ent_entry.area_id
        if not area_id and ent_entry.device_id:
            dev = dev_reg.async_get(ent_entry.device_id)
            if dev:
                area_id = dev.area_id
        if area_id:
            occupied.add(area_id)
    return occupied


def resolve_target_uids(
    fleet: FleetManager,
    targets: dict[str, Any] | None,
) -> list[str]:
    """Resolve a target specification into concrete managed clock UIDs.

    Supported target formats:
      {"mode": "all"}
      {"mode": "clocks", "uids": [...]}
      {"mode": "areas", "area_ids": [...]}
      {"mode": "presence"}  # clocks in occupied areas, fallback to all
    """
    all_uids = sorted(fleet.clocks.keys())
    if not targets:
        return all_uids

    mode = str(targets.get("mode") or "all").lower()
    if mode == "all":
        return all_uids

    if mode == "clocks":
        wanted = {str(u).lower() for u in targets.get("uids", [])}
        return [u for u in all_uids if u in wanted]

    if mode == "areas":
        wanted_areas = {str(a) for a in targets.get("area_ids", [])}
        return [
            uid
            for uid in all_uids
            if fleet.clocks[uid].area_id and fleet.clocks[uid].area_id in wanted_areas
        ]

    if mode == "presence":
        occ = _occupied_area_ids(fleet.hass)
        matched = [
            uid
            for uid in all_uids
            if fleet.clocks[uid].area_id and fleet.clocks[uid].area_id in occ
        ]
        return matched if matched else all_uids

    return all_uids


def _hex_to_rgb(color: str) -> tuple[int, int, int]:
    s = color.strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return (255, 255, 255)
    try:
        return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))
    except ValueError:
        return (255, 255, 255)


def _rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    r, g, b = (max(0, min(255, int(round(c)))) for c in rgb)
    return f"#{r:02X}{g:02X}{b:02X}"


def resolve_dynamic_color(
    *,
    color_mode: str,
    fixed_color: str,
    color_steps: list[dict[str, Any]] | None,
    numeric_value: float | None,
) -> str:
    """Resolve text/progress color for fixed, threshold-steps, or gradient modes."""
    default_hex = fixed_color if fixed_color and fixed_color.startswith("#") else "#FFFFFF"
    if color_mode == "fixed" or numeric_value is None or not color_steps:
        return default_hex.upper()

    parsed: list[tuple[float, str]] = []
    for step in color_steps:
        try:
            val = float(step["value"])
            col = str(step.get("color") or default_hex)
            parsed.append((val, col))
        except (KeyError, TypeError, ValueError):
            continue
    if not parsed:
        return default_hex.upper()
    parsed.sort(key=lambda pair: pair[0])

    if color_mode == "thresholds":
        chosen = parsed[0][1]
        for threshold, col in parsed:
            if numeric_value >= threshold:
                chosen = col
        return chosen.upper()

    if color_mode == "gradient":
        if numeric_value <= parsed[0][0]:
            return parsed[0][1].upper()
        if numeric_value >= parsed[-1][0]:
            return parsed[-1][1].upper()
        for idx in range(len(parsed) - 1):
            v0, c0 = parsed[idx]
            v1, c1 = parsed[idx + 1]
            if v0 <= numeric_value <= v1:
                if v1 == v0:
                    return c1.upper()
                ratio = (numeric_value - v0) / (v1 - v0)
                r0, g0, b0 = _hex_to_rgb(c0)
                r1, g1, b1 = _hex_to_rgb(c1)
                return _rgb_to_hex(
                    (
                        r0 + (r1 - r0) * ratio,
                        g0 + (g1 - g0) * ratio,
                        b0 + (b1 - b0) * ratio,
                    )
                )

    return default_hex.upper()
