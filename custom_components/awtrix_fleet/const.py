"""Constants for the AWTRIX Fleet integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "awtrix_fleet"
NAME: Final = "AWTRIX Fleet"
STORAGE_KEY: Final = "awtrix_fleet"
STORAGE_VERSION: Final = 1

# Subentry type for individual clocks
SUBENTRY_TYPE_CLOCK: Final = "clock"

# Storage paths relative to HA /config
DATA_DIR_NAME: Final = "awtrix_fleet"
YAML_MIRROR_FILENAME: Final = "config.yaml"
DB_FILENAME: Final = "fleet.db"
ICONS_DIR_NAME: Final = "icons"

# Panel
PANEL_URL_PATH: Final = "awtrix-fleet"
PANEL_TITLE: Final = "AWTRIX Fleet"
PANEL_ICON: Final = "mdi:led-strip-variant"
PANEL_COMPONENT_NAME: Final = "awtrix-fleet-panel"
PANEL_STATIC_URL: Final = "/awtrix_fleet_static"

# AWTRIX NG protocol constants & hard limits
MQTT_MAX_MESSAGE_BYTES: Final = 8187  # topic + payload; NG drops larger silently
UDP_DISCOVERY_SEND_PORT: Final = 4210
UDP_DISCOVERY_RECV_PORT: Final = 4211
UDP_DISCOVERY_MAGIC: Final = b"FIND_AWTRIXNG"
MDNS_SERVICE_TYPE: Final = "_awtrixng._tcp.local."
GITHUB_RELEASES_API: Final = (
    "https://api.github.com/repos/Blueforcer/awtrix-ng/releases?per_page=10"
)
GITHUB_RELEASES_URL: Final = "https://github.com/Blueforcer/awtrix-ng/releases"

# Polling & threshold defaults
DEFAULT_LOG_POLL_INTERVAL_S: Final = 10
DEFAULT_LOG_RETENTION_DAYS: Final = 30
DEFAULT_OFFLINE_REPAIR_SECONDS: Final = 300  # 5 minutes
DEFAULT_REPEATED_ERROR_THRESHOLD: Final = 5
DEFAULT_REPEATED_ERROR_WINDOW_SECONDS: Final = 900  # 15 minutes
DEFAULT_FIRMWARE_POLL_HOURS: Final = 6
DEFAULT_RESYNC_DELAY_SECONDS: Final = 2.0
DEFAULT_MQTT_PORT: Final = 1883
DEFAULT_HTTP_PORT: Final = 80
DEFAULT_UDP_BROADCAST: Final = "192.168.99.255"

# Config entry options keys
CONF_MQTT_HOST: Final = "mqtt_host"
CONF_MQTT_PORT: Final = "mqtt_port"
CONF_MQTT_USER: Final = "mqtt_user"
CONF_MQTT_PASS: Final = "mqtt_pass"
CONF_LOG_RETENTION_DAYS: Final = "log_retention_days"
CONF_EXPERT_MODE: Final = "expert_mode"
CONF_UDP_BROADCAST: Final = "udp_broadcast"
CONF_SLEEP_MODE_ENTITY: Final = "sleep_mode_entity"
DEFAULT_SLEEP_MODE_ENTITY: Final = "input_boolean.schlafmodus"

# LaMetric public icon catalog & migration undo window
LAMETRIC_ICONS_API: Final = "https://developer.lametric.com/api/v2/icons"
MIGRATION_UNDO_DAYS: Final = 14

# Clock subentry keys
CONF_UID: Final = "uid"
CONF_HOST: Final = "host"
CONF_PORT: Final = "port"
CONF_ROOM_CODE: Final = "room_code"
CONF_POSITION: Final = "position"
CONF_AREA_ID: Final = "area_id"
CONF_DEVICE_NAME: Final = "device_name"
CONF_HOSTNAME: Final = "hostname"
CONF_MQTT_PREFIX: Final = "mqtt_prefix"
CONF_AUTH_USER: Final = "auth_user"
CONF_AUTH_PASS: Final = "auth_pass"
CONF_AUTH_ENABLED: Final = "auth_enabled"

# Diagnostics / logging redaction keys
REDACT_KEYS: Final = {
    CONF_AUTH_USER,
    CONF_AUTH_PASS,
    CONF_MQTT_PASS,
    "authUser",
    "authPass",
    "mqttPass",
    "wifiPass",
    "password",
    "token",
    "secret",
    "scriptHostKey",
}

# Room name -> short prefix mapping (HA conventions + fallback)
AREA_ROOM_CODES: Final[dict[str, str]] = {
    "wohnzimmer": "wz",
    "living room": "wz",
    "kuche": "ki",
    "kueche": "ki",
    "küche": "ki",
    "kitchen": "ki",
    "schlafzimmer": "sz",
    "bedroom": "sz",
    "buro": "bu",
    "buero": "bu",
    "büro": "bu",
    "office": "bu",
    "badezimmer": "bz",
    "bad": "bz",
    "bathroom": "bz",
    "flur": "fl",
    "hallway": "fl",
    "hauswirtschaftsraum": "hw",
    "hwr": "hw",
    "balkon": "bk",
    "balcony": "bk",
}

# Board OTA asset names in Blueforcer/awtrix-ng GitHub releases
BOARD_OTA_ASSETS: Final[dict[str, str]] = {
    "esp32": "firmware-awtrix-ng.bin",
    "esp32s3_octal": "firmware-awtrix-ng-s3-octal.bin",
    "esp32s3_quad": "firmware-awtrix-ng-s3-quad.bin",
    "tc002": "awtrix-ng-tc002.awup",
}

# Known AWTRIX Blueprint path fragments
KNOWN_BLUEPRINT_PATTERNS: Final[tuple[tuple[str, str], ...]] = (
    ("awtrix-simple", "10der awtrix-simple"),
    ("ulanzi-awtrix-blueprints", "smarthomejunkie Ulanzi-Awtrix-BluePrints"),
    ("awtrix", "AWTRIX Blueprint"),
)

# Events & signals
SIGNAL_FLEET_UPDATED: Final = f"{DOMAIN}_fleet_updated"
SIGNAL_CLOCK_UPDATED: Final = f"{DOMAIN}_clock_updated_{{uid}}"
SIGNAL_DISCOVERY_UPDATED: Final = f"{DOMAIN}_discovery_updated"
SIGNAL_INVENTORY_UPDATED: Final = f"{DOMAIN}_inventory_updated"
SIGNAL_LOGS_UPDATED: Final = f"{DOMAIN}_logs_updated"
SIGNAL_FEEDS_UPDATED: Final = f"{DOMAIN}_feeds_updated"
SIGNAL_NOTIFICATIONS_UPDATED: Final = f"{DOMAIN}_notifications_updated"
SIGNAL_ICONS_UPDATED: Final = f"{DOMAIN}_icons_updated"

# Supported HA platforms
PLATFORMS: Final[list[str]] = [
    "binary_sensor",
    "button",
    "event",
    "light",
    "number",
    "select",
    "sensor",
    "update",
]
