"""Central FleetManager coordinating clocks, MQTT/HTTP, logs, firmware, repairs, and inventory."""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
import logging
import re
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_interval

from .api.discovery import FleetDiscoveryManager
from .api.http_client import AwtrixApiError, AwtrixHttpClient
from .api.mqtt_client import ClockMqttBridge
from .const import (
    BOARD_OTA_ASSETS,
    CONF_AREA_ID,
    CONF_AUTH_ENABLED,
    CONF_AUTH_PASS,
    CONF_AUTH_USER,
    CONF_DEVICE_NAME,
    CONF_HOST,
    CONF_HOSTNAME,
    CONF_LOG_RETENTION_DAYS,
    CONF_MQTT_PREFIX,
    CONF_PORT,
    CONF_POSITION,
    CONF_ROOM_CODE,
    CONF_UID,
    DEFAULT_FIRMWARE_POLL_HOURS,
    DEFAULT_LOG_POLL_INTERVAL_S,
    DEFAULT_LOG_RETENTION_DAYS,
    DOMAIN,
    GITHUB_RELEASES_API,
    SIGNAL_CLOCK_UPDATED,
    SIGNAL_DISCOVERY_UPDATED,
    SIGNAL_FLEET_UPDATED,
    SIGNAL_INVENTORY_UPDATED,
    SIGNAL_LOGS_UPDATED,
    SUBENTRY_TYPE_CLOCK,
)
from .feeds import FeedEngine
from .icons import IconLibraryManager
from .indicators import IndicatorEngine
from .inventory import FleetInventoryScanner
from .migration import MigrationAssistant
from .models import (
    ClockConfig,
    ClockRuntimeState,
    FirmwareRelease,
    LogEntry,
    parse_semver,
)
from .notifications import NotificationEngine
from .repairs import async_clear_clock_repairs, async_update_clock_repairs
from .storage import FleetStorage
from .targeting import resolve_target_uids
from .wizard import OnboardingWizard, WizardApplyResult

_LOGGER = logging.getLogger(__name__)

_LOG_ERROR_RE = re.compile(r"\b(err|error|fail|failed|fatal|panic|crash|rejected)\b", re.IGNORECASE)
_LOG_WARN_RE = re.compile(r"\b(warn|warning|retry|timeout|disconnect)\b", re.IGNORECASE)
_BREAKING_RE = re.compile(r"(breaking\s+change|before\s+you\s+update|!!!\s*warning)", re.IGNORECASE)


def classify_log_level(line: str) -> str:
    """Classify a raw AWTRIX NG log line into error/warning/info."""
    if _LOG_ERROR_RE.search(line):
        return "error"
    if _LOG_WARN_RE.search(line):
        return "warning"
    return "info"


def clock_config_from_subentry(subentry: ConfigSubentry) -> ClockConfig:
    """Construct a ClockConfig from a HA ConfigSubentry."""
    data = subentry.data
    return ClockConfig(
        uid=str(data[CONF_UID]).lower(),
        host=str(data[CONF_HOST]),
        port=int(data.get(CONF_PORT, 80)),
        room_code=str(data.get(CONF_ROOM_CODE, "")).lower(),
        position=str(data.get(CONF_POSITION, "")),
        area_id=data.get(CONF_AREA_ID),
        device_name=str(data.get(CONF_DEVICE_NAME, subentry.title)),
        hostname=str(data.get(CONF_HOSTNAME, "")),
        mqtt_prefix=str(data.get(CONF_MQTT_PREFIX, "")),
        auth_enabled=bool(data.get(CONF_AUTH_ENABLED, False)),
        auth_user=str(data.get(CONF_AUTH_USER, "")),
        auth_pass=str(data.get(CONF_AUTH_PASS, "")),
        subentry_id=subentry.subentry_id,
    )


def subentry_data_from_clock(clock: ClockConfig) -> dict[str, Any]:
    """Serialize ClockConfig into HA ConfigSubentry data."""
    return {
        CONF_UID: clock.uid.lower(),
        CONF_HOST: clock.host,
        CONF_PORT: clock.port,
        CONF_ROOM_CODE: clock.room_code.lower(),
        CONF_POSITION: clock.position,
        CONF_AREA_ID: clock.area_id,
        CONF_DEVICE_NAME: clock.device_name,
        CONF_HOSTNAME: clock.hostname,
        CONF_MQTT_PREFIX: clock.mqtt_prefix,
        CONF_AUTH_ENABLED: clock.auth_enabled,
        CONF_AUTH_USER: clock.auth_user,
        CONF_AUTH_PASS: clock.auth_pass,
    }


