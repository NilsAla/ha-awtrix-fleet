#!/usr/bin/env python3
"""Phase 0 (Spike) – Read-only discovery and API inspection for AWTRIX NG clocks.

Strictly read-only:
- Never calls PUT/POST/PATCH/DELETE on clocks.
- Never calls GET /api/v1/system?secrets=1.
- Defensively redacts any password/secret/token keys before writing fixtures.
- Never publishes MQTT messages.
- Reads credentials only from environment variables:
    AWTRIX_MQTT_USER / AWTRIX_MQTT_PASS   (optional; if unset, MQTT discovery is skipped)
    AWTRIX_HTTP_USER / AWTRIX_HTTP_PASS   (optional; for clocks with HTTP Basic Auth)
"""

from __future__ import annotations

import argparse
import base64
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import socket
import sys
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

DEFAULT_BROADCAST = "192.168.99.255"
UDP_SEND_PORT = 4210
UDP_RECV_PORT = 4211
UDP_MAGIC = b"FIND_AWTRIXNG"
MDNS_SERVICE_TYPE = "_awtrixng._tcp.local."
DEFAULT_MQTT_HOST = "192.168.42.10"
DEFAULT_MQTT_PORT = 1883
GITHUB_RELEASES_URL = "https://api.github.com/repos/Blueforcer/awtrix-ng/releases?per_page=5"

SECRET_KEY_RE = re.compile(r"(pass|secret|token|apikey|api_key|hostkey)", re.IGNORECASE)

# Read-only HTTP endpoints to capture per clock (NEVER ?secrets=1)
CLOCK_ENDPOINTS: list[tuple[str, str]] = [
    ("device", "/api/v1/device"),
    ("settings", "/api/v1/settings"),
    ("system", "/api/v1/system"),
    ("capabilities", "/api/v1/capabilities"),
    ("apps", "/api/v1/apps"),
    ("logs", "/api/v1/logs?after=0"),
    ("files_icons", "/api/v1/files?dir=/ICONS"),
]


@dataclass
class DiscoveredHost:
    """A clock candidate discovered via mDNS, UDP, MQTT, or --hosts."""

    ip: str
    port: int = 80
    hostname: str | None = None
    sources: list[str] = field(default_factory=list)
    mdns_properties: dict[str, str] = field(default_factory=dict)


def redact_secrets(data: Any) -> Any:
    """Recursively redact any secret-looking keys before saving fixtures."""
    if isinstance(data, dict):
        cleaned: dict[str, Any] = {}
        for key, value in data.items():
            if isinstance(key, str) and SECRET_KEY_RE.search(key):
                if value in (None, "", False):
                    cleaned[key] = value
                else:
                    cleaned[key] = "<REDACTED>"
            else:
                cleaned[key] = redact_secrets(value)
        return cleaned
    if isinstance(data, list):
        return [redact_secrets(item) for item in data]
    return data


def sanitize_uid(raw_uid: str) -> str:
    """Produce a safe directory name for a clock UID."""
    safe = re.sub(r"[^a-zA-Z0-9_-]", "_", raw_uid.strip().lower())
    return safe or "unknown"


def parse_host_spec(spec: str) -> tuple[str, int]:
    """Parse 'ip' or 'ip:port' into (ip, port)."""
    item = spec.strip()
    if item.startswith("http://"):
        item = item[len("http://") :]
    elif item.startswith("https://"):
        item = item[len("https://") :]
    item = item.split("/", 1)[0]
    if ":" in item:
        host, port_str = item.rsplit(":", 1)
        return host.strip(), int(port_str)
    return item, 80


