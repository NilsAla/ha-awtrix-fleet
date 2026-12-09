"""Read-only inventory scanner (Bestandsaufnahme) for existing AWTRIX automations & scripts."""

from __future__ import annotations

import logging
from pathlib import Path
import re
from typing import Any

from homeassistant.core import HomeAssistant
import yaml

from .const import KNOWN_BLUEPRINT_PATTERNS
from .models import InventoryItem

_LOGGER = logging.getLogger(__name__)

_CMD_TOPIC_RE = re.compile(
    r"^(?P<prefix>.+?)/cmd/(?P<cmd>apps/pushed/(?P<app>[^/\s]+)|notify/dismiss(?:/(?P<dismiss>[^/\s]+))?|notify|indicators/(?P<ind>\d+)|settings|display(?:/[^\s]+)?|apps/[^\s]+|audio/[^\s]+|device/[^\s]+)",
    re.IGNORECASE,
)
_PREFIX_SENSOR_RE = re.compile(r"sensor\.([a-z0-9_]+)_awtrix_mqtt_prefix", re.IGNORECASE)
_ALL_PREFIX_SEARCH_RE = re.compile(r"_awtrix_mqtt_prefix", re.IGNORECASE)
_AWTRIX_ENTITY_RE = re.compile(
    r"\b(?:light|sensor|binary_sensor|button|select|number|event|update|switch)\.[a-z0-9_]*awtrix[a-z0-9_]*\b",
    re.IGNORECASE,
)
_OTHER_INTEGRATION_RE = re.compile(r"^(awtrix|awtrix_ng)\.[a-z0-9_]+$", re.IGNORECASE)


def _walk_values(obj: Any) -> list[Any]:
    """Flatten nested dicts and lists for read-only inspection."""
    items: list[Any] = []
    if isinstance(obj, dict):
        items.append(obj)
        for v in obj.values():
            items.extend(_walk_values(v))
    elif isinstance(obj, list):
        for v in obj:
            items.extend(_walk_values(v))
    return items


def _walk_strings(obj: Any) -> list[str]:
    strings: list[str] = []
    if isinstance(obj, str):
        strings.append(obj)
    elif isinstance(obj, dict):
        for v in obj.values():
            strings.extend(_walk_strings(v))
    elif isinstance(obj, list):
        for v in obj:
            strings.extend(_walk_strings(v))
    return strings


def _classify_prefix(prefix_expr: str, all_strings: list[str]) -> tuple[list[str], str | None]:
    """Derive target clocks and detect whether a prefix is hardcoded (literal)."""
    expr = prefix_expr.strip()
    if "{{" not in expr and "{%" not in expr:
        # Literal hardcoded prefix (e.g. 'BU_AWTRIX', 'KI AWTRIX', 'wz-awtrix')
        room_guess = re.split(r"[\s_\-]+", expr)[0].upper() if expr else expr
        return ([room_guess or expr], expr)

    # Template expression: check explicit sensor.<room>_awtrix_mqtt_prefix
    rooms = sorted({m.group(1).upper() for m in _PREFIX_SENSOR_RE.finditer(expr)})
    if rooms:
        return (rooms, None)

    # Dynamic repeat loop over all _awtrix_mqtt_prefix sensors?
    joined = "\n".join(all_strings)
    rooms_in_doc = sorted({m.group(1).upper() for m in _PREFIX_SENSOR_RE.finditer(joined)})
    if "selectattr" in joined and _ALL_PREFIX_SEARCH_RE.search(joined):
        return (["all"], None)
    if rooms_in_doc:
        return (rooms_in_doc, None)
    return (["dynamic"], None)


