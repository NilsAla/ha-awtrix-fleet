"""Config Flow, Options Flow, and Clock Subentry Flow for AWTRIX Fleet."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryFlow,
    OptionsFlow,
    SubentryFlowResult,
)
from homeassistant.core import callback
from homeassistant.helpers import selector
import voluptuous as vol

from .const import (
    CONF_AREA_ID,
    CONF_AUTH_ENABLED,
    CONF_AUTH_PASS,
    CONF_AUTH_USER,
    CONF_DEVICE_NAME,
    CONF_EXPERT_MODE,
    CONF_HOST,
    CONF_HOSTNAME,
    CONF_LOG_RETENTION_DAYS,
    CONF_MQTT_HOST,
    CONF_MQTT_PASS,
    CONF_MQTT_PORT,
    CONF_MQTT_PREFIX,
    CONF_MQTT_USER,
    CONF_PORT,
    CONF_POSITION,
    CONF_ROOM_CODE,
    CONF_UDP_BROADCAST,
    CONF_UID,
    DEFAULT_HTTP_PORT,
    DEFAULT_LOG_RETENTION_DAYS,
    DEFAULT_MQTT_PORT,
    DEFAULT_UDP_BROADCAST,
    DOMAIN,
    NAME,
    SUBENTRY_TYPE_CLOCK,
)
from .wizard import normalize_slug


class AwtrixFleetConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the single config entry for AWTRIX Fleet."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Create the single 'AWTRIX Fleet' hub entry."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")

        if user_input is not None:
            return self.async_create_entry(
                title=NAME,
                data={},
                options={
                    CONF_MQTT_HOST: user_input.get(CONF_MQTT_HOST, ""),
                    CONF_MQTT_PORT: int(user_input.get(CONF_MQTT_PORT, DEFAULT_MQTT_PORT)),
                    CONF_MQTT_USER: user_input.get(CONF_MQTT_USER, ""),
                    CONF_MQTT_PASS: user_input.get(CONF_MQTT_PASS, ""),
                    CONF_LOG_RETENTION_DAYS: int(
                        user_input.get(CONF_LOG_RETENTION_DAYS, DEFAULT_LOG_RETENTION_DAYS)
                    ),
                    CONF_UDP_BROADCAST: user_input.get(CONF_UDP_BROADCAST, DEFAULT_UDP_BROADCAST),
                    CONF_EXPERT_MODE: False,
                },
            )

        schema = vol.Schema(
            {
                vol.Optional(CONF_MQTT_HOST, default=""): str,
                vol.Optional(CONF_MQTT_PORT, default=DEFAULT_MQTT_PORT): vol.All(
                    vol.Coerce(int), vol.Range(min=1, max=65535)
                ),
                vol.Optional(CONF_MQTT_USER, default=""): str,
                vol.Optional(CONF_MQTT_PASS, default=""): selector.TextSelector(
                    selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
                ),
                vol.Optional(
                    CONF_LOG_RETENTION_DAYS, default=DEFAULT_LOG_RETENTION_DAYS
                ): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
                vol.Optional(CONF_UDP_BROADCAST, default=DEFAULT_UDP_BROADCAST): str,
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema)

    async def async_step_zeroconf(self, discovery_info: Any) -> ConfigFlowResult:
        """Handle Zeroconf _awtrixng._tcp discovery.

        If AWTRIX Fleet is already installed, forward the discovered clock into the
        Panel Inbox + HA notification and abort the duplicate entry flow.
        """
        host = str(getattr(discovery_info, "host", "") or "")
        port = int(getattr(discovery_info, "port", DEFAULT_HTTP_PORT) or DEFAULT_HTTP_PORT)
        hostname = str(getattr(discovery_info, "hostname", "") or "").rstrip(".")

        manager = self.hass.data.get(DOMAIN, {}).get("manager")
        if manager is not None:
            if host:
                self.hass.async_create_task(
                    manager.discovery.async_register_host(
                        host, port, source="zeroconf", hostname=hostname or None
                    )
                )
            return self.async_abort(reason="already_configured")

        if self._async_current_entries():
            return self.async_abort(reason="already_configured")

        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        self.context["title_placeholders"] = {"name": hostname or host or NAME}
        return await self.async_step_zeroconf_confirm()

    async def async_step_zeroconf_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm initial setup of AWTRIX Fleet when discovered via Zeroconf."""
        if user_input is not None:
            return self.async_create_entry(
                title=NAME,
                data={},
                options={
                    CONF_MQTT_HOST: "",
                    CONF_MQTT_PORT: DEFAULT_MQTT_PORT,
                    CONF_MQTT_USER: "",
                    CONF_MQTT_PASS: "",
                    CONF_LOG_RETENTION_DAYS: DEFAULT_LOG_RETENTION_DAYS,
                    CONF_UDP_BROADCAST: DEFAULT_UDP_BROADCAST,
                    CONF_EXPERT_MODE: False,
                },
            )
        return self.async_show_form(step_id="zeroconf_confirm")

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options flow handler."""
        return AwtrixFleetOptionsFlow()

    @classmethod
    @callback
    def async_get_supported_subentry_types(
        cls, config_entry: ConfigEntry
    ) -> dict[str, type[ConfigSubentryFlow]]:
        """Expose native 'clock' subentries under the single AWTRIX Fleet entry."""
        return {SUBENTRY_TYPE_CLOCK: ClockSubentryFlowHandler}


class AwtrixFleetOptionsFlow(OptionsFlow):
    """Options flow for default MQTT broker settings (new clocks), log retention, and expert mode."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if user_input is not None:
            updated = dict(self.config_entry.options)
            updated.update(user_input)
            return self.async_create_entry(title="", data=updated)

        opts = self.config_entry.options
        schema = vol.Schema(
            {
                vol.Optional(CONF_MQTT_HOST, default=opts.get(CONF_MQTT_HOST, "")): str,
                vol.Optional(
                    CONF_MQTT_PORT, default=opts.get(CONF_MQTT_PORT, DEFAULT_MQTT_PORT)
                ): vol.All(vol.Coerce(int), vol.Range(min=1, max=65535)),
                vol.Optional(CONF_MQTT_USER, default=opts.get(CONF_MQTT_USER, "")): str,
                vol.Optional(
                    CONF_MQTT_PASS, default=opts.get(CONF_MQTT_PASS, "")
                ): selector.TextSelector(
                    selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
                ),
                vol.Optional(
                    CONF_LOG_RETENTION_DAYS,
                    default=opts.get(CONF_LOG_RETENTION_DAYS, DEFAULT_LOG_RETENTION_DAYS),
                ): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
                vol.Optional(
                    CONF_UDP_BROADCAST,
                    default=opts.get(CONF_UDP_BROADCAST, DEFAULT_UDP_BROADCAST),
                ): str,
                vol.Optional(
                    CONF_EXPERT_MODE, default=opts.get(CONF_EXPERT_MODE, False)
                ): bool,
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema)


class ClockSubentryFlowHandler(ConfigSubentryFlow):
    """Add or reconfigure an individual AWTRIX NG clock subentry."""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            uid = str(user_input[CONF_UID]).strip().lower()
            prefix = normalize_slug(str(user_input[CONF_MQTT_PREFIX]))
            hostname = normalize_slug(str(user_input.get(CONF_HOSTNAME) or prefix))
            room_code = str(user_input[CONF_ROOM_CODE]).strip().lower()
            device_name = str(
                user_input.get(CONF_DEVICE_NAME) or f"{room_code.upper()} AWTRIX Ulanzi"
            )

            entry = self._get_entry()
            if any(
                sub.unique_id == uid
                for sub in entry.subentries.values()
                if sub.subentry_type == SUBENTRY_TYPE_CLOCK
            ):
                errors["base"] = "already_configured"
            else:
                return self.async_create_entry(
                    title=device_name,
                    unique_id=uid,
                    data={
                        CONF_UID: uid,
                        CONF_HOST: str(user_input[CONF_HOST]).strip(),
                        CONF_PORT: int(user_input.get(CONF_PORT, DEFAULT_HTTP_PORT)),
                        CONF_ROOM_CODE: room_code,
                        CONF_POSITION: str(user_input.get(CONF_POSITION, "")).strip(),
                        CONF_AREA_ID: user_input.get(CONF_AREA_ID),
                        CONF_DEVICE_NAME: device_name,
                        CONF_HOSTNAME: hostname,
                        CONF_MQTT_PREFIX: prefix,
                        CONF_AUTH_ENABLED: bool(user_input.get(CONF_AUTH_ENABLED, False)),
                        CONF_AUTH_USER: str(user_input.get(CONF_AUTH_USER, "")),
                        CONF_AUTH_PASS: str(user_input.get(CONF_AUTH_PASS, "")),
                    },
                )

        schema = vol.Schema(
            {
                vol.Required(CONF_UID): str,
                vol.Required(CONF_HOST): str,
                vol.Optional(CONF_PORT, default=DEFAULT_HTTP_PORT): vol.All(
                    vol.Coerce(int), vol.Range(min=1, max=65535)
                ),
                vol.Required(CONF_ROOM_CODE): str,
                vol.Optional(CONF_POSITION, default=""): str,
                vol.Optional(CONF_AREA_ID): selector.AreaSelector(),
                vol.Optional(CONF_DEVICE_NAME, default=""): str,
                vol.Required(CONF_MQTT_PREFIX): str,
                vol.Optional(CONF_HOSTNAME, default=""): str,
                vol.Optional(CONF_AUTH_ENABLED, default=False): bool,
                vol.Optional(CONF_AUTH_USER, default=""): str,
                vol.Optional(CONF_AUTH_PASS, default=""): selector.TextSelector(
                    selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD)
                ),
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)
