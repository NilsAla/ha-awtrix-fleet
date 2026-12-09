"""MQTT runtime transport for AWTRIX NG clocks via Home Assistant's MQTT client."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
import json
import logging
from typing import Any

from homeassistant.components import mqtt
from homeassistant.core import HomeAssistant, callback

from ..const import DEFAULT_RESYNC_DELAY_SECONDS, MQTT_MAX_MESSAGE_BYTES
from ..models import ClockConfig, ClockRuntimeState

_LOGGER = logging.getLogger(__name__)


class MqttPayloadTooLargeError(ValueError):
    """Raised when topic + payload exceeds AWTRIX NG's 8187-byte MQTT limit."""

    def __init__(self, topic: str, total_bytes: int) -> None:
        super().__init__(
            f"MQTT message for '{topic}' is {total_bytes} bytes "
            f"(limit: {MQTT_MAX_MESSAGE_BYTES} bytes). Not sent."
        )
        self.topic = topic
        self.total_bytes = total_bytes


class UnsupportedPayloadKeyError(ValueError):
    """Raised when a payload contains keys unsupported by the target clock."""


def check_mqtt_size(topic: str, payload: str) -> int:
    """Validate AWTRIX NG's hard 8187-byte MQTT message limit (topic + payload)."""
    total = len(topic.encode("utf-8")) + len(payload.encode("utf-8"))
    if total > MQTT_MAX_MESSAGE_BYTES:
        raise MqttPayloadTooLargeError(topic, total)
    return total


def sanitize_payload_for_clock(
    state: ClockRuntimeState,
    payload: dict[str, Any],
    *,
    strict: bool = False,
) -> dict[str, Any]:
    """Ensure no unknown/device-specific keys are sent to an incompatible clock.

    AWTRIX NG rejects the ENTIRE message when an unknown key is present
    (e.g. 'layout' on TC001 / 32x8 clocks).
    """
    filtered = dict(payload)

    # Never send TC002 layout keys unless display size is known AND layout capability is advertised
    if "layout" in filtered and not state.supports_layouts:
        if strict:
            raise UnsupportedPayloadKeyError(
                "Key 'layout' is not supported by this clock (requires TC002 with layout capability)."
            )
        filtered.pop("layout", None)

    # Guard against pre-1.2.2 vs >=1.2.2 volume key mismatch
    if state.version:
        if state.supports_v122_volume():
            for legacy_key in ("soundEnabled", "mp3Volume", "buzzerVolume", "dfplayerVolume"):
                filtered.pop(legacy_key, None)
        else:
            for new_key in ("volume", "appVolume", "alertVolume", "radioVolume"):
                if new_key in filtered:
                    if strict:
                        raise UnsupportedPayloadKeyError(
                            f"Key '{new_key}' requires AWTRIX NG >= 1.2.2 (clock runs {state.version})."
                        )
                    filtered.pop(new_key, None)

    return filtered


