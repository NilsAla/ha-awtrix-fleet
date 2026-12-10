"""Discovery coordinator for AWTRIX NG clocks (Zeroconf, MQTT +/state/prefix, UDP broadcast)."""

from __future__ import annotations

from collections.abc import Callable
import contextlib
from datetime import UTC, datetime
import logging
import socket
import time
from typing import Any

from homeassistant.components import mqtt, persistent_notification
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from ..const import (
    DEFAULT_HTTP_PORT,
    DEFAULT_UDP_BROADCAST,
    DOMAIN,
    PANEL_URL_PATH,
    UDP_DISCOVERY_MAGIC,
    UDP_DISCOVERY_RECV_PORT,
    UDP_DISCOVERY_SEND_PORT,
)
from ..models import DiscoveredClock
from .http_client import AwtrixApiError, AwtrixAuthError, AwtrixHttpClient

_LOGGER = logging.getLogger(__name__)


def _udp_scan_sync(broadcast_ip: str, wait_seconds: float = 2.0) -> list[tuple[str, int, str]]:
    """Run UDP FIND_AWTRIXNG broadcast scan in an executor thread."""
    found: dict[tuple[str, int], str] = {}
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        if hasattr(socket, "SO_REUSEPORT"):
            with contextlib.suppress(OSError):
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEPORT, 1)
        sock.bind(("", UDP_DISCOVERY_RECV_PORT))
        sock.settimeout(0.25)

        targets = [broadcast_ip]
        if broadcast_ip != "255.255.255.255":
            targets.append("255.255.255.255")
        for target in targets:
            try:
                sock.sendto(UDP_DISCOVERY_MAGIC, (target, UDP_DISCOVERY_SEND_PORT))
            except OSError:
                continue

        deadline = time.monotonic() + wait_seconds
        while time.monotonic() < deadline:
            try:
                data, addr = sock.recvfrom(256)
            except TimeoutError:
                continue
            except OSError:
                break
            reply = data.decode("utf-8", errors="replace").strip()
            host_part, _, port_part = reply.partition(":")
            port = int(port_part) if port_part.isdigit() else DEFAULT_HTTP_PORT
            found[(addr[0], port)] = host_part
    except OSError as exc:
        _LOGGER.debug("UDP discovery failed: %s", exc)
    finally:
        sock.close()

    return [(ip, port, hostname) for (ip, port), hostname in found.items()]