def discover_mdns(wait_seconds: float) -> tuple[list[DiscoveredHost], str | None]:
    """Discover AWTRIX NG clocks via Zeroconf (_awtrixng._tcp.local.)."""
    try:
        from zeroconf import ServiceBrowser, ServiceListener, Zeroconf  # type: ignore[import-not-found]
    except ImportError:
        return [], "zeroconf not installed (pip install -r scripts/requirements-spike.txt)"

    found: dict[tuple[str, int], DiscoveredHost] = {}

    class _Listener(ServiceListener):
        def add_service(self, zc: Any, type_: str, name: str) -> None:
            info = zc.get_service_info(type_, name, timeout=2000)
            if not info:
                return
            addrs = info.parsed_addresses()
            port = info.port or 80
            props: dict[str, str] = {}
            for k, v in (info.properties or {}).items():
                ks = k.decode("utf-8", "replace") if isinstance(k, bytes) else str(k)
                vs = v.decode("utf-8", "replace") if isinstance(v, bytes) else str(v)
                props[ks] = vs
            hostname = (info.server or name).rstrip(".")
            for ip in addrs:
                if ":" in ip:
                    continue  # prefer IPv4
                key = (ip, port)
                found[key] = DiscoveredHost(
                    ip=ip,
                    port=port,
                    hostname=hostname,
                    sources=["mdns"],
                    mdns_properties=props,
                )

        def remove_service(self, zc: Any, type_: str, name: str) -> None:
            return

        def update_service(self, zc: Any, type_: str, name: str) -> None:
            self.add_service(zc, type_, name)

    zc = Zeroconf()
    try:
        ServiceBrowser(zc, MDNS_SERVICE_TYPE, _Listener())
        time.sleep(wait_seconds)
    except Exception as exc:  # noqa: BLE001
        return [], f"mDNS error: {exc}"
    finally:
        zc.close()

    return list(found.values()), None


def discover_udp(broadcast_ip: str, wait_seconds: float) -> tuple[list[DiscoveredHost], str | None]:
    """Discover AWTRIX NG clocks via UDP broadcast FIND_AWTRIXNG (4210 -> 4211)."""
    found: dict[tuple[str, int], DiscoveredHost] = {}
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        if hasattr(socket, "SO_REUSEPORT"):
            try:
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEPORT, 1)
            except OSError:
                pass
        sock.bind(("", UDP_RECV_PORT))
        sock.settimeout(0.25)

        targets = [broadcast_ip]
        if broadcast_ip != "255.255.255.255":
            targets.append("255.255.255.255")

        for target in targets:
            try:
                sock.sendto(UDP_MAGIC, (target, UDP_SEND_PORT))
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
            port = int(port_part) if port_part.isdigit() else 80
            ip = addr[0]
            found[(ip, port)] = DiscoveredHost(
                ip=ip,
                port=port,
                hostname=host_part or None,
                sources=["udp"],
            )
    except OSError as exc:
        return [], f"UDP discovery error (port {UDP_RECV_PORT}): {exc}"
    finally:
        sock.close()

    return list(found.values()), None


def discover_mqtt(
    host: str,
    port: int,
    wait_seconds: float,
    allow_anonymous: bool = False,
) -> tuple[dict[str, dict[str, Any]], str | None]:
    """Read retained +/state/prefix (and +/availability) from MQTT broker.

    Reads credentials strictly from AWTRIX_MQTT_USER / AWTRIX_MQTT_PASS.
    If unset (and not allow_anonymous), skips MQTT discovery cleanly.
    """
    user = os.environ.get("AWTRIX_MQTT_USER", "")
    password = os.environ.get("AWTRIX_MQTT_PASS", "")
    if not allow_anonymous and (not user or not password):
        return {}, "skipped (AWTRIX_MQTT_USER / AWTRIX_MQTT_PASS not set)"

    try:
        import paho.mqtt.client as mqtt  # type: ignore[import-not-found]
    except ImportError:
        return {}, "paho-mqtt not installed (pip install -r scripts/requirements-spike.txt)"

    prefixes: dict[str, dict[str, Any]] = {}
    availability: dict[str, str] = {}
    connect_error: list[str] = []

    def _on_connect(client: Any, _userdata: Any, _flags: Any, reason_code: Any, *_args: Any) -> None:
        if str(reason_code) not in ("0", "Success"):
            connect_error.append(f"MQTT connect refused: {reason_code}")
            return
        client.subscribe("+/state/prefix")
        client.subscribe("+/availability")

    def _on_message(_client: Any, _userdata: Any, msg: Any) -> None:
        topic = msg.topic
        payload = msg.payload.decode("utf-8", errors="replace").strip()
        if topic.endswith("/state/prefix"):
            topic_prefix = topic[: -len("/state/prefix")]
            prefixes[topic_prefix] = {
                "topic": topic,
                "payload": payload,
                "retained": bool(msg.retain),
                "has_spaces": " " in payload or " " in topic_prefix,
            }
        elif topic.endswith("/availability"):
            topic_prefix = topic[: -len("/availability")]
            availability[topic_prefix] = payload

    if hasattr(mqtt, "CallbackAPIVersion"):
        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"awtrix-spike-{os.getpid()}")
    else:
        client = mqtt.Client(client_id=f"awtrix-spike-{os.getpid()}")

    if user or password:
        client.username_pw_set(user, password)

    client.on_connect = _on_connect
    client.on_message = _on_message

    try:
        client.connect(host, port, keepalive=15)
        client.loop_start()
        time.sleep(wait_seconds)
        client.loop_stop()
        client.disconnect()
    except Exception as exc:  # noqa: BLE001
        return {}, f"MQTT error ({host}:{port}): {exc}"

    if connect_error:
        return {}, connect_error[0]

    for prefix, info in prefixes.items():
        if prefix in availability:
            info["availability"] = availability[prefix]

    return prefixes, None


