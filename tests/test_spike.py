"""Unit tests for scripts/spike.py (Phase 0 read-only spike)."""

from __future__ import annotations

from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import spike  # noqa: E402


class _MockAwtrixHandler(BaseHTTPRequestHandler):
    """Mock AWTRIX NG 1.1.2 clock HTTP API."""

    routes: dict[str, tuple[int, bytes]] = {
        "/api/v1/device": (
            200,
            json.dumps(
                {
                    "version": "1.1.2",
                    "uid": "E8DB841E8148",
                    "boardType": "awtrixng",
                    "ipAddress": "127.0.0.1",
                    "hostname": "bu-awtrix",
                    "currentApp": "Growtent-temp",
                }
            ).encode("utf-8"),
        ),
        "/api/v1/settings": (
            200,
            json.dumps({"brightness": 80, "soundEnabled": False, "buzzerVolume": 0}).encode("utf-8"),
        ),
        "/api/v1/system": (
            200,
            json.dumps(
                {
                    "hostname": "bu-awtrix",
                    "authEnabled": False,
                    "mqttEnabled": True,
                    "mqttHost": "192.168.42.10",
                    "mqttPort": 1883,
                    "mqttPrefix": "BU_AWTRIX",
                    "haDiscovery": True,
                    "mqttPass": "should-never-leak",
                }
            ).encode("utf-8"),
        ),
        "/api/v1/capabilities": (
            200,
            json.dumps(
                {
                    "effects": ["Matrix"],
                    "transitions": ["Slide"],
                    "audio": {"buzzer": True, "mp3": False},
                }
            ).encode("utf-8"),
        ),
        "/api/v1/apps": (
            200,
            json.dumps([{"name": "Time", "enabled": True}, {"name": "Growtent-temp", "enabled": True}]).encode("utf-8"),
        ),
        "/api/v1/logs?after=0": (
            200,
            b'{"next": 2, "lines": ["12:00:00 boot ok", "12:00:01 cut utf8 \xff end"]}',
        ),
        "/api/v1/files?dir=/ICONS": (
            200,
            json.dumps(
                {
                    "files": [{"name": "5453.gif", "size": 128}],
                    "usedBytes": 128,
                    "totalBytes": 1048576,
                }
            ).encode("utf-8"),
        ),
    }

    def do_GET(self) -> None:  # noqa: N802
        if self.path in self.routes:
            status, body = self.routes[self.path]
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, _format: str, *_args: object) -> None:
        return


class SpikeTests(unittest.TestCase):
    """Verify read-only inspection, secret redaction, and doc-deviation checks."""

    def test_redact_secrets(self) -> None:
        raw = {
            "mqttHost": "192.168.42.10",
            "mqttPass": "supersecret",
            "wifiPass": "",
            "nested": {"authPass": "pw123", "scriptHostKey": "key123", "safe": "ok"},
        }
        cleaned = spike.redact_secrets(raw)
        self.assertEqual(cleaned["mqttHost"], "192.168.42.10")
        self.assertEqual(cleaned["mqttPass"], "<REDACTED>")
        self.assertEqual(cleaned["wifiPass"], "")
        self.assertEqual(cleaned["nested"]["authPass"], "<REDACTED>")
        self.assertEqual(cleaned["nested"]["scriptHostKey"], "<REDACTED>")
        self.assertEqual(cleaned["nested"]["safe"], "ok")

    def test_parse_host_spec(self) -> None:
        self.assertEqual(spike.parse_host_spec("192.168.99.157"), ("192.168.99.157", 80))
        self.assertEqual(spike.parse_host_spec("http://192.168.99.157:8080/"), ("192.168.99.157", 8080))

    def test_inspect_mock_clock_end_to_end(self) -> None:
        try:
            import pytest_socket  # type: ignore[import-not-found]
            pytest_socket.enable_socket()
        except ImportError:
            pass
        server = HTTPServer(("127.0.0.1", 0), _MockAwtrixHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                out_dir = Path(tmp)
                rc = spike.main(
                    [
                        "--no-discovery",
                        "--skip-github",
                        "--hosts",
                        f"127.0.0.1:{port}",
                        "--out",
                        str(out_dir),
                    ]
                )
                self.assertEqual(rc, 0)

                uid_dir = out_dir / "e8db841e8148"
                self.assertTrue(uid_dir.is_dir())
                for fname in (
                    "device.json",
                    "settings.json",
                    "system.json",
                    "capabilities.json",
                    "apps.json",
                    "logs.json",
                    "files_icons.json",
                    "_meta.json",
                ):
                    self.assertTrue((uid_dir / fname).is_file(), f"Missing {fname}")

                system_data = json.loads((uid_dir / "system.json").read_text(encoding="utf-8"))
                self.assertEqual(system_data["mqttPass"], "<REDACTED>")

                meta = json.loads((uid_dir / "_meta.json").read_text(encoding="utf-8"))
                self.assertEqual(meta["version"], "1.1.2")
                self.assertEqual(meta["icons_count"], 1)
                self.assertEqual(meta["log_lines_count"], 2)
                self.assertTrue(meta["endpoints"]["logs"]["utf8_invalid"])
                dev_text = "\n".join(meta["deviations"])
                self.assertIn("updateImage", dev_text)
                self.assertIn("buzzer", dev_text)
                self.assertIn("soundEnabled", dev_text)
                self.assertIn("invalid UTF-8", dev_text)
                self.assertIn("mqttPass", dev_text)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