class FleetDiscoveryManager:
    """Maintains the inbox of discovered unmanaged AWTRIX NG clocks."""

    def __init__(
        self,
        hass: HomeAssistant,
        *,
        is_managed: Callable[..., bool],
        on_inbox_changed: Callable[[], None],
    ) -> None:
        self._hass = hass
        self._is_managed = is_managed
        self._on_inbox_changed = on_inbox_changed
        self._inbox: dict[str, DiscoveredClock] = {}  # key: uid or "ip:<host>" or "prefix:<prefix>"
        self._retained_prefixes: set[str] = set()
        self._stale_managed_prefixes: set[str] = set()
        self._dismissed_keys: set[str] = set()
        self._mqtt_unsubs: list[Callable[[], None]] = []

    def _check_managed(
        self,
        uid: str | None,
        mqtt_prefix: str | None,
        host: str | None = None,
        hostname: str | None = None,
    ) -> bool:
        try:
            return bool(self._is_managed(uid, mqtt_prefix, host, hostname))
        except TypeError:
            return bool(self._is_managed(uid, mqtt_prefix))

    @property
    def inbox(self) -> list[DiscoveredClock]:
        """Return currently unmanaged discovered clocks."""
        return [
            item
            for key, item in self._inbox.items()
            if key not in self._dismissed_keys
            and not (item.mqtt_prefix and item.mqtt_prefix in self._stale_managed_prefixes)
            and not self._check_managed(item.uid, item.mqtt_prefix, item.host, item.hostname)
        ]

    @property
    def known_mqtt_prefixes(self) -> set[str]:
        return set(self._retained_prefixes)

    async def async_start(self) -> None:
        """Start passive MQTT discovery for retained +/state/prefix and +/state/device."""
        await self.async_stop()
        try:
            unsub_prefix = await mqtt.async_subscribe(
                self._hass, "+/state/prefix", self._handle_mqtt_prefix, qos=0
            )
            unsub_device = await mqtt.async_subscribe(
                self._hass, "+/state/device", self._handle_mqtt_device, qos=0
            )
            self._mqtt_unsubs.extend([unsub_prefix, unsub_device])
        except Exception as exc:  # noqa: BLE001
            _LOGGER.warning("MQTT discovery subscription failed: %s", exc)

    async def async_stop(self) -> None:
        for unsub in self._mqtt_unsubs:
            unsub()
        self._mqtt_unsubs.clear()

    def remove_from_inbox(
        self,
        uid: str | None = None,
        host: str | None = None,
        prefix: str | None = None,
        hostname: str | None = None,
    ) -> None:
        """Remove a newly onboarded clock from the inbox and dismiss its HA notification."""
        keys_to_remove = []
        norm_hn = hostname.strip().lower().removesuffix(".local") if hostname else None
        for key, item in self._inbox.items():
            item_hn = item.hostname.strip().lower().removesuffix(".local") if item.hostname else None
            if (
                (uid and item.uid == uid)
                or (host and item.host == host)
                or (prefix and item.mqtt_prefix == prefix)
                or (norm_hn and item_hn and item_hn == norm_hn)
            ):
                keys_to_remove.append(key)
        for key in keys_to_remove:
            self._inbox.pop(key, None)
            persistent_notification.async_dismiss(self._hass, f"{DOMAIN}_discovered_{key}")
        if keys_to_remove:
            self._on_inbox_changed()

    async def async_dismiss_item(
        self,
        *,
        uid: str | None = None,
        host: str | None = None,
        prefix: str | None = None,
        clear_retained_mqtt: bool = False,
    ) -> None:
        """Dismiss an inbox item and optionally clear stale retained MQTT discovery topics."""
        if prefix:
            self._stale_managed_prefixes.add(prefix)
            if clear_retained_mqtt:
                for suffix in ("state/prefix", "state/device", "availability"):
                    with contextlib.suppress(Exception):
                        await mqtt.async_publish(
                            self._hass, f"{prefix}/{suffix}", "", qos=0, retain=True
                        )
        for key in list(self._inbox.keys()):
            item = self._inbox[key]
            if (
                (uid and item.uid == uid)
                or (host and item.host == host)
                or (prefix and item.mqtt_prefix == prefix)
            ):
                self._dismissed_keys.add(key)
                self._inbox.pop(key, None)
                persistent_notification.async_dismiss(self._hass, f"{DOMAIN}_discovered_{key}")
        self._on_inbox_changed()

    @callback
    def _handle_mqtt_prefix(self, msg: Any) -> None:
        prefix = str(msg.payload).strip()
        if not prefix:
            # Retained topic cleared -> remove from inbox if present
            topic = str(getattr(msg, "topic", ""))
            old_prefix = topic[: -len("/state/prefix")] if topic.endswith("/state/prefix") else ""
            if old_prefix:
                self._retained_prefixes.discard(old_prefix)
                self.remove_from_inbox(prefix=old_prefix)
            return
        self._retained_prefixes.add(prefix)
        if prefix in self._stale_managed_prefixes or self._check_managed(None, prefix):
            return
        now = datetime.now(UTC).isoformat()
        existing = self._find_by_prefix(prefix)
        if existing:
            existing.last_seen = now
            if "mqtt" not in existing.sources:
                existing.sources.append("mqtt")
            return
        key = f"prefix:{prefix}"
        if key in self._dismissed_keys:
            return
        self._inbox[key] = DiscoveredClock(
            uid=None,
            host=None,
            mqtt_prefix=prefix,
            sources=["mqtt"],
            first_seen=now,
            last_seen=now,
        )
        self._notify_new_clock(key, self._inbox[key])
        self._on_inbox_changed()

    @callback
    def _handle_mqtt_device(self, msg: Any) -> None:
        import json

        topic: str = msg.topic
        prefix = topic[: -len("/state/device")] if topic.endswith("/state/device") else ""
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            return
        if not isinstance(data, dict):
            return
        uid = str(data.get("uid", "")).lower() or None
        ip = data.get("ipAddress")
        hostname = data.get("hostname")
        if prefix:
            self._retained_prefixes.add(prefix)
        if self._check_managed(uid, prefix, ip, hostname):
            # If an old retained prefix belongs to an already-managed clock, prune the zombie entry!
            if prefix:
                self._stale_managed_prefixes.add(prefix)
                self.remove_from_inbox(uid=uid, host=ip, prefix=prefix, hostname=hostname)
            return

        now = datetime.now(UTC).isoformat()
        # Promote prefix-only entry to UID-keyed entry
        if prefix and f"prefix:{prefix}" in self._inbox and uid:
            self._inbox.pop(f"prefix:{prefix}", None)

        key = uid or (f"ip:{ip}" if ip else f"prefix:{prefix}")
        existing = self._inbox.get(key)
        if existing:
            existing.uid = uid or existing.uid
            existing.host = ip or existing.host
            existing.hostname = data.get("hostname") or existing.hostname
            existing.mqtt_prefix = prefix or existing.mqtt_prefix
            existing.version = data.get("version") or existing.version
            existing.board_type = data.get("boardType") or existing.board_type
            existing.last_seen = now
            if "mqtt" not in existing.sources:
                existing.sources.append("mqtt")
        else:
            self._inbox[key] = DiscoveredClock(
                uid=uid,
                host=ip,
                hostname=data.get("hostname"),
                mqtt_prefix=prefix or None,
                version=data.get("version"),
                board_type=data.get("boardType"),
                sources=["mqtt"],
                first_seen=now,
                last_seen=now,
            )
            self._notify_new_clock(key, self._inbox[key])
        self._on_inbox_changed()

    def _find_by_prefix(self, prefix: str) -> DiscoveredClock | None:
        for item in self._inbox.values():
            if item.mqtt_prefix == prefix:
                return item
        return None

    async def async_register_host(
        self,
        host: str,
        port: int = DEFAULT_HTTP_PORT,
        *,
        source: str,
        hostname: str | None = None,
    ) -> DiscoveredClock | None:
        """Probe an IP via HTTP GET /api/v1/device and add to inbox if unmanaged."""
        if self._check_managed(None, None, host, hostname):
            return None

        session = async_get_clientsession(self._hass)
        client = AwtrixHttpClient(session, host, port, timeout=5.0)
        uid: str | None = None
        version: str | None = None
        board_type: str | None = None
        mqtt_prefix: str | None = None
        ha_discovery: bool | None = None
        auth_required = False

        try:
            dev = await client.get_device()
            uid = str(dev.get("uid", "")).lower() or None
            version = dev.get("version")
            board_type = dev.get("boardType")
            hostname = dev.get("hostname") or hostname
            try:
                sys_cfg = await client.get_system(include_secrets=False)
                mqtt_prefix = sys_cfg.get("mqttPrefix") or None
                ha_discovery = sys_cfg.get("haDiscovery")
            except AwtrixApiError:
                pass
        except AwtrixAuthError:
            auth_required = True
        except AwtrixApiError as exc:
            _LOGGER.debug("Discovery probe failed for %s:%s (%s)", host, port, exc)
            return None

        if self._check_managed(uid, mqtt_prefix, host, hostname):
            return None

        now = datetime.now(UTC).isoformat()
        key = uid or f"ip:{host}"
        # Merge any prefix-only or ip-only duplicate
        if uid:
            self._inbox.pop(f"ip:{host}", None)
            if mqtt_prefix:
                self._inbox.pop(f"prefix:{mqtt_prefix}", None)

        existing = self._inbox.get(key)
        is_new = existing is None
        if existing:
            existing.host = host
            existing.port = port
            existing.hostname = hostname or existing.hostname
            existing.mqtt_prefix = mqtt_prefix or existing.mqtt_prefix
            existing.version = version or existing.version
            existing.board_type = board_type or existing.board_type
            existing.auth_required = auth_required
            existing.ha_discovery = ha_discovery if ha_discovery is not None else existing.ha_discovery
            existing.last_seen = now
            if source not in existing.sources:
                existing.sources.append(source)
            item = existing
        else:
            item = DiscoveredClock(
                uid=uid,
                host=host,
                port=port,
                hostname=hostname,
                mqtt_prefix=mqtt_prefix,
                version=version,
                board_type=board_type,
                sources=[source],
                auth_required=auth_required,
                ha_discovery=ha_discovery,
                first_seen=now,
                last_seen=now,
            )
            self._inbox[key] = item

        if is_new:
            self._notify_new_clock(key, item)
        self._on_inbox_changed()
        return item

    async def async_scan_udp(
        self,
        broadcast_ip: str = DEFAULT_UDP_BROADCAST,
        wait_seconds: float = 2.0,
    ) -> list[DiscoveredClock]:
        """Perform an active UDP broadcast scan (FIND_AWTRIXNG) and probe responders."""
        raw_hosts = await self._hass.async_add_executor_job(
            _udp_scan_sync, broadcast_ip, wait_seconds
        )
        found: list[DiscoveredClock] = []
        for ip, port, hostname in raw_hosts:
            item = await self.async_register_host(ip, port, source="udp", hostname=hostname)
            if item is not None:
                found.append(item)
        return found

    def _notify_new_clock(self, key: str, item: DiscoveredClock) -> None:
        label = item.hostname or item.mqtt_prefix or item.host or key
        details = ", ".join(
            part
            for part in [
                item.board_type,
                f"NG {item.version}" if item.version else None,
                item.host,
            ]
            if part
        )
        persistent_notification.async_create(
            self._hass,
            (
                f"Neue AWTRIX-Uhr **{label}** gefunden"
                + (f" ({details})" if details else "")
                + f".\n\n[Im AWTRIX Fleet Panel einrichten](/{PANEL_URL_PATH})"
            ),
            title="Neue AWTRIX-Uhr gefunden",
            notification_id=f"{DOMAIN}_discovered_{key}",
        )
