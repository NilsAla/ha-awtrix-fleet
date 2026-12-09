"""Data models for AWTRIX Fleet."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Any


def parse_semver(version: str | None) -> tuple[int, int, int]:
    """Parse 'v1.3.0' or '1.1.2' into a comparable (major, minor, patch) tuple."""
    if not version:
        return (0, 0, 0)
    cleaned = version.strip().lstrip("vV")
    parts = cleaned.split("-")[0].split(".")
    nums: list[int] = []
    for part in parts[:3]:
        try:
            nums.append(int(part))
        except ValueError:
            nums.append(0)
    while len(nums) < 3:
        nums.append(0)
    return (nums[0], nums[1], nums[2])


@dataclass
class ClockConfig:
    """Persisted configuration for a single managed clock (Config Subentry)."""

    uid: str
    host: str
    port: int = 80
    room_code: str = ""
    position: str = ""
    area_id: str | None = None
    device_name: str = ""
    hostname: str = ""
    mqtt_prefix: str = ""
    auth_enabled: bool = False
    auth_user: str = ""
    auth_pass: str = ""
    subentry_id: str | None = None

    @property
    def slug(self) -> str:
        """Entity prefix slug such as 'wz' or 'wz_sofa'."""
        base = self.room_code.lower().strip() or self.uid[-6:].lower()
        if self.position.strip():
            pos = self.position.lower().strip().replace(" ", "_").replace("-", "_")
            return f"{base}_{pos}"
        return base

    def public_dict(self) -> dict[str, Any]:
        """Serialize without secrets for YAML mirror, WS API, and diagnostics."""
        return {
            "uid": self.uid,
            "host": self.host,
            "port": self.port,
            "room_code": self.room_code,
            "position": self.position,
            "area_id": self.area_id,
            "device_name": self.device_name,
            "hostname": self.hostname,
            "mqtt_prefix": self.mqtt_prefix,
            "auth_enabled": self.auth_enabled,
            "subentry_id": self.subentry_id,
        }


@dataclass
class ClockRuntimeState:
    """Live runtime state of a managed clock from MQTT + HTTP."""

    uid: str
    online: bool = False
    last_seen: datetime | None = None
    offline_since: datetime | None = None
    device: dict[str, Any] = field(default_factory=dict)
    settings: dict[str, Any] = field(default_factory=dict)
    capabilities: dict[str, Any] = field(default_factory=dict)
    apps: list[dict[str, Any]] = field(default_factory=list)
    active_app: str | None = None
    last_uptime: int | None = None
    last_error: dict[str, Any] | None = None
    command_errors: dict[str, dict[str, Any]] = field(default_factory=dict)
    reboot_count: int = 0

    @property
    def version(self) -> str | None:
        val = self.device.get("version")
        return str(val) if val else None

    @property
    def semver(self) -> tuple[int, int, int]:
        return parse_semver(self.version)

    @property
    def display_size(self) -> tuple[int, int] | None:
        """Return (width, height) strictly from capabilities.display, or None if unknown."""
        disp = self.capabilities.get("display")
        if isinstance(disp, dict):
            w = disp.get("width")
            h = disp.get("height")
            if isinstance(w, int) and isinstance(h, int) and w > 0 and h > 0:
                return (w, h)
        return None

    @property
    def supports_layouts(self) -> bool:
        """True only when capabilities explicitly advertise TC002 layouts."""
        return bool(self.capabilities.get("layout")) and self.display_size is not None and self.display_size[0] > 32

    @property
    def has_light_sensor(self) -> bool:
        sensors = self.capabilities.get("sensors")
        if isinstance(sensors, dict) and "light" in sensors:
            return bool(sensors["light"])
        return "lightLevel" in self.device

    @property
    def has_temperature_sensor(self) -> bool:
        return "temperature" in self.device

    @property
    def has_humidity_sensor(self) -> bool:
        return "humidity" in self.device

    @property
    def has_battery(self) -> bool:
        return "batteryPercent" in self.device

    @property
    def is_tc002(self) -> bool:
        return str(self.device.get("boardType", "")).lower() == "tc002"

    @property
    def transitions(self) -> list[str]:
        trans = self.capabilities.get("transitions")
        if isinstance(trans, list):
            return [str(t) for t in trans]
        return []

    def supports_v122_volume(self) -> bool:
        """NG >= 1.2.2 uses volume/appVolume/alertVolume instead of soundEnabled/buzzerVolume."""
        if any(k in self.settings for k in ("volume", "appVolume", "alertVolume")):
            return True
        return self.semver >= (1, 2, 2)


@dataclass
class DiscoveredClock:
    """Clock discovered on the network or MQTT, awaiting onboarding/adoption."""

    uid: str | None
    host: str | None
    port: int = 80
    hostname: str | None = None
    mqtt_prefix: str | None = None
    version: str | None = None
    board_type: str | None = None
    sources: list[str] = field(default_factory=list)
    auth_required: bool = False
    ha_discovery: bool | None = None
    first_seen: str = ""
    last_seen: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class FirmwareRelease:
    """Latest AWTRIX NG release metadata from GitHub."""

    tag: str
    version: str
    published_at: str
    html_url: str
    release_notes: str
    assets: dict[str, dict[str, Any]]  # asset_name -> {url, size}
    has_breaking_changes: bool = False
    breaking_summary: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class LogEntry:
    """Single persisted clock log or error event."""

    uid: str
    timestamp: str
    source: str  # "http_log" | "mqtt_error" | "cmd_result" | "integration"
    level: str  # "debug" | "info" | "warning" | "error"
    message: str
    cursor: int | None = None
    details: dict[str, Any] | None = None
    id: int | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class InventoryItem:
    """Detected HA automation or script interacting with AWTRIX clocks."""

    entity_id: str
    kind: str  # "automation" | "script"
    name: str
    enabled: bool
    last_triggered: str | None
    edit_url: str
    target_clocks: list[str] = field(default_factory=list)  # room codes / prefixes / "all"
    pushed_apps: list[str] = field(default_factory=list)
    commands: list[str] = field(default_factory=list)  # apps/pushed, notify, indicators, settings, display, entity, service
    hardcoded_prefixes: list[str] = field(default_factory=list)
    blueprint_path: str | None = None
    blueprint_name: str | None = None
    other_integration_calls: list[str] = field(default_factory=list)
    referenced_entities: list[str] = field(default_factory=list)
    raw_snippet: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
