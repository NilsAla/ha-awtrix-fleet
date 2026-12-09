"""Onboarding & Adoption Wizard for AWTRIX NG clocks with Verify and Rollback."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
import contextlib
from dataclasses import dataclass, field
import logging
import re
import secrets
from typing import Any

from homeassistant.components import mqtt
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api.http_client import AwtrixApiError, AwtrixHttpClient, build_backup_zip
from .const import AREA_ROOM_CODES, CONF_MQTT_HOST, CONF_MQTT_PASS, CONF_MQTT_PORT, CONF_MQTT_USER
from .models import ClockConfig, InventoryItem

_LOGGER = logging.getLogger(__name__)

_SLUG_RE = re.compile(r"[^a-z0-9-]+")
_VALID_PREFIX_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$|^[a-z0-9]$")


def derive_room_code(area_name: str | None, fallback: str = "clock") -> str:
    """Map a Home Assistant area name to a short 2-letter room code (WZ, KI, BU, ...)."""
    if not area_name:
        return fallback
    normalized = area_name.strip().lower()
    if normalized in AREA_ROOM_CODES:
        return AREA_ROOM_CODES[normalized]
    cleaned = re.sub(r"[^a-z0-9]+", "", normalized)
    return (cleaned[:2] or fallback).lower()


def normalize_slug(value: str) -> str:
    """Normalize a hostname / MQTT prefix to strictly [a-z0-9-]."""
    lowered = (
        value.strip()
        .lower()
        .replace("ä", "ae")
        .replace("ö", "oe")
        .replace("ü", "ue")
        .replace("ß", "ss")
        .replace("_", "-")
        .replace(" ", "-")
    )
    slug = _SLUG_RE.sub("-", lowered)
    slug = re.sub(r"-{2,}", "-", slug).strip("-")
    return slug


def suggest_clock_naming(
    *,
    area_name: str | None,
    existing_clocks: list[ClockConfig],
    known_mqtt_prefixes: set[str],
    position: str = "",
    ignore_uid: str | None = None,
) -> dict[str, Any]:
    """Suggest device name, hostname, and MQTT prefix following HA conventions + collision check."""
    room_code = derive_room_code(area_name)
    room_upper = room_code.upper()
    pos_clean = position.strip()
    pos_slug = normalize_slug(pos_clean) if pos_clean else ""

    same_room_others = [
        c
        for c in existing_clocks
        if c.room_code.lower() == room_code and c.uid != ignore_uid
    ]
    needs_position = bool(same_room_others) and not pos_slug

    if pos_slug:
        device_name = f"{room_upper} AWTRIX Ulanzi {pos_clean}"
        base_prefix = normalize_slug(f"{room_code}-awtrix-{pos_slug}")
    else:
        device_name = f"{room_upper} AWTRIX Ulanzi"
        base_prefix = normalize_slug(f"{room_code}-awtrix")

    used_prefixes = {
        c.mqtt_prefix.lower()
        for c in existing_clocks
        if c.uid != ignore_uid and c.mqtt_prefix
    } | {p.lower() for p in known_mqtt_prefixes if p}

    collision = base_prefix in used_prefixes
    return {
        "room_code": room_code,
        "device_name": device_name,
        "hostname": base_prefix,
        "mqtt_prefix": base_prefix,
        "needs_position": needs_position,
        "collision": collision,
    }


def generate_clock_credentials() -> tuple[str, str]:
    """Generate random HTTP Basic Auth credentials for a clock (never logged)."""
    user = f"awtrix_{secrets.token_hex(3)}"
    password = secrets.token_urlsafe(18)
    return user, password


@dataclass
class WizardSnapshot:
    """In-memory snapshot captured before modifying a clock, used for Rollback."""

    uid: str
    host: str
    port: int
    old_auth_enabled: bool
    old_auth_user: str
    old_auth_pass: str
    system_before: dict[str, Any]
    settings_before: dict[str, Any]
    backup_zip: bytes


@dataclass
class WizardDiff:
    """Computed diff shown to the user in step 7 (Prüfen & Anwenden)."""

    system_changes: dict[str, dict[str, Any]]  # field -> {old, new}
    system_payload: dict[str, Any]  # partial payload for PUT /api/v1/system (redacted in public view)
    migration_warnings: list[dict[str, Any]] = field(default_factory=list)
    is_adoption: bool = False

    def public_dict(self) -> dict[str, Any]:
        safe_changes: dict[str, dict[str, Any]] = {}
        for key, change in self.system_changes.items():
            if "pass" in key.lower():
                safe_changes[key] = {"old": "***" if change["old"] else "", "new": "***"}
            else:
                safe_changes[key] = change
        return {
            "is_adoption": self.is_adoption,
            "system_changes": safe_changes,
            "migration_warnings": self.migration_warnings,
        }


@dataclass
class WizardApplyResult:
    """Outcome of executing the onboarding/adoption wizard."""

    ok: bool
    clock_config: ClockConfig | None = None
    rolled_back: bool = False
    cleaned_mqtt_entities: list[str] = field(default_factory=list)
    error: str | None = None
    step: str = "done"


class OnboardingWizard:
    """Executes inspection, identification, diff planning, apply, verify, and rollback."""

    def __init__(
        self,
        hass: HomeAssistant,
        *,
        wait_for_availability: Callable[[str, float], Awaitable[bool]] | None = None,
    ) -> None:
        self._hass = hass
        self._wait_for_availability = wait_for_availability or self._default_wait_for_availability

    async def async_inspect(
        self,
        host: str,
        port: int = 80,
        *,
        auth_user: str = "",
        auth_pass: str = "",
    ) -> dict[str, Any]:
        """Step 1 (Prüfen): Read device, system (no secrets), capabilities, and settings."""
        session = async_get_clientsession(self._hass)
        client = AwtrixHttpClient(session, host, port, auth_user=auth_user, auth_pass=auth_pass)
        device = await client.get_device()
        system = await client.get_system(include_secrets=False)
        capabilities = await client.get_capabilities()
        settings = await client.get_settings()
        return {
            "uid": str(device.get("uid", "")).lower(),
            "host": host,
            "port": port,
            "device": device,
            "system": system,
            "capabilities": capabilities,
            "settings": settings,
            "is_adoption": bool(system.get("mqttEnabled") and system.get("mqttHost")),
        }

    async def async_identify(
        self,
        host: str,
        port: int = 80,
        *,
        auth_user: str = "",
        auth_pass: str = "",
        label: str = "AWTRIX FLEET",
    ) -> None:
        """Step 2 (Identifizieren): Blink indicator 1 and show text on the physical clock."""
        session = async_get_clientsession(self._hass)
        client = AwtrixHttpClient(session, host, port, auth_user=auth_user, auth_pass=auth_pass)
        await client.put_indicator(1, {"color": "#00D4FF", "blinkMs": 300})
        await client.post_notification(
            {
                "text": label,
                "textColor": "#00D4FF",
                "durationMs": 8000,
                "wakeup": True,
            }
        )

    def build_plan(
        self,
        *,
        current_system: dict[str, Any],
        hostname: str,
        mqtt_prefix: str,
        enable_auth: bool,
        auth_user: str,
        auth_pass: str,
        integration_options: dict[str, Any],
        inventory_items: list[InventoryItem],
    ) -> WizardDiff:
        """Build a minimal partial PUT /api/v1/system payload and human-readable diff."""
        norm_prefix = normalize_slug(mqtt_prefix)
        norm_host = normalize_slug(hostname)
        if not _VALID_PREFIX_RE.match(norm_prefix):
            raise ValueError(f"Ungültiges MQTT-Prefix: '{mqtt_prefix}' (erlaubt: a-z, 0-9, -)")
        if not _VALID_PREFIX_RE.match(norm_host):
            raise ValueError(f"Ungültiger Hostname: '{hostname}' (erlaubt: a-z, 0-9, -)")

        is_adoption = bool(current_system.get("mqttEnabled") and current_system.get("mqttHost"))
        payload: dict[str, Any] = {}
        changes: dict[str, dict[str, Any]] = {}

        def _set_if_changed(key: str, new_val: Any) -> None:
            old_val = current_system.get(key)
            if old_val != new_val:
                payload[key] = new_val
                changes[key] = {"old": old_val, "new": new_val}

        _set_if_changed("hostname", norm_host)
        _set_if_changed("mqttPrefix", norm_prefix)
        _set_if_changed("haDiscovery", False)

        # Broker settings: keep untouched on existing adopted clocks; populate from options on new clocks
        if not is_adoption:
            broker_host = str(integration_options.get(CONF_MQTT_HOST, "")).strip()
            broker_port = int(integration_options.get(CONF_MQTT_PORT, 1883))
            broker_user = str(integration_options.get(CONF_MQTT_USER, ""))
            broker_pass = str(integration_options.get(CONF_MQTT_PASS, ""))
            if broker_host:
                _set_if_changed("mqttEnabled", True)
                _set_if_changed("mqttHost", broker_host)
                _set_if_changed("mqttPort", broker_port)
                if broker_user:
                    _set_if_changed("mqttUser", broker_user)
                if broker_pass:
                    payload["mqttPass"] = broker_pass
                    changes["mqttPass"] = {"old": "", "new": "***"}

        if enable_auth:
            payload["authEnabled"] = True
            payload["authUser"] = auth_user
            payload["authPass"] = auth_pass
            changes["authEnabled"] = {"old": current_system.get("authEnabled", False), "new": True}
            changes["authUser"] = {"old": current_system.get("authUser", ""), "new": auth_user}
            changes["authPass"] = {"old": "", "new": "***"}

        old_prefix = str(current_system.get("mqttPrefix") or "")
        migration_warnings: list[dict[str, Any]] = []
        if old_prefix and old_prefix != norm_prefix:
            for item in inventory_items:
                if old_prefix in item.hardcoded_prefixes:
                    migration_warnings.append(
                        {
                            "entity_id": item.entity_id,
                            "name": item.name,
                            "edit_url": item.edit_url,
                            "old_prefix": old_prefix,
                            "pushed_apps": item.pushed_apps,
                        }
                    )

        return WizardDiff(
            system_changes=changes,
            system_payload=payload,
            migration_warnings=migration_warnings,
            is_adoption=is_adoption,
        )

    async def async_apply_and_verify(
        self,
        *,
        uid: str,
        host: str,
        port: int,
        room_code: str,
        position: str,
        area_id: str | None,
        device_name: str,
        hostname: str,
        mqtt_prefix: str,
        enable_auth: bool,
        integration_options: dict[str, Any],
        inventory_items: list[InventoryItem],
        current_auth_user: str = "",
        current_auth_pass: str = "",
        verify_timeout: float = 35.0,
        simulate_verify_failure: bool = False,
    ) -> WizardApplyResult:
        """Steps 7–9: Snapshot -> Apply -> Verify -> Cleanup old MQTT entities (or Rollback)."""
        session = async_get_clientsession(self._hass)
        old_client = AwtrixHttpClient(
            session,
            host,
            port,
            auth_user=current_auth_user,
            auth_pass=current_auth_pass,
        )

        # 1. Capture pre-change snapshot (in memory only, never logged)
        try:
            try:
                system_before = await old_client.get_system(include_secrets=True)
            except AwtrixApiError:
                system_before = await old_client.get_system(include_secrets=False)
            settings_before = await old_client.get_settings()
        except AwtrixApiError as exc:
            return WizardApplyResult(ok=False, step="snapshot", error=str(exc))

        snapshot = WizardSnapshot(
            uid=uid,
            host=host,
            port=port,
            old_auth_enabled=bool(system_before.get("authEnabled", False)),
            old_auth_user=current_auth_user or str(system_before.get("authUser", "")),
            old_auth_pass=current_auth_pass or str(system_before.get("authPass", "")),
            system_before=system_before,
            settings_before=settings_before,
            backup_zip=build_backup_zip(
                system_data=system_before,
                settings_data=settings_before,
            ),
        )

        new_auth_user, new_auth_pass = (
            generate_clock_credentials() if enable_auth else ("", "")
        )

        try:
            plan = self.build_plan(
                current_system=system_before,
                hostname=hostname,
                mqtt_prefix=mqtt_prefix,
                enable_auth=enable_auth,
                auth_user=new_auth_user,
                auth_pass=new_auth_pass,
                integration_options=integration_options,
                inventory_items=inventory_items,
            )
        except ValueError as exc:
            return WizardApplyResult(ok=False, step="plan", error=str(exc))

        new_client = AwtrixHttpClient(
            session,
            host,
            port,
            auth_user=new_auth_user if enable_auth else current_auth_user,
            auth_pass=new_auth_pass if enable_auth else current_auth_pass,
        )

        # 2. Apply partial PUT /api/v1/system + reboot
        # Note: AWTRIX NG enforces newly enabled auth immediately on PUT /api/v1/system,
        # so POST /api/v1/device/reboot must try new_client first, falling back to old_client.
        try:
            if plan.system_payload:
                await old_client.put_system(plan.system_payload)
                try:
                    await new_client.post_reboot()
                except AwtrixApiError:
                    await old_client.post_reboot()
        except AwtrixApiError as exc:
            rolled = await self._async_rollback(snapshot, new_auth_user, new_auth_pass)
            return WizardApplyResult(
                ok=False, step="apply", rolled_back=rolled, error=str(exc)
            )

        # 3. Verify: new credentials + availability on new prefix

        try:
            if simulate_verify_failure:
                raise AwtrixApiError("Simulated verify failure")

            online = await self._wait_for_availability(
                normalize_slug(mqtt_prefix), verify_timeout
            )
            if not online:
                raise AwtrixApiError(
                    f"Clock did not report online on '{normalize_slug(mqtt_prefix)}/availability' "
                    f"within {verify_timeout:.0f}s"
                )

            dev = await new_client.get_device()
            if str(dev.get("uid", "")).lower() != uid.lower():
                raise AwtrixApiError("Device UID mismatch during verify")
        except Exception as exc:  # noqa: BLE001
            _LOGGER.warning("Verify failed for clock %s (%s); starting rollback", uid, exc)
            rolled = await self._async_rollback(snapshot, new_auth_user, new_auth_pass)
            return WizardApplyResult(
                ok=False, step="verify", rolled_back=rolled, error=str(exc)
            )

        # 4. Cleanup leftover old MQTT Discovery entities (prevents _2 suffix on prefix sensor!)
        cleaned = self.cleanup_old_mqtt_registry_entries(uid=uid, room_code=room_code)

        # 5. Send welcome greeting on the clock (best-effort)
        with contextlib.suppress(AwtrixApiError):
            await new_client.post_notification(
                {
                    "text": f"{room_code.upper()} BEREIT",
                    "textColor": "#4CAF50",
                    "durationMs": 5000,
                    "wakeup": True,
                }
            )

        clock_config = ClockConfig(
            uid=uid.lower(),
            host=host,
            port=port,
            room_code=room_code.lower(),
            position=position.strip(),
            area_id=area_id,
            device_name=device_name,
            hostname=normalize_slug(hostname),
            mqtt_prefix=normalize_slug(mqtt_prefix),
            auth_enabled=enable_auth,
            auth_user=new_auth_user if enable_auth else "",
            auth_pass=new_auth_pass if enable_auth else "",
        )
        return WizardApplyResult(
            ok=True,
            clock_config=clock_config,
            rolled_back=False,
            cleaned_mqtt_entities=cleaned,
            step="done",
        )

    async def async_rotate_credentials(self, clock: ClockConfig) -> ClockConfig:
        """Generate new random HTTP Basic Auth credentials, apply, verify, or rollback."""
        session = async_get_clientsession(self._hass)
        old_client = AwtrixHttpClient.from_clock_config(session, clock)
        new_user, new_pass = generate_clock_credentials()

        await old_client.put_system(
            {"authEnabled": True, "authUser": new_user, "authPass": new_pass}
        )
        new_client = AwtrixHttpClient(
            session, clock.host, clock.port, auth_user=new_user, auth_pass=new_pass
        )
        try:
            await new_client.get_device()
        except AwtrixApiError:
            # Roll back credentials immediately if verification fails
            with contextlib.suppress(AwtrixApiError):
                await new_client.put_system(
                    {
                        "authEnabled": clock.auth_enabled,
                        "authUser": clock.auth_user,
                        "authPass": clock.auth_pass,
                    }
                )
            raise

        clock.auth_enabled = True
        clock.auth_user = new_user
        clock.auth_pass = new_pass
        return clock

    async def _async_rollback(
        self,
        snapshot: WizardSnapshot,
        new_auth_user: str,
        new_auth_pass: str,
    ) -> bool:
        """Restore the clock to its pre-wizard state using backup ZIP or direct PUT /api/v1/system."""
        session = async_get_clientsession(self._hass)
        clients = [
            AwtrixHttpClient(
                session,
                snapshot.host,
                snapshot.port,
                auth_user=new_auth_user,
                auth_pass=new_auth_pass,
            ),
            AwtrixHttpClient(
                session,
                snapshot.host,
                snapshot.port,
                auth_user=snapshot.old_auth_user,
                auth_pass=snapshot.old_auth_pass,
            ),
        ]

        restore_fields = {
            k: snapshot.system_before[k]
            for k in (
                "hostname",
                "mqttEnabled",
                "mqttHost",
                "mqttPort",
                "mqttUser",
                "mqttPrefix",
                "haDiscovery",
                "authEnabled",
                "authUser",
            )
            if k in snapshot.system_before
        }
        if snapshot.old_auth_pass:
            restore_fields["authPass"] = snapshot.old_auth_pass

        for client in clients:
            try:
                await client.post_restore(snapshot.backup_zip)
                await client.post_reboot()
                return True
            except AwtrixApiError:
                try:
                    await client.put_system(restore_fields)
                    await client.post_reboot()
                    return True
                except AwtrixApiError:
                    continue
        return False

    async def _default_wait_for_availability(self, prefix: str, timeout: float) -> bool:
        """Wait for '<prefix>/availability' to report 'online'."""
        ready = asyncio.Event()

        def _on_msg(msg: Any) -> None:
            if str(msg.payload).strip().lower() == "online":
                ready.set()

        unsub = await mqtt.async_subscribe(self._hass, f"{prefix}/availability", _on_msg, qos=0)
        try:
            await asyncio.wait_for(ready.wait(), timeout=timeout)
            return True
        except TimeoutError:
            return False
        finally:
            unsub()

    def cleanup_old_mqtt_registry_entries(self, *, uid: str, room_code: str) -> list[str]:
        """Remove leftover MQTT-Discovery entities for this clock before creating ours (no _2 suffix)."""
        ent_reg = er.async_get(self._hass)
        dev_reg = dr.async_get(self._hass)
        removed: list[str] = []

        uid_lower = uid.lower()
        target_prefix_sensor = f"sensor.{room_code.lower()}_awtrix_mqtt_prefix"

        # 1. Remove any entities belonging to the old MQTT device identified by ('mqtt', uid)
        if hasattr(dev_reg, "async_get_device_by_identifier"):
            mqtt_device = dev_reg.async_get_device_by_identifier(("mqtt", uid_lower))
        else:
            mqtt_device = dev_reg.async_get_device(identifiers={("mqtt", uid_lower)})
        if mqtt_device is not None:
            for entry in list(er.async_entries_for_device(ent_reg, mqtt_device.id, include_disabled_entities=True)):
                if entry.platform == "mqtt":
                    ent_reg.async_remove(entry.entity_id)
                    removed.append(entry.entity_id)

        # 2. Explicitly ensure the compatibility prefix sensor ID is free from stale MQTT entries
        stale = ent_reg.async_get(target_prefix_sensor)
        if stale is not None and stale.platform == "mqtt":
            ent_reg.async_remove(stale.entity_id)
            if stale.entity_id not in removed:
                removed.append(stale.entity_id)

        return removed