def resolve_ota_asset_name(state: ClockRuntimeState) -> str | None:
    """Determine the matching GitHub release OTA filename for a clock."""
    explicit = state.device.get("updateImage")
    if isinstance(explicit, str) and explicit.strip():
        return explicit.strip()
    board = str(state.device.get("boardType", "")).lower()
    soc = str(state.device.get("soc", "")).lower()
    if board == "tc002" or soc == "armv7l":
        return BOARD_OTA_ASSETS["tc002"]
    if soc == "esp32s3":
        # Without explicit updateImage we cannot safely guess quad vs octal PSRAM
        return None
    if board in ("awtrixng", "tc001", "") or soc == "esp32":
        return BOARD_OTA_ASSETS["esp32"]
    return None


class FleetManager:
    """Manages the entire AWTRIX NG fleet for a single Home Assistant ConfigEntry."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.storage = FleetStorage(hass)
        self.inventory = FleetInventoryScanner(hass)
        self.wizard = OnboardingWizard(hass)
        self.feeds = FeedEngine(self)
        self.notifications = NotificationEngine(self)
        self.indicators = IndicatorEngine(self)
        self.icons = IconLibraryManager(self)
        self.migration = MigrationAssistant(self)

        self.clocks: dict[str, ClockConfig] = {}
        self.states: dict[str, ClockRuntimeState] = {}
        self.bridges: dict[str, ClockMqttBridge] = {}
        self.latest_release: FirmwareRelease | None = None

        self.discovery = FleetDiscoveryManager(
            hass,
            is_managed=self.is_clock_managed,
            on_inbox_changed=self._notify_discovery_updated,
        )

        self._button_listeners: dict[tuple[str, str], list[Callable[[str], None]]] = {}
        self._unsubs: list[Callable[[], None]] = []
        self._last_prune: datetime | None = None

    def is_clock_managed(
        self,
        uid: str | None,
        mqtt_prefix: str | None,
        host: str | None = None,
        hostname: str | None = None,
    ) -> bool:
        """Check if a clock UID, MQTT prefix, IP host, or hostname is already managed."""
        if uid and uid.lower() in self.clocks:
            return True
        norm_prefix = mqtt_prefix.strip().lower() if mqtt_prefix else None
        norm_host = host.strip().lower() if host else None
        norm_hostname = (
            hostname.strip().lower().removesuffix(".local").rstrip(".") if hostname else None
        )
        for clk in self.clocks.values():
            if norm_prefix and clk.mqtt_prefix and clk.mqtt_prefix.lower() == norm_prefix:
                return True
            if norm_host and clk.host and clk.host.strip().lower() == norm_host:
                return True
            if norm_hostname:
                clk_hn = clk.hostname.strip().lower().removesuffix(".local").rstrip(".")
                clk_px = clk.mqtt_prefix.strip().lower()
                if norm_hostname in (clk_hn, clk_px):
                    return True
        return False

    def get_http_client(self, uid: str, timeout: float = 10.0) -> AwtrixHttpClient:
        """Return an aiohttp HTTP client configured for the given clock."""
        clock = self.clocks[uid]
        session = async_get_clientsession(self.hass)
        return AwtrixHttpClient.from_clock_config(session, clock, timeout=timeout)

    def register_button_listener(
        self, uid: str, button: str, callback_fn: Callable[[str], None]
    ) -> Callable[[], None]:
        """Subscribe an HA event entity to MQTT button events."""
        key = (uid, button)
        self._button_listeners.setdefault(key, []).append(callback_fn)

        def _unsub() -> None:
            lst = self._button_listeners.get(key)
            if lst and callback_fn in lst:
                lst.remove(callback_fn)

        return _unsub

    async def async_start(self) -> None:
        """Initialize storage, clocks, discovery, timers, inventory, and Phase 2 engines."""
        await self.storage.async_initialize()

        # Load clocks from config subentries
        for subentry in self.entry.subentries.values():
            if subentry.subentry_type == SUBENTRY_TYPE_CLOCK:
                clock = clock_config_from_subentry(subentry)
                await self._async_attach_clock(clock)

        await self.async_sync_config_mirror()
        await self.discovery.async_start()

        # Start Phase 2 runtime engines
        await self.feeds.async_start()
        await self.notifications.async_start()
        await self.indicators.async_start()

        # Initial read-only Bestandsaufnahme + event listeners for reloads
        await self.async_refresh_inventory()
        self._unsubs.append(
            self.hass.bus.async_listen("automation_reloaded", self._handle_config_reloaded)
        )
        self._unsubs.append(
            self.hass.bus.async_listen("script_reloaded", self._handle_config_reloaded)
        )

        # Periodic log collector & repairs check (10s)
        self._unsubs.append(
            async_track_time_interval(
                self.hass,
                self._async_poll_logs_and_health,
                timedelta(seconds=DEFAULT_LOG_POLL_INTERVAL_S),
            )
        )

        # Periodic GitHub release check (6h) + initial background fetch
        self._unsubs.append(
            async_track_time_interval(
                self.hass,
                self._async_scheduled_release_check,
                timedelta(hours=DEFAULT_FIRMWARE_POLL_HOURS),
            )
        )
        self.hass.async_create_task(self.async_refresh_firmware_releases())

    async def async_stop(self) -> None:
        """Stop all subscriptions, timers, Phase 2 engines, and close storage cleanly."""
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

        await self.feeds.async_stop()
        await self.notifications.async_stop()
        await self.indicators.async_stop()
        await self.discovery.async_stop()
        for bridge in list(self.bridges.values()):
            await bridge.async_stop()
        self.bridges.clear()
        await self.storage.async_close()

    async def _async_attach_clock(self, clock: ClockConfig) -> None:
        uid = clock.uid.lower()
        self.clocks[uid] = clock
        state = self.states.setdefault(uid, ClockRuntimeState(uid=uid))

        bridge = ClockMqttBridge(
            self.hass,
            clock,
            state,
            on_state_changed=self._handle_clock_state_changed,
            on_button_event=self._handle_button_event,
            on_error_event=self._handle_clock_error_event,
            on_reboot_detected=self._handle_clock_reboot,
        )
        self.bridges[uid] = bridge
        await bridge.async_start()

    async def async_add_clock(self, clock: ClockConfig) -> ConfigSubentry:
        """Persist a newly onboarded clock as a ConfigSubentry and start managing it."""
        uid = clock.uid.lower()
        subentry = ConfigSubentry(
            data=subentry_data_from_clock(clock),
            subentry_type=SUBENTRY_TYPE_CLOCK,
            title=clock.device_name or clock.hostname or uid,
            unique_id=uid,
        )
        clock.subentry_id = subentry.subentry_id
        self.clocks[uid] = clock
        self.states.setdefault(uid, ClockRuntimeState(uid=uid))
        self.hass.config_entries.async_add_subentry(self.entry, subentry)
        self.discovery.remove_from_inbox(uid=uid, host=clock.host, prefix=clock.mqtt_prefix)
        await self._async_attach_clock(clock)
        await self.async_sync_config_mirror()

        # Assign HA Device Area if configured
        if clock.area_id:
            dev_reg = dr.async_get(self.hass)
            if hasattr(dev_reg, "async_get_device_by_identifier"):
                device = dev_reg.async_get_device_by_identifier((DOMAIN, uid))
            else:
                device = dev_reg.async_get_device(identifiers={(DOMAIN, uid)})
            if device is not None and device.area_id != clock.area_id:
                dev_reg.async_update_device(device.id, area_id=clock.area_id)

        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)
        return subentry

    async def async_update_clock(self, clock: ClockConfig) -> None:
        """Update an existing clock's ConfigSubentry and restart its MQTT bridge if needed."""
        uid = clock.uid.lower()
        if clock.subentry_id and clock.subentry_id in self.entry.subentries:
            sub = self.entry.subentries[clock.subentry_id]
            self.hass.config_entries.async_update_subentry(
                self.entry,
                sub,
                data=subentry_data_from_clock(clock),
                title=clock.device_name or clock.hostname or uid,
            )
        old_bridge = self.bridges.get(uid)
        if old_bridge:
            await old_bridge.async_stop()
        await self._async_attach_clock(clock)
        await self.async_sync_config_mirror()
        async_dispatcher_send(self.hass, SIGNAL_CLOCK_UPDATED.format(uid=uid))
        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)

    async def async_remove_clock(self, uid: str) -> None:
        """Remove a clock from the fleet."""
        uid = uid.lower()
        clock = self.clocks.pop(uid, None)
        bridge = self.bridges.pop(uid, None)
        if bridge:
            await bridge.async_stop()
        self.states.pop(uid, None)
        async_clear_clock_repairs(self.hass, uid)
        if clock and clock.subentry_id and clock.subentry_id in self.entry.subentries:
            self.hass.config_entries.async_remove_subentry(self.entry, clock.subentry_id)
        await self.async_sync_config_mirror()
        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)

    async def async_sync_config_mirror(self) -> None:
        """Persist secret-free fleet config snapshot to HA Store & read-only YAML mirror."""
        data = dict(self.storage.config_store.data)
        data["clocks"] = {uid: clk.public_dict() for uid, clk in sorted(self.clocks.items())}
        data["settings"] = {
            k: v
            for k, v in self.entry.options.items()
            if "pass" not in k.lower() and "secret" not in k.lower()
        }
        await self.storage.config_store.async_save(data)

    async def async_refresh_inventory(self) -> None:
        """Run read-only Bestandsaufnahme scan."""
        prefixes = {c.mqtt_prefix for c in self.clocks.values() if c.mqtt_prefix}
        prefixes |= self.discovery.known_mqtt_prefixes
        await self.inventory.async_scan(known_clock_prefixes=prefixes)
        async_dispatcher_send(self.hass, SIGNAL_INVENTORY_UPDATED)
        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)

    async def _handle_config_reloaded(self, _event: Event) -> None:
        await self.async_refresh_inventory()

    @callback
    def _notify_discovery_updated(self) -> None:
        async_dispatcher_send(self.hass, SIGNAL_DISCOVERY_UPDATED)
        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)

    @callback
    def _handle_clock_state_changed(self, uid: str) -> None:
        async_dispatcher_send(self.hass, SIGNAL_CLOCK_UPDATED.format(uid=uid))

    @callback
    def _handle_button_event(self, uid: str, button: str, event_type: str) -> None:
        for cb in list(self._button_listeners.get((uid, button), [])):
            cb(event_type)

    async def _handle_clock_error_event(
        self,
        uid: str,
        source: str,
        message: str,
        details: dict[str, Any],
    ) -> None:
        clock = self.clocks.get(uid)
        room = clock.room_code if clock and clock.room_code else uid
        clock_logger = logging.getLogger(f"custom_components.{DOMAIN}.{room}")
        clock_logger.error("[%s] %s", source, message)

        entry = LogEntry(
            uid=uid,
            timestamp=datetime.now(UTC).isoformat(),
            source=source,
            level="error",
            message=message,
            details=details,
        )
        await self.storage.database.async_insert_logs([entry])
        async_dispatcher_send(self.hass, SIGNAL_LOGS_UPDATED)

    async def _handle_clock_reboot(self, uid: str) -> None:
        """Called after a short delay when a clock reboots (availability/uptime jump)."""
        _LOGGER.info("Detected reboot on AWTRIX clock %s; refreshing state & cursor", uid)
        # Reset log cursor so new post-boot log lines starting at 1 are collected
        await self.storage.database.async_set_cursor(
            uid, 0, self.states[uid].last_uptime if uid in self.states else None
        )
        await self.async_refresh_clock_http(uid)
        await self.feeds.async_resync_clock(uid)
        await self.indicators.async_resync_clock(uid)

    async def async_refresh_clock_http(self, uid: str) -> dict[str, Any] | None:
        """Fetch live device, capabilities, settings, and apps via HTTP for a clock."""
        if uid not in self.clocks:
            return None
        state = self.states[uid]
        client = self.get_http_client(uid, timeout=8.0)
        try:
            dev, caps, settings, apps = await asyncio.gather(
                client.get_device(),
                client.get_capabilities(),
                client.get_settings(),
                client.get_apps(),
            )
            state.device = dev
            state.capabilities = caps
            state.settings = settings
            state.apps = apps
            state.online = True
            state.last_seen = datetime.now(UTC)
            state.offline_since = None
            if dev.get("currentApp"):
                state.active_app = str(dev["currentApp"])
            async_dispatcher_send(self.hass, SIGNAL_CLOCK_UPDATED.format(uid=uid))
            return dev
        except AwtrixApiError as exc:
            _LOGGER.debug("HTTP refresh failed for %s: %s", uid, exc)
            return None

    async def async_poll_clock_logs(self, uid: str) -> int:
        """Poll GET /api/v1/logs?after=<cursor> for one clock with reboot cursor recovery."""
        if uid not in self.clocks:
            return 0
        clock = self.clocks[uid]
        state = self.states[uid]
        cursor, saved_uptime = await self.storage.database.async_get_cursor(uid)

        # Reboot detected via uptime jump? Reset cursor to 0 before polling!
        if (
            state.last_uptime is not None
            and saved_uptime is not None
            and state.last_uptime < saved_uptime
        ):
            cursor = 0

        client = self.get_http_client(uid, timeout=5.0)
        try:
            resp = await client.get_logs(after=cursor)
        except AwtrixApiError:
            return 0

        next_cursor = int(resp.get("next", cursor))
        lines = resp.get("lines", [])

        # Clock rebooted without MQTT uptime drop yet: next_cursor jumped backwards
        if next_cursor < cursor:
            cursor = 0
            try:
                resp = await client.get_logs(after=0)
                next_cursor = int(resp.get("next", 0))
                lines = resp.get("lines", [])
            except AwtrixApiError:
                return 0

        now_iso = datetime.now(UTC).isoformat()
        entries: list[LogEntry] = []
        room = clock.room_code or uid
        clock_logger = logging.getLogger(f"custom_components.{DOMAIN}.{room}")

        if isinstance(lines, list):
            for idx, raw_line in enumerate(lines):
                line = str(raw_line).strip()
                if not line:
                    continue
                level = classify_log_level(line)
                if level == "error":
                    clock_logger.error("%s", line)
                entries.append(
                    LogEntry(
                        uid=uid,
                        timestamp=now_iso,
                        source="http_log",
                        level=level,
                        message=line,
                        cursor=cursor + idx + 1,
                    )
                )

        inserted = await self.storage.database.async_insert_logs(entries)
        await self.storage.database.async_set_cursor(uid, next_cursor, state.last_uptime)
        if inserted:
            async_dispatcher_send(self.hass, SIGNAL_LOGS_UPDATED)
        return inserted

    async def _async_poll_logs_and_health(self, _now: datetime) -> None:
        """Periodic 10s log collection, Repairs evaluation, and daily retention pruning."""
        for uid, clock in list(self.clocks.items()):
            state = self.states[uid]
            await self.async_poll_clock_logs(uid)
            recent_errors = await self.storage.database.async_count_recent_errors(uid, 900)
            async_update_clock_repairs(
                self.hass,
                clock,
                state,
                self.latest_release,
                recent_errors,
            )

        now = datetime.now(UTC)
        if self._last_prune is None or (now - self._last_prune) >= timedelta(hours=6):
            retention = int(
                self.entry.options.get(CONF_LOG_RETENTION_DAYS, DEFAULT_LOG_RETENTION_DAYS)
            )
            await self.storage.database.async_prune_logs(retention)
            self._last_prune = now

    async def _async_scheduled_release_check(self, _now: datetime) -> None:
        await self.async_refresh_firmware_releases()

    async def async_refresh_firmware_releases(self) -> FirmwareRelease | None:
        """Fetch latest Blueforcer/awtrix-ng releases from GitHub."""
        session = async_get_clientsession(self.hass)
        try:
            async with session.get(
                GITHUB_RELEASES_API,
                headers={"Accept": "application/vnd.github+json", "User-Agent": "ha-awtrix-fleet"},
                timeout=15,
            ) as resp:
                if resp.status != 200:
                    return self.latest_release
                releases = await resp.json()
        except Exception as exc:  # noqa: BLE001
            _LOGGER.debug("GitHub release check failed: %s", exc)
            return self.latest_release

        if not isinstance(releases, list) or not releases:
            return self.latest_release

        # Pick first non-prerelease release
        chosen = next((r for r in releases if not r.get("prerelease") and not r.get("draft")), releases[0])
        tag = str(chosen.get("tag_name", ""))
        version = tag.lstrip("vV")
        body = str(chosen.get("body") or "")
        assets: dict[str, dict[str, Any]] = {}
        for asset in chosen.get("assets", []):
            if isinstance(asset, dict) and asset.get("name"):
                assets[str(asset["name"])] = {
                    "url": asset.get("browser_download_url", ""),
                    "size": asset.get("size", 0),
                }

        # Aggregate breaking-change warnings across recent releases (crucial for 1.1.2 -> 1.3.0!)
        breaking_notes: list[str] = []
        for rel in releases[:5]:
            rel_body = str(rel.get("body") or "")
            if _BREAKING_RE.search(rel_body):
                rel_tag = str(rel.get("tag_name", ""))
                breaking_notes.append(f"{rel_tag}: Breaking Changes in Release Notes prüfen")

        self.latest_release = FirmwareRelease(
            tag=tag,
            version=version,
            published_at=str(chosen.get("published_at", "")),
            html_url=str(chosen.get("html_url", "")),
            release_notes=body,
            assets=assets,
            has_breaking_changes=bool(breaking_notes),
            breaking_summary="; ".join(breaking_notes),
        )
        for uid in self.clocks:
            async_dispatcher_send(self.hass, SIGNAL_CLOCK_UPDATED.format(uid=uid))
        async_dispatcher_send(self.hass, SIGNAL_FLEET_UPDATED)
        return self.latest_release

    async def async_install_firmware(self, uid: str, target_version: str | None = None) -> dict[str, Any]:
        """Download matching firmware asset from GitHub and upload via POST /update, then verify."""
        if uid not in self.clocks:
            raise ValueError(f"Unknown clock {uid}")
        if self.latest_release is None:
            await self.async_refresh_firmware_releases()
        release = self.latest_release
        if release is None:
            raise AwtrixApiError("Keine Release-Daten von GitHub verfügbar")

        state = self.states[uid]
        asset_name = resolve_ota_asset_name(state)
        if not asset_name or asset_name not in release.assets:
            raise AwtrixApiError(
                f"Kein passendes OTA-Image ({asset_name or 'unbekanntes Board'}) "
                f"in Release {release.tag}. Bitte über das Web-UI der Uhr aktualisieren."
            )

        download_url = release.assets[asset_name]["url"]
        session = async_get_clientsession(self.hass)
        async with session.get(download_url, timeout=120) as resp:
            if resp.status != 200:
                raise AwtrixApiError(f"Firmware-Download fehlgeschlagen (HTTP {resp.status})")
            fw_bytes = await resp.read()

        client = self.get_http_client(uid, timeout=180.0)
        upload_result = await client.upload_firmware(fw_bytes, asset_name)

        # Post-update verify: poll /api/v1/device until clock comes back with expected version
        expected = parse_semver(target_version or release.version)
        verified_version: str | None = None
        for _ in range(20):
            await asyncio.sleep(3)
            try:
                dev = await client.get_device()
                verified_version = str(dev.get("version", ""))
                state.device = dev
                state.online = True
                if parse_semver(verified_version) >= expected:
                    break
            except AwtrixApiError:
                continue

        async_dispatcher_send(self.hass, SIGNAL_CLOCK_UPDATED.format(uid=uid))
        return {
            "ok": True,
            "asset": asset_name,
            "upload_result": upload_result,
            "verified_version": verified_version,
            "expected_version": target_version or release.version,
        }

    async def async_apply_wizard(self, params: dict[str, Any]) -> WizardApplyResult:
        """Run the onboarding/adoption wizard and register the clock subentry on success."""
        result = await self.wizard.async_apply_and_verify(
            uid=str(params["uid"]),
            host=str(params["host"]),
            port=int(params.get("port", 80)),
            room_code=str(params["room_code"]),
            position=str(params.get("position", "")),
            area_id=params.get("area_id"),
            device_name=str(params["device_name"]),
            hostname=str(params["hostname"]),
            mqtt_prefix=str(params["mqtt_prefix"]),
            enable_auth=bool(params.get("enable_auth", True)),
            integration_options=dict(self.entry.options),
            inventory_items=self.inventory.items,
            current_auth_user=str(params.get("current_auth_user", "")),
            current_auth_pass=str(params.get("current_auth_pass", "")),
            verify_timeout=float(params.get("verify_timeout", 35.0)),
            simulate_verify_failure=bool(params.get("simulate_verify_failure", False)),
        )
        if result.ok and result.clock_config is not None:
            if result.clock_config.uid in self.clocks:
                existing = self.clocks[result.clock_config.uid]
                result.clock_config.subentry_id = existing.subentry_id
                await self.async_update_clock(result.clock_config)
            else:
                await self.async_add_clock(result.clock_config)
        return result

    async def async_rotate_clock_auth(self, uid: str) -> ClockConfig:
        """Rotate HTTP Basic Auth credentials on a clock and persist to its ConfigSubentry."""
        clock = self.clocks[uid]
        updated = await self.wizard.async_rotate_credentials(clock)
        await self.async_update_clock(updated)
        return updated

    def build_clock_snapshot(self, uid: str) -> dict[str, Any]:
        """Serialize a clock's public config + live state + pushed-app sources for the panel."""
        clock = self.clocks[uid]
        state = self.states[uid]
        fleet_feeds_by_app = {f["app_name"].lower(): f for f in self.feeds.list_feeds()}

        def _sources_for_app(app_name: str | None) -> list[dict[str, Any]]:
            if not app_name:
                return []
            sources = list(self.inventory.get_app_sources(app_name))
            mf = fleet_feeds_by_app.get(app_name.lower())
            if mf:
                sources.insert(
                    0,
                    {
                        "entity_id": mf["entity_id"],
                        "name": mf["name"],
                        "kind": "fleet_feed",
                        "feed_id": mf["id"],
                        "edit_url": None,
                        "enabled": mf["enabled"],
                    },
                )
            return sources

        active_sources = _sources_for_app(state.active_app)
        enriched_apps: list[dict[str, Any]] = []
        for app in state.apps:
            if not isinstance(app, dict):
                continue
            name = str(app.get("name", ""))
            enriched_apps.append({**app, "sources": _sources_for_app(name)})
        ota_asset = resolve_ota_asset_name(state)
        update_available = bool(
            self.latest_release
            and state.version
            and parse_semver(self.latest_release.version) > parse_semver(state.version)
        )
        return {
            **clock.public_dict(),
            "slug": clock.slug,
            "online": state.online,
            "last_seen": state.last_seen.isoformat() if state.last_seen else None,
            "version": state.version,
            "latest_version": self.latest_release.version if self.latest_release else None,
            "update_available": update_available,
            "ota_asset": ota_asset,
            "ota_supported": bool(
                ota_asset and self.latest_release and ota_asset in self.latest_release.assets
            ),
            "breaking_warning": (
                "Update von <1.2.2 auf >=1.2.2 setzt Lautstärken auf 60 zurück (vorher stummgeschaltete Uhren machen wieder Ton)."
                if state.version and parse_semver(state.version) < (1, 2, 2) and update_available
                else (self.latest_release.breaking_summary if self.latest_release and update_available else "")
            ),
            "display_size": list(state.display_size) if state.display_size else None,
            "active_app": state.active_app,
            "active_app_sources": active_sources,
            "apps": enriched_apps,
            "device": state.device,
            "settings": state.settings,
            "capabilities": state.capabilities,
            "last_error": state.last_error,
            "command_errors": state.command_errors,
            "reboot_count": state.reboot_count,
            "web_ui_url": f"http://{clock.host}" if clock.port == 80 else f"http://{clock.host}:{clock.port}",
        }

    async def async_build_timeline(self) -> dict[str, Any]:
        """Build 24h Zeitplan view combining SQLite deliveries, feed schedules, and HA Bestandsaufnahme."""
        from homeassistant.util import dt as dt_util

        local_now = dt_util.now()
        day_start = local_now.replace(hour=0, minute=0, second=0, microsecond=0)
        since_iso = day_start.astimezone(UTC).isoformat()
        deliveries, _ = await self.storage.database.async_query_deliveries(
            since=since_iso, limit=400
        )

        feeds = self.feeds.list_feeds()
        notifs = {n["id"]: n for n in self.notifications.list_notifications()}
        now_minute = local_now.hour * 60 + local_now.minute

        def _hhmm_to_min(s: str, default_m: int) -> int:
            try:
                h, m = s.split(":", 1)
                return max(0, min(1440, int(h) * 60 + int(m)))
            except (ValueError, AttributeError):
                return default_m

        lanes: list[dict[str, Any]] = []
        for uid in sorted(self.clocks.keys()):
            clk = self.clocks[uid]
            st = self.states[uid]
            blocks: list[dict[str, Any]] = []
            events: list[dict[str, Any]] = []

            # 1. Managed Fleet Feeds (continuous or conditional bars)
            for feed in feeds:
                if not feed["enabled"]:
                    continue
                if uid not in resolve_target_uids(self, feed["targets"]):
                    continue
                tw = feed["time_window"]
                start_m = _hhmm_to_min(tw["start"], 0) if tw.get("enabled") else 0
                end_m = _hhmm_to_min(tw["end"], 1440) if tw.get("enabled") else 1440
                if end_m <= start_m:
                    end_m = 1440
                conditional = bool(
                    feed.get("visibility_state")
                    or feed.get("disappear_mode") in ("zero", "stale")
                )
                blocks.append(
                    {
                        "id": f"feed:{feed['id']}",
                        "source_kind": "fleet_feed",
                        "feed_id": feed["id"],
                        "name": feed["name"],
                        "app_name": feed["app_name"],
                        "entity_id": feed["entity_id"],
                        "start_min": start_m,
                        "end_min": end_m,
                        "conditional": conditional,
                        "duration_s": feed["duration_s"],
                        "paused_until": feed.get("paused_until"),
                        "icon": feed.get("icon"),
                        "targets": feed["targets"],
                    }
                )

            # 2. Existing HA automations from Bestandsaufnahme targeting this clock
            room_upper = clk.room_code.upper()
            for inv in self.inventory.items:
                if not inv.enabled:
                    continue
                if "all" not in inv.target_clocks and room_upper not in [
                    c.upper() for c in inv.target_clocks
                ]:
                    continue
                if "apps/pushed" in inv.commands:
                    conditional = any(
                        k in inv.name.lower()
                        for k in ("drucker", "airfryer", "spotify", "tür", "tuer", "timer")
                    )
                    blocks.append(
                        {
                            "id": f"ha:{inv.entity_id}",
                            "source_kind": "ha_automation",
                            "entity_id": inv.entity_id,
                            "edit_url": inv.edit_url,
                            "name": inv.name,
                            "app_name": ", ".join(inv.pushed_apps),
                            "start_min": 0,
                            "end_min": 1440,
                            "conditional": conditional,
                            "duration_s": None,
                            "last_triggered": inv.last_triggered,
                        }
                    )

            # 3. Actual notification events from SQLite delivery_history today
            for d in deliveries:
                if d["item_type"] != "notification":
                    continue
                if uid not in d.get("target_uids", []):
                    continue
                try:
                    dt_local = dt_util.as_local(datetime.fromisoformat(d["timestamp"]))
                    ev_min = dt_local.hour * 60 + dt_local.minute
                except ValueError:
                    ev_min = now_minute
                nobj = notifs.get(d["item_id"])
                events.append(
                    {
                        "id": f"ev:{d['id']}",
                        "record_id": d["id"],
                        "notification_id": d["item_id"],
                        "name": nobj["name"] if nobj else d["item_id"],
                        "minute": ev_min,
                        "time_label": f"{ev_min // 60:02d}:{ev_min % 60:02d}",
                        "rendered_text": d.get("rendered_text"),
                        "status": d.get("status"),
                        "reason": d.get("reason"),
                    }
                )

            # 4. Currently active rotation pills on this clock
            rotation = [
                {
                    "name": str(app.get("name", "")),
                    "origin": str(app.get("origin", "builtin")),
                    "in_loop": bool(app.get("inLoop", app.get("enabled", True))),
                }
                for app in st.apps
                if isinstance(app, dict) and app.get("inLoop", app.get("enabled", True))
            ]

            lanes.append(
                {
                    "uid": uid,
                    "room_code": clk.room_code.upper(),
                    "device_name": clk.device_name or clk.hostname or uid,
                    "board_type": str(st.device.get("boardType") or "TC001").upper(),
                    "online": st.online,
                    "blocks": blocks,
                    "events": events,
                    "rotation": rotation,
                }
            )

        return {
            "date": local_now.strftime("%Y-%m-%d"),
            "now_minute": now_minute,
            "now_label": local_now.strftime("%H:%M"),
            "lanes": lanes,
            "deliveries_today": len(deliveries),
        }