def http_get_json(
    url: str,
    timeout: float,
    auth: tuple[str, str] | None = None,
    extra_headers: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Perform a read-only HTTP GET and parse JSON defensively."""
    headers = {"Accept": "application/json", "User-Agent": "awtrix-fleet-spike/0.1"}
    if extra_headers:
        headers.update(extra_headers)
    if auth and auth[0]:
        token = base64.b64encode(f"{auth[0]}:{auth[1]}".encode("utf-8")).decode("ascii")
        headers["Authorization"] = f"Basic {token}"

    req = Request(url, headers=headers, method="GET")
    started = time.monotonic()
    try:
        with urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            status = resp.status
            elapsed_ms = round((time.monotonic() - started) * 1000, 1)
    except HTTPError as exc:
        raw = exc.read() if exc.fp else b""
        elapsed_ms = round((time.monotonic() - started) * 1000, 1)
        body_text = raw.decode("utf-8", errors="replace")
        return {
            "ok": False,
            "status": exc.code,
            "elapsed_ms": elapsed_ms,
            "error": f"HTTP {exc.code}",
            "raw_body": body_text[:500],
        }
    except URLError as exc:
        elapsed_ms = round((time.monotonic() - started) * 1000, 1)
        return {
            "ok": False,
            "status": None,
            "elapsed_ms": elapsed_ms,
            "error": f"Connection error: {exc.reason}",
        }
    except OSError as exc:
        elapsed_ms = round((time.monotonic() - started) * 1000, 1)
        return {
            "ok": False,
            "status": None,
            "elapsed_ms": elapsed_ms,
            "error": f"Network error: {exc}",
        }

    utf8_invalid = False
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        utf8_invalid = True
        text = raw.decode("utf-8", errors="replace")

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        return {
            "ok": False,
            "status": status,
            "elapsed_ms": elapsed_ms,
            "utf8_invalid": utf8_invalid,
            "error": f"Invalid JSON: {exc}",
            "raw_body": text[:2000],
        }

    return {
        "ok": True,
        "status": status,
        "elapsed_ms": elapsed_ms,
        "utf8_invalid": utf8_invalid,
        "data": parsed,
    }


def detect_doc_deviations(payloads: dict[str, Any], meta: dict[str, Any]) -> list[str]:
    """Check captured responses against current AWTRIX NG 1.3.0 documentation."""
    notes: list[str] = []

    device = payloads.get("device")
    if isinstance(device, dict):
        version = device.get("version")
        if version and version != "1.3.0":
            notes.append(f"Firmware is {version} (latest docs describe 1.3.0)")
        if "updateImage" not in device:
            notes.append("/api/v1/device missing 'updateImage' (added after 1.1.2)")
        if "macAddress" not in device:
            notes.append("/api/v1/device missing 'macAddress' (added in 1.2.2)")
        if "soc" not in device:
            notes.append("/api/v1/device missing 'soc'")

    caps = payloads.get("capabilities")
    if isinstance(caps, dict):
        if "display" not in caps:
            notes.append("/api/v1/capabilities missing 'display' object (width/height)")
        audio = caps.get("audio")
        if isinstance(audio, dict):
            if "buzzer" in audio and "rtttl" not in audio:
                notes.append("capabilities.audio uses pre-1.2.2 key 'buzzer' instead of 'rtttl'")
        if "sensors" not in caps:
            notes.append("/api/v1/capabilities missing 'sensors' object")

    settings = payloads.get("settings")
    if isinstance(settings, dict):
        legacy_vol = [k for k in ("soundEnabled", "mp3Volume", "buzzerVolume", "dfplayerVolume") if k in settings]
        if legacy_vol:
            notes.append(f"settings uses pre-1.2.2 volume keys: {', '.join(legacy_vol)}")

    system = payloads.get("system")
    if isinstance(system, dict):
        prefix = system.get("mqttPrefix", "")
        if isinstance(prefix, str) and " " in prefix:
            notes.append(f"mqttPrefix contains whitespace: {prefix!r}")
        leaked = [
            k for k in ("wifiPass", "mqttPass", "authPass")
            if system.get(k) == "<REDACTED>"
        ]
        if leaked:
            notes.append(f"/api/v1/system returned non-empty secret fields without ?secrets=1 (redacted): {leaked}")

    for ep_name, ep_meta in meta.get("endpoints", {}).items():
        if ep_meta.get("utf8_invalid"):
            notes.append(f"Endpoint '{ep_name}' returned invalid UTF-8 bytes (fixed in NG 1.2.3 for logs)")
        if not ep_meta.get("ok"):
            notes.append(f"Endpoint '{ep_name}' failed: {ep_meta.get('error')} (HTTP {ep_meta.get('status')})")

    return notes


def inspect_clock(
    host: DiscoveredHost,
    out_dir: Path,
    timeout: float,
    auth: tuple[str, str] | None,
) -> dict[str, Any]:
    """Fetch all read-only endpoints for one clock and write fixtures under out_dir/<uid>/."""
    base_url = f"http://{host.ip}:{host.port}"
    endpoint_meta: dict[str, Any] = {}
    payloads: dict[str, Any] = {}

    for name, path in CLOCK_ENDPOINTS:
        res = http_get_json(f"{base_url}{path}", timeout=timeout, auth=auth)
        endpoint_meta[name] = {
            "path": path,
            "ok": res["ok"],
            "status": res["status"],
            "elapsed_ms": res["elapsed_ms"],
            "utf8_invalid": res.get("utf8_invalid", False),
            "error": res.get("error"),
        }
        if res["ok"]:
            payloads[name] = redact_secrets(res["data"])
        elif res["status"] == 401:
            # No point hammering remaining endpoints if Basic Auth is required
            break

    device = payloads.get("device") if isinstance(payloads.get("device"), dict) else {}
    system = payloads.get("system") if isinstance(payloads.get("system"), dict) else {}
    caps = payloads.get("capabilities") if isinstance(payloads.get("capabilities"), dict) else {}
    apps = payloads.get("apps")
    logs = payloads.get("logs") if isinstance(payloads.get("logs"), dict) else {}
    files_icons = payloads.get("files_icons") if isinstance(payloads.get("files_icons"), dict) else {}

    raw_uid = str(device.get("uid") or f"ip_{host.ip.replace('.', '_')}")
    uid = sanitize_uid(raw_uid)
    clock_dir = out_dir / uid
    clock_dir.mkdir(parents=True, exist_ok=True)

    for name, data in payloads.items():
        (clock_dir / f"{name}.json").write_text(
            json.dumps(data, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )

    deviations = detect_doc_deviations(payloads, {"endpoints": endpoint_meta})

    auth_required = any(ep.get("status") == 401 for ep in endpoint_meta.values())
    icons_list = files_icons.get("files", []) if isinstance(files_icons.get("files"), list) else []
    apps_list = apps.get("apps", apps) if isinstance(apps, dict) else (apps if isinstance(apps, list) else [])

    summary = {
        "uid": uid,
        "ip": host.ip,
        "port": host.port,
        "discovered_via": host.sources,
        "hostname": device.get("hostname") or system.get("hostname") or host.hostname,
        "version": device.get("version"),
        "boardType": device.get("boardType"),
        "soc": device.get("soc"),
        "updateImage": device.get("updateImage"),
        "display": caps.get("display"),
        "auth_required_401": auth_required,
        "authEnabled": system.get("authEnabled"),
        "mqttEnabled": system.get("mqttEnabled"),
        "mqttHost": system.get("mqttHost"),
        "mqttPort": system.get("mqttPort"),
        "mqttPrefix": system.get("mqttPrefix"),
        "haDiscovery": system.get("haDiscovery"),
        "icons_count": len(icons_list),
        "storage_used_bytes": files_icons.get("usedBytes"),
        "storage_total_bytes": files_icons.get("totalBytes"),
        "apps_count": len(apps_list) if isinstance(apps_list, list) else None,
        "log_lines_count": len(logs.get("lines", [])) if isinstance(logs.get("lines"), list) else None,
        "log_next_cursor": logs.get("next"),
        "deviations": deviations,
        "endpoints": endpoint_meta,
        "fixture_dir": str(clock_dir),
    }

    (clock_dir / "_meta.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return summary


def fetch_github_releases(timeout: float) -> dict[str, Any]:
    """Fetch latest Blueforcer/awtrix-ng releases and map OTA assets per board."""
    res = http_get_json(GITHUB_RELEASES_URL, timeout=timeout)
    if not res["ok"] or not isinstance(res.get("data"), list):
        return {"ok": False, "error": res.get("error") or f"HTTP {res.get('status')}"}

    releases = res["data"]
    if not releases:
        return {"ok": False, "error": "No releases returned"}

    latest = releases[0]
    assets = {a["name"]: a.get("size") for a in latest.get("assets", []) if isinstance(a, dict) and "name" in a}

    board_matrix = {
        "tc001_esp32": {
            "ota_asset": "firmware-awtrix-ng.bin",
            "present": "firmware-awtrix-ng.bin" in assets,
            "size_bytes": assets.get("firmware-awtrix-ng.bin"),
            "ota_via_post_update": True,
            "max_upload_bytes": 1_769_472,
            "notes": "POST /update -F firmware=@firmware-awtrix-ng.bin (NOT usb-awtrix-ng.zip)",
        },
        "esp32_s3_octal": {
            "ota_asset": "firmware-awtrix-ng-s3-octal.bin",
            "present": "firmware-awtrix-ng-s3-octal.bin" in assets,
            "size_bytes": assets.get("firmware-awtrix-ng-s3-octal.bin"),
            "ota_via_post_update": True,
            "max_upload_bytes": 1_769_472,
        },
        "esp32_s3_quad": {
            "ota_asset": "firmware-awtrix-ng-s3-quad.bin",
            "present": "firmware-awtrix-ng-s3-quad.bin" in assets,
            "size_bytes": assets.get("firmware-awtrix-ng-s3-quad.bin"),
            "ota_via_post_update": True,
            "max_upload_bytes": 1_769_472,
        },
        "tc002": {
            "ota_asset": "awtrix-ng-tc002.awup",
            "present": "awtrix-ng-tc002.awup" in assets,
            "size_bytes": assets.get("awtrix-ng-tc002.awup"),
            "ota_via_post_update": True,
            "max_upload_bytes": 8 * 1024 * 1024,
            "notes": "POST /update -F firmware=@awtrix-ng-tc002.awup -> 200 {ok:true,applying:true}",
        },
    }

    return {
        "ok": True,
        "latest_tag": latest.get("tag_name"),
        "published_at": latest.get("published_at"),
        "html_url": latest.get("html_url"),
        "recent_tags": [r.get("tag_name") for r in releases],
        "boards": board_matrix,
        "all_assets": sorted(assets.keys()),
    }


def merge_hosts(
    mdns_hosts: list[DiscoveredHost],
    udp_hosts: list[DiscoveredHost],
    cli_hosts: list[str],
) -> list[DiscoveredHost]:
    """Deduplicate discovered and CLI-specified hosts by (ip, port)."""
    merged: dict[tuple[str, int], DiscoveredHost] = {}

    def _add(item: DiscoveredHost) -> None:
        key = (item.ip, item.port)
        if key not in merged:
            merged[key] = item
            return
        existing = merged[key]
        for src in item.sources:
            if src not in existing.sources:
                existing.sources.append(src)
        if not existing.hostname and item.hostname:
            existing.hostname = item.hostname
        if item.mdns_properties:
            existing.mdns_properties.update(item.mdns_properties)

    for h in mdns_hosts:
        _add(h)
    for h in udp_hosts:
        _add(h)
    for raw in cli_hosts:
        for part in raw.split(","):
            if not part.strip():
                continue
            ip, port = parse_host_spec(part)
            _add(DiscoveredHost(ip=ip, port=port, sources=["cli"]))

    return sorted(merged.values(), key=lambda h: (h.ip, h.port))


def print_report(report: dict[str, Any]) -> None:
    """Print a concise human-readable Phase 0 spike report."""
    print("=" * 72)
    print("AWTRIX Fleet – Phase 0 Spike Report (read-only)")
    print(f"Timestamp: {report['timestamp']}")
    print("=" * 72)

    disc = report["discovery"]
    print("\n[1] Discovery")
    print(f"  mDNS ({MDNS_SERVICE_TYPE}): {len(disc['mdns']['hosts'])} host(s)"
          + (f" [{disc['mdns']['note']}]" if disc["mdns"]["note"] else ""))
    print(f"  UDP  (FIND_AWTRIXNG -> {disc['udp']['broadcast']}:{UDP_SEND_PORT}): "
          f"{len(disc['udp']['hosts'])} host(s)"
          + (f" [{disc['udp']['note']}]" if disc["udp"]["note"] else ""))
    print(f"  MQTT (+/state/prefix @ {disc['mqtt']['broker']}): "
          f"{len(disc['mqtt']['prefixes'])} prefix(es)"
          + (f" [{disc['mqtt']['note']}]" if disc["mqtt"]["note"] else ""))
    for prefix, info in sorted(disc["mqtt"]["prefixes"].items()):
        space_flag = "  <-- CONTAINS SPACE" if info.get("has_spaces") else ""
        avail = info.get("availability", "?")
        print(f"    - prefix={prefix!r} (retained={info.get('retained')}, avail={avail}){space_flag}")

    if disc.get("vlan_note"):
        print(f"  NOTE: {disc['vlan_note']}")

    print(f"\n[2] Clocks inspected ({len(report['clocks'])})")
    for clk in report["clocks"]:
        print(f"\n  • UID {clk['uid']} @ {clk['ip']}:{clk['port']} (via {', '.join(clk['discovered_via'])})")
        if clk["auth_required_401"]:
            print("    AUTH: HTTP 401 Unauthorized (set AWTRIX_HTTP_USER / AWTRIX_HTTP_PASS)")
            continue
        print(f"    Hostname:    {clk['hostname']}")
        print(f"    Firmware:    {clk['version']} | boardType={clk['boardType']} | soc={clk['soc']} | updateImage={clk['updateImage']}")
        print(f"    Display:     {clk['display']}")
        print(f"    Auth:        authEnabled={clk['authEnabled']}")
        print(f"    MQTT:        enabled={clk['mqttEnabled']} host={clk['mqttHost']}:{clk['mqttPort']} "
              f"prefix={clk['mqttPrefix']!r} haDiscovery={clk['haDiscovery']}")
        print(f"    Assets:      icons={clk['icons_count']} | apps={clk['apps_count']} | "
              f"logs={clk['log_lines_count']} (next={clk['log_next_cursor']}) | "
              f"flash={clk['storage_used_bytes']}/{clk['storage_total_bytes']} B")
        if clk["deviations"]:
            print("    Deviations vs 1.3.0 docs:")
            for note in clk["deviations"]:
                print(f"      - {note}")
        else:
            print("    Deviations vs 1.3.0 docs: none")

    gh = report.get("github_releases")
    if gh:
        print("\n[3] GitHub Releases (Blueforcer/awtrix-ng)")
        if not gh.get("ok"):
            print(f"  Error: {gh.get('error')}")
        else:
            print(f"  Latest: {gh['latest_tag']} (published {gh['published_at']})")
            print(f"  Recent: {', '.join(gh['recent_tags'])}")
            for board, info in gh["boards"].items():
                size_mb = f"{info['size_bytes'] / (1024 * 1024):.2f} MiB" if info.get("size_bytes") else "missing"
                print(f"    - {board:16} -> {info['ota_asset']} ({size_mb}, POST /update: {info['ota_via_post_update']})")

    print(f"\nFixtures written to: {report['output_dir']}")
    print("=" * 72)


def build_arg_parser() -> argparse.ArgumentParser:
    """Create CLI argument parser."""
    default_out = Path(__file__).resolve().parent.parent / "tests" / "fixtures"
    parser = argparse.ArgumentParser(
        description="Read-only Phase 0 spike for AWTRIX NG clocks.",
    )
    parser.add_argument(
        "--hosts",
        action="append",
        default=[],
        help="Comma-separated clock IPs (or ip:port), e.g. --hosts 192.168.99.157,192.168.99.158,192.168.99.159",
    )
    parser.add_argument(
        "--no-discovery",
        action="store_true",
        help="Skip mDNS/UDP/MQTT discovery and inspect only --hosts.",
    )
    parser.add_argument(
        "--broadcast",
        default=DEFAULT_BROADCAST,
        help=f"UDP broadcast address for FIND_AWTRIXNG (default: {DEFAULT_BROADCAST}).",
    )
    parser.add_argument(
        "--mqtt-host",
        default=DEFAULT_MQTT_HOST,
        help=f"MQTT broker host (default: {DEFAULT_MQTT_HOST}).",
    )
    parser.add_argument(
        "--mqtt-port",
        type=int,
        default=DEFAULT_MQTT_PORT,
        help=f"MQTT broker port (default: {DEFAULT_MQTT_PORT}).",
    )
    parser.add_argument(
        "--mqtt-anonymous",
        action="store_true",
        help="Connect to MQTT without AWTRIX_MQTT_USER/AWTRIX_MQTT_PASS.",
    )
    parser.add_argument(
        "--discovery-wait",
        type=float,
        default=3.0,
        help="Seconds to wait per discovery method (default: 3.0).",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=5.0,
        help="HTTP request timeout in seconds (default: 5.0).",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=default_out,
        help=f"Fixture output directory (default: {default_out}).",
    )
    parser.add_argument(
        "--skip-github",
        action="store_true",
        help="Skip fetching Blueforcer/awtrix-ng releases from GitHub.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Run Phase 0 read-only spike."""
    args = build_arg_parser().parse_args(argv)
    args.out.mkdir(parents=True, exist_ok=True)

    mdns_hosts: list[DiscoveredHost] = []
    mdns_note: str | None = "skipped (--no-discovery)"
    udp_hosts: list[DiscoveredHost] = []
    udp_note: str | None = "skipped (--no-discovery)"
    mqtt_prefixes: dict[str, dict[str, Any]] = {}
    mqtt_note: str | None = "skipped (--no-discovery)"

    if not args.no_discovery:
        mdns_hosts, mdns_note = discover_mdns(args.discovery_wait)
        udp_hosts, udp_note = discover_udp(args.broadcast, args.discovery_wait)
        mqtt_prefixes, mqtt_note = discover_mqtt(
            args.mqtt_host,
            args.mqtt_port,
            args.discovery_wait,
            allow_anonymous=args.mqtt_anonymous,
        )

    targets = merge_hosts(mdns_hosts, udp_hosts, args.hosts)

    vlan_note: str | None = None
    if not args.no_discovery and not mdns_hosts and not udp_hosts and args.hosts:
        vlan_note = (
            "mDNS und UDP-Broadcast lieferten 0 Treffer (vermutlich VLAN-Grenze). "
            "Discovery auf dem HA-Host (enp2s0.20 im VLAN 20) zu testen."
        )

    http_user = os.environ.get("AWTRIX_HTTP_USER", "")
    http_pass = os.environ.get("AWTRIX_HTTP_PASS", "")
    auth = (http_user, http_pass) if http_user else None

    clocks = [inspect_clock(host, args.out, args.timeout, auth) for host in targets]
    github_releases = None if args.skip_github else fetch_github_releases(args.timeout)

    report = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "output_dir": str(args.out),
        "discovery": {
            "mdns": {"hosts": [asdict(h) for h in mdns_hosts], "note": mdns_note},
            "udp": {
                "broadcast": args.broadcast,
                "hosts": [asdict(h) for h in udp_hosts],
                "note": udp_note,
            },
            "mqtt": {
                "broker": f"{args.mqtt_host}:{args.mqtt_port}",
                "prefixes": mqtt_prefixes,
                "note": mqtt_note,
            },
            "vlan_note": vlan_note,
        },
        "clocks": clocks,
        "github_releases": github_releases,
    }

    (args.out / "spike_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print_report(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
