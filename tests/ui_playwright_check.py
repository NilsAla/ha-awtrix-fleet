#!/usr/bin/env python3
"""Playwright visual & responsive verification of AWTRIX Fleet panel (Light/Dark x Desktop/Mobile)."""

from __future__ import annotations

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = Path(__file__).resolve().parent / "ui_screenshots"


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, _format: str, *_args: object) -> None:
        return


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    handler = partial(_QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    viewports = [
        ("desktop", {"width": 1280, "height": 900}),
        ("mobile", {"width": 390, "height": 844}),
    ]
    themes = ["dark", "light"]
    errors: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for theme in themes:
                for vp_name, vp in viewports:
                    context = browser.new_context(viewport=vp)
                    page = context.new_page()
                    page.on(
                        "pageerror",
                        lambda exc, th=theme, vp_n=vp_name: errors.append(f"{th}/{vp_n}: {exc}"),
                    )
                    page.on(
                        "console",
                        lambda msg, th=theme, vp_n=vp_name: errors.append(
                            f"{th}/{vp_n} console.error: {msg.text}"
                        )
                        if msg.type == "error"
                        else None,
                    )

                    url = f"http://127.0.0.1:{port}/frontend/preview.html?theme={theme}&lang=de"
                    page.goto(url, wait_until="networkidle")
                    page.wait_for_timeout(300)

                    # Check no horizontal overflow on mobile
                    if vp_name == "mobile":
                        overflow = page.evaluate(
                            "document.documentElement.scrollWidth - document.documentElement.clientWidth"
                        )
                        if overflow > 4:
                            errors.append(f"{theme}/mobile horizontal overflow: {overflow}px")

                    # 1. Clocks Overview
                    page.screenshot(path=str(OUT_DIR / f"01_clocks_{theme}_{vp_name}.png"), full_page=True)

                    # 2. Clock Detail (BU clock with firmware warning, source attribution, logs)
                    page.locator("awtrix-fleet-panel").get_by_role("button", name="Details öffnen →").first.click()
                    page.wait_for_timeout(300)
                    page.screenshot(path=str(OUT_DIR / f"02_detail_{theme}_{vp_name}.png"), full_page=True)

                    # 3. Inhalte / Bestandsaufnahme
                    page.locator("awtrix-fleet-panel").get_by_role("button", name="Inhalte").click()
                    page.wait_for_timeout(300)
                    page.screenshot(path=str(OUT_DIR / f"03_inventory_{theme}_{vp_name}.png"), full_page=True)

                    # 4. Einstellungen
                    page.locator("awtrix-fleet-panel").get_by_role("button", name="Einstellungen").click()
                    page.wait_for_timeout(250)
                    page.screenshot(path=str(OUT_DIR / f"04_settings_{theme}_{vp_name}.png"), full_page=True)

                    context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    if errors:
        print("PLAYWRIGHT ERRORS:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    pngs = sorted(OUT_DIR.glob("*.png"))
    print(f"Playwright check OK: captured {len(pngs)} screenshots (Light/Dark x Desktop/Mobile).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