def analyze_raw_config(
    *,
    entity_id: str,
    kind: str,
    name: str,
    enabled: bool,
    last_triggered: str | None,
    raw_config: dict[str, Any],
    known_clock_prefixes: set[str] | None = None,
) -> InventoryItem | None:
    """Inspect a single automation or script config dict and extract AWTRIX usage."""
    nodes = _walk_values(raw_config)
    all_strings = _walk_strings(raw_config)

    targets: set[str] = set()
    pushed_apps: set[str] = set()
    commands: set[str] = set()
    hardcoded_prefixes: set[str] = set()
    other_calls: set[str] = set()
    referenced_entities: set[str] = set()

    # 1. Blueprint detection
    blueprint_path: str | None = None
    blueprint_name: str | None = None
    use_bp = raw_config.get("use_blueprint")
    if isinstance(use_bp, dict) and isinstance(use_bp.get("path"), str):
        bp_path = use_bp["path"]
        bp_lower = bp_path.lower()
        for pattern, label in KNOWN_BLUEPRINT_PATTERNS:
            if pattern in bp_lower:
                blueprint_path = bp_path
                blueprint_name = label
                commands.add("blueprint")
                break

    # 2. Action inspection (mqtt.publish, awtrix.*, awtrix_ng.*)
    for node in nodes:
        if not isinstance(node, dict):
            continue
        action_name = node.get("action") or node.get("service")
        if isinstance(action_name, str):
            action_lower = action_name.strip().lower()
            if _OTHER_INTEGRATION_RE.match(action_lower):
                other_calls.add(action_lower)
                commands.add("other_integration")
            elif action_lower == "mqtt.publish":
                data = node.get("data") or node.get("service_data") or {}
                if isinstance(data, dict) and isinstance(data.get("topic"), str):
                    topic = data["topic"].strip()
                    m = _CMD_TOPIC_RE.match(topic)
                    if m:
                        prefix_expr = m.group("prefix")
                        cmd_full = m.group("cmd")
                        app = m.group("app")
                        t_clocks, literal = _classify_prefix(prefix_expr, all_strings)
                        targets.update(t_clocks)
                        if literal:
                            hardcoded_prefixes.add(literal)
                        if app:
                            pushed_apps.add(app)
                            commands.add("apps/pushed")
                        elif cmd_full.startswith("notify/dismiss"):
                            commands.add("notify/dismiss")
                        elif cmd_full.startswith("notify"):
                            commands.add("notify")
                        elif cmd_full.startswith("indicators/"):
                            commands.add("indicators")
                        elif cmd_full.startswith("settings"):
                            commands.add("settings")
                        elif cmd_full.startswith("display"):
                            commands.add("display")
                        else:
                            commands.add(cmd_full.split("/")[0])

    # 3. Entity references (triggers, conditions, targets, templates)
    for text in all_strings:
        for em in _AWTRIX_ENTITY_RE.finditer(text):
            eid = em.group(0).lower()
            referenced_entities.add(eid)
            # Infer room code from entity name (e.g. light.wz_awtrix_matrix -> WZ)
            rm = re.search(r"\.([a-z0-9]+)_awtrix", eid)
            if rm:
                targets.add(rm.group(1).upper())

    if known_clock_prefixes:
        for text in all_strings:
            for known in known_clock_prefixes:
                if known and f"{known}/cmd/" in text:
                    hardcoded_prefixes.add(known)

    if not (
        pushed_apps
        or commands
        or hardcoded_prefixes
        or blueprint_path
        or other_calls
        or referenced_entities
    ):
        return None

    if referenced_entities and not commands:
        commands.add("entity")

    # Build HA editor link
    config_id = raw_config.get("id")
    if kind == "automation":
        edit_id = str(config_id) if config_id else entity_id.split(".", 1)[-1]
        edit_url = f"/config/automation/edit/{edit_id}"
    else:
        edit_url = f"/config/script/edit/{entity_id.split('.', 1)[-1]}"

    return InventoryItem(
        entity_id=entity_id,
        kind=kind,
        name=name,
        enabled=enabled,
        last_triggered=last_triggered,
        edit_url=edit_url,
        target_clocks=sorted(targets),
        pushed_apps=sorted(pushed_apps),
        commands=sorted(commands),
        hardcoded_prefixes=sorted(hardcoded_prefixes),
        blueprint_path=blueprint_path,
        blueprint_name=blueprint_name,
        other_integration_calls=sorted(other_calls),
        referenced_entities=sorted(referenced_entities),
    )


