"""Sidebar panel registration for AWTRIX Fleet (admin-only panel_custom)."""

from __future__ import annotations

import logging
from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import (
    DOMAIN,
    PANEL_COMPONENT_NAME,
    PANEL_ICON,
    PANEL_STATIC_URL,
    PANEL_TITLE,
    PANEL_URL_PATH,
)

_LOGGER = logging.getLogger(__name__)


async def async_register_panel(hass: HomeAssistant) -> None:
    """Register static frontend bundle and admin-only sidebar panel."""
    dist_dir = Path(__file__).parent / "frontend" / "dist"
    if not dist_dir.is_dir():
        _LOGGER.warning("AWTRIX Fleet panel dist directory missing: %s", dist_dir)
        return

    if not hass.data.get(DOMAIN, {}).get("panel_static_registered"):
        await hass.http.async_register_static_paths(
            [
                StaticPathConfig(
                    PANEL_STATIC_URL,
                    str(dist_dir),
                    cache_headers=False,
                )
            ]
        )
        hass.data.setdefault(DOMAIN, {})["panel_static_registered"] = True

    await panel_custom.async_register_panel(
        hass,
        webcomponent_name=PANEL_COMPONENT_NAME,
        frontend_url_path=PANEL_URL_PATH,
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=f"{PANEL_STATIC_URL}/awtrix-fleet-panel.js",
        require_admin=True,
        embed_iframe=False,
    )


def async_unregister_panel(hass: HomeAssistant) -> None:
    """Remove the AWTRIX Fleet sidebar panel on entry unload."""
    frontend.async_remove_panel(hass, PANEL_URL_PATH)
