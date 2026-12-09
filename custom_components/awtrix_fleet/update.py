"""Update platform for AWTRIX Fleet (GitHub releases + OTA POST /update)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.update import (
    UpdateDeviceClass,
    UpdateEntity,
    UpdateEntityFeature,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, GITHUB_RELEASES_URL, SIGNAL_FLEET_UPDATED
from .coordinator import FleetManager, resolve_ota_asset_name
from .entity import AwtrixFleetEntity
from .models import parse_semver


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Set up AWTRIX Fleet firmware update entities."""
    manager: FleetManager = hass.data[DOMAIN]["manager"]
    known: set[str] = set()

    @callback
    def _add_new_clocks() -> None:
        for uid, clock in list(manager.clocks.items()):
            if uid in known:
                continue
            known.add(uid)
            async_add_entities(
                [AwtrixFirmwareUpdateEntity(manager, uid)],
                config_subentry_id=clock.subentry_id,
            )

    _add_new_clocks()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_FLEET_UPDATED, _add_new_clocks))


class AwtrixFirmwareUpdateEntity(AwtrixFleetEntity, UpdateEntity):
    """Firmware update entity backed by Blueforcer/awtrix-ng GitHub Releases and POST /update."""

    _attr_device_class = UpdateDeviceClass.FIRMWARE
    _attr_title = "AWTRIX NG Firmware"
    _attr_translation_key = "firmware"

    def __init__(self, manager: FleetManager, uid: str) -> None:
        super().__init__(
            manager,
            uid,
            unique_suffix="firmware_update",
            object_id_suffix="firmware",
            entity_domain="update",
        )

    @property
    def installed_version(self) -> str | None:
        return self.clock_state.version

    @property
    def latest_version(self) -> str | None:
        if self._manager.latest_release is not None:
            return self._manager.latest_release.version
        return self.installed_version

    @property
    def release_url(self) -> str:
        if self._manager.latest_release and self._manager.latest_release.html_url:
            return self._manager.latest_release.html_url
        return GITHUB_RELEASES_URL

    @property
    def supported_features(self) -> UpdateEntityFeature:
        features = UpdateEntityFeature.RELEASE_NOTES
        release = self._manager.latest_release
        asset = resolve_ota_asset_name(self.clock_state)
        if release is not None and asset is not None and asset in release.assets:
            features |= UpdateEntityFeature.INSTALL
        return features

    async def async_release_notes(self) -> str | None:
        release = self._manager.latest_release
        if release is None:
            return None

        sections: list[str] = []
        installed = self.installed_version
        if installed and parse_semver(installed) < (1, 2, 2) and parse_semver(release.version) >= (1, 2, 2):
            sections.append(
                "> **Achtung (Breaking Change ab 1.2.2):** Alte Lautstärke-Einstellungen "
                "(`soundEnabled`/`buzzerVolume`) werden nicht übernommen – `volume` startet nach "
                "dem Update bei **60**. Stummgeschaltete Uhren danach wieder auf `volume: 0` setzen."
            )
        elif release.has_breaking_changes and release.breaking_summary:
            sections.append(f"> **Hinweis auf Breaking Changes:** {release.breaking_summary}")

        if release.release_notes:
            sections.append(release.release_notes)
        return "\n\n".join(sections) if sections else None

    async def async_install(
        self, version: str | None, backup: bool, **kwargs: Any
    ) -> None:
        """Install firmware OTA via POST /update and verify the new version after reboot."""
        await self._manager.async_install_firmware(self._uid, target_version=version)