class FleetInventoryScanner:
    """Scans HA automations and scripts (read-only) to map AWTRIX usage and app origins."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._items: list[InventoryItem] = []
        self._app_sources: dict[str, list[dict[str, Any]]] = {}

    @property
    def items(self) -> list[InventoryItem]:
        return list(self._items)

    def get_app_sources(self, app_name: str) -> list[dict[str, Any]]:
        """Return automation/script sources that push the given AWTRIX app name."""
        return list(self._app_sources.get(app_name, []))

    def get_hardcoded_prefix_usages(self, prefix: str | None = None) -> list[InventoryItem]:
        """Return automations/scripts that hardcode an old MQTT prefix."""
        if prefix is None:
            return [i for i in self._items if i.hardcoded_prefixes]
        return [i for i in self._items if prefix in i.hardcoded_prefixes]

    async def async_scan(self, known_clock_prefixes: set[str] | None = None) -> list[InventoryItem]:
        """Read all HA automations and scripts without modifying anything."""
        raw_automations = await self._async_collect_raw_configs("automation")
        raw_scripts = await self._async_collect_raw_configs("script")

        results: list[InventoryItem] = []
        app_sources: dict[str, list[dict[str, Any]]] = {}

        for kind, entries in (("automation", raw_automations), ("script", raw_scripts)):
            for entity_id, raw_cfg in entries:
                state_obj = self._hass.states.get(entity_id)
                name = (
                    raw_cfg.get("alias")
                    or (state_obj.name if state_obj else None)
                    or entity_id
                )
                enabled = state_obj.state != "off" if state_obj else True
                last_triggered = None
                if state_obj and state_obj.attributes.get("last_triggered"):
                    last_triggered = str(state_obj.attributes["last_triggered"])

                item = analyze_raw_config(
                    entity_id=entity_id,
                    kind=kind,
                    name=str(name),
                    enabled=enabled,
                    last_triggered=last_triggered,
                    raw_config=raw_cfg,
                    known_clock_prefixes=known_clock_prefixes,
                )
                if item is None:
                    continue
                results.append(item)
                for app in item.pushed_apps:
                    app_sources.setdefault(app, []).append(
                        {
                            "entity_id": item.entity_id,
                            "name": item.name,
                            "kind": item.kind,
                            "edit_url": item.edit_url,
                            "enabled": item.enabled,
                        }
                    )

        results.sort(key=lambda i: (i.kind, i.name.lower()))
        self._items = results
        self._app_sources = app_sources
        return results

    async def _async_collect_raw_configs(self, domain: str) -> list[tuple[str, dict[str, Any]]]:
        """Collect raw configs from HA's component entities (same source as automation/config & script/config)."""
        collected: dict[str, dict[str, Any]] = {}

        # Primary: live component entities (works for UI, YAML, packages, and blueprints)
        component = self._hass.data.get(domain)
        entities = getattr(component, "entities", None)
        if entities is not None:
            for entity in entities:
                raw_cfg = getattr(entity, "raw_config", None)
                if isinstance(raw_cfg, dict) and getattr(entity, "entity_id", None):
                    collected[entity.entity_id] = raw_cfg

        # Fallback: read automations.yaml / scripts.yaml in executor if component has no entities
        if not collected:
            yaml_path = Path(self._hass.config.path(f"{domain}s.yaml"))
            loaded = await self._hass.async_add_executor_job(self._read_yaml_file, yaml_path)
            if domain == "automation" and isinstance(loaded, list):
                for idx, entry in enumerate(loaded):
                    if not isinstance(entry, dict):
                        continue
                    alias = str(entry.get("alias") or entry.get("id") or f"automation_{idx}")
                    slug = re.sub(r"[^a-z0-9]+", "_", alias.lower()).strip("_")
                    eid = self._find_entity_id_by_alias(domain, entry.get("id"), alias) or f"automation.{slug}"
                    collected[eid] = entry
            elif domain == "script" and isinstance(loaded, dict):
                for key, entry in loaded.items():
                    if isinstance(entry, dict):
                        collected[f"script.{key}"] = entry

        return list(collected.items())

    def _find_entity_id_by_alias(
        self, domain: str, config_id: Any, alias: str
    ) -> str | None:
        for state in self._hass.states.async_all(domain):
            if config_id and str(state.attributes.get("id", "")) == str(config_id):
                return state.entity_id
            if state.attributes.get("friendly_name") == alias:
                return state.entity_id
        return None

    @staticmethod
    def _read_yaml_file(path: Path) -> Any:
        if not path.is_file():
            return None
        try:
            return yaml.safe_load(path.read_text(encoding="utf-8"))
        except Exception as exc:  # noqa: BLE001
            _LOGGER.debug("Could not parse %s: %s", path, exc)
            return None