class ClockMqttBridge:
    """Manages MQTT subscriptions and guarded publishes for a single clock."""

    def __init__(
        self,
        hass: HomeAssistant,
        config: ClockConfig,
        state: ClockRuntimeState,
        *,
        on_state_changed: Callable[[str], None],
        on_button_event: Callable[[str, str, str], None],
        on_error_event: Callable[[str, str, str, dict[str, Any]], Awaitable[None]],
        on_reboot_detected: Callable[[str], Awaitable[None]],
    ) -> None:
        self._hass = hass
        self.config = config
        self.state = state
        self._on_state_changed = on_state_changed
        self._on_button_event = on_button_event
        self._on_error_event = on_error_event
        self._on_reboot_detected = on_reboot_detected
        self._unsubs: list[Callable[[], None]] = []
        self._resync_task: asyncio.Task[None] | None = None

    @property
    def prefix(self) -> str:
        return self.config.mqtt_prefix

    async def async_start(self) -> None:
        """Subscribe to all AWTRIX NG runtime topics for this clock."""
        await self.async_stop()
        if not self.prefix:
            return

        p = self.prefix
        topics: list[tuple[str, Callable[[Any], None]]] = [
            (f"{p}/availability", self._handle_availability),
            (f"{p}/state/device", self._handle_device),
            (f"{p}/state/settings", self._handle_settings),
            (f"{p}/state/apps/active", self._handle_active_app),
            (f"{p}/state/capabilities", self._handle_capabilities),
            (f"{p}/state/buttons/+", self._handle_button),
            (f"{p}/event/error", self._handle_event_error),
            (f"{p}/cmd/#", self._handle_cmd_topic),
        ]

        for topic, handler in topics:
            unsub = await mqtt.async_subscribe(self._hass, topic, handler, qos=0)
            self._unsubs.append(unsub)

    async def async_stop(self) -> None:
        """Unsubscribe from all topics and cancel pending resync."""
        if self._resync_task and not self._resync_task.done():
            self._resync_task.cancel()
        self._resync_task = None
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

    def _schedule_resync(self) -> None:
        if self._resync_task and not self._resync_task.done():
            self._resync_task.cancel()

        async def _delayed() -> None:
            await asyncio.sleep(DEFAULT_RESYNC_DELAY_SECONDS)
            await self._on_reboot_detected(self.config.uid)

        self._resync_task = self._hass.async_create_task(_delayed())

    @callback
    def _handle_availability(self, msg: Any) -> None:
        payload = str(msg.payload).strip().lower()
        now = datetime.now(UTC)
        was_online = self.state.online
        is_online = payload == "online"

        self.state.online = is_online
        if is_online:
            self.state.last_seen = now
            self.state.offline_since = None
            if not was_online and self.state.last_uptime is not None:
                self.state.reboot_count += 1
                self._schedule_resync()
        else:
            if self.state.offline_since is None:
                self.state.offline_since = now

        self._on_state_changed(self.config.uid)

    @callback
    def _handle_device(self, msg: Any) -> None:
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            return
        if not isinstance(data, dict):
            return

        now = datetime.now(UTC)
        self.state.device = data
        self.state.online = True
        self.state.last_seen = now
        self.state.offline_since = None

        uptime = data.get("uptimeSeconds")
        if isinstance(uptime, (int, float)):
            uptime_int = int(uptime)
            if self.state.last_uptime is not None and uptime_int < self.state.last_uptime:
                self.state.reboot_count += 1
                self._schedule_resync()
            self.state.last_uptime = uptime_int

        if "currentApp" in data and data["currentApp"] is not None:
            self.state.active_app = str(data["currentApp"])

        self._on_state_changed(self.config.uid)

    @callback
    def _handle_settings(self, msg: Any) -> None:
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            return
        if isinstance(data, dict):
            self.state.settings = data
            self._on_state_changed(self.config.uid)

    @callback
    def _handle_active_app(self, msg: Any) -> None:
        self.state.active_app = str(msg.payload).strip() or None
        self._on_state_changed(self.config.uid)

    @callback
    def _handle_capabilities(self, msg: Any) -> None:
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            return
        if isinstance(data, dict):
            self.state.capabilities = data
            self._on_state_changed(self.config.uid)

    @callback
    def _handle_button(self, msg: Any) -> None:
        topic: str = msg.topic
        button = topic.rsplit("/", 1)[-1]
        raw = str(msg.payload).strip()
        event_type = "press" if raw in ("1", "true", "ON", "on") else "release"
        self._on_button_event(self.config.uid, button, event_type)

    @callback
    def _handle_event_error(self, msg: Any) -> None:
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            data = {"raw": str(msg.payload)}
        if not isinstance(data, dict):
            data = {"raw": str(data)}

        self.state.last_error = data
        err = data.get("error", {}) if isinstance(data.get("error"), dict) else {}
        req = str(data.get("request", "unknown"))
        msg_text = f"{req}: {err.get('code', 'error')} – {err.get('message', str(data))}"
        self._hass.async_create_task(
            self._on_error_event(self.config.uid, "mqtt_error", msg_text, data)
        )
        self._on_state_changed(self.config.uid)

    @callback
    def _handle_cmd_topic(self, msg: Any) -> None:
        topic: str = msg.topic
        if not topic.endswith("/result"):
            return
        try:
            data = json.loads(msg.payload)
        except (ValueError, TypeError):
            return
        if not isinstance(data, dict):
            return

        cmd_path = topic[len(self.prefix) + 1 : -len("/result")]  # e.g. cmd/apps/pushed/foo
        if data.get("ok") is True:
            self.state.command_errors.pop(cmd_path, None)
            self._on_state_changed(self.config.uid)
            return

        err = data.get("error", {}) if isinstance(data.get("error"), dict) else {}
        error_record = {
            "topic": topic,
            "cmd": cmd_path,
            "code": err.get("code", "error"),
            "message": err.get("message", "command rejected"),
            "field": err.get("field"),
            "timestamp": datetime.now(UTC).isoformat(),
        }
        self.state.command_errors[cmd_path] = error_record
        self.state.last_error = error_record
        msg_text = (
            f"Rejected {cmd_path}: {error_record['code']} – {error_record['message']}"
            + (f" (field={error_record['field']})" if error_record["field"] else "")
        )
        self._hass.async_create_task(
            self._on_error_event(self.config.uid, "cmd_result", msg_text, error_record)
        )
        self._on_state_changed(self.config.uid)

    async def async_publish_command(
        self,
        cmd_subtopic: str,
        payload: dict[str, Any] | str = "",
        *,
        strict_keys: bool = False,
    ) -> None:
        """Publish an AWTRIX NG MQTT command after capability filtering and 8187-byte check."""
        topic = f"{self.prefix}/cmd/{cmd_subtopic.lstrip('/')}"
        if isinstance(payload, dict):
            filtered = sanitize_payload_for_clock(self.state, payload, strict=strict_keys)
            encoded = json.dumps(filtered, ensure_ascii=False, separators=(",", ":"))
        else:
            encoded = str(payload)

        try:
            check_mqtt_size(topic, encoded)
        except MqttPayloadTooLargeError as exc:
            error_record = {
                "topic": topic,
                "cmd": f"cmd/{cmd_subtopic.lstrip('/')}",
                "code": "payloadTooLarge",
                "message": str(exc),
                "total_bytes": exc.total_bytes,
                "limit_bytes": MQTT_MAX_MESSAGE_BYTES,
                "timestamp": datetime.now(UTC).isoformat(),
            }
            self.state.command_errors[error_record["cmd"]] = error_record
            self.state.last_error = error_record
            await self._on_error_event(self.config.uid, "cmd_result", str(exc), error_record)
            self._on_state_changed(self.config.uid)
            raise

        await mqtt.async_publish(self._hass, topic, encoded, qos=0, retain=False)
