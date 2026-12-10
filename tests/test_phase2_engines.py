"""Comprehensive Phase 2 tests: Feeds, Notifications, Indicators, Icons, Migration, Services, Timeline."""

from __future__ import annotations

import base64
import io
from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from PIL import Image
import pytest

from custom_components.awtrix_fleet.const import DOMAIN
from custom_components.awtrix_fleet.icons import convert_image_to_8x8_gif
from custom_components.awtrix_fleet.notifications import summarize_behavior, tokens_to_jinja
from custom_components.awtrix_fleet.targeting import resolve_dynamic_color

from .conftest import make_clock_subentry_data, make_fleet_entry


def _make_png_bytes(color: tuple[int, int, int] = (255, 0, 0)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color).save(buf, format="PNG")
    return buf.getvalue()


def _make_animated_gif_bytes() -> bytes:
    buf = io.BytesIO()
    f1 = Image.new("RGB", (16, 16), (255, 0, 0))
    f2 = Image.new("RGB", (16, 16), (0, 255, 0))
    f1.save(buf, format="GIF", save_all=True, append_images=[f2], duration=[120, 120], loop=0)
    return buf.getvalue()


def test_dynamic_color_gradient_and_thresholds() -> None:
    steps = [
        {"value": 10, "color": "#0000FF"},
        {"value": 20, "color": "#00FF00"},
        {"value": 30, "color": "#FF0000"},
    ]
    assert resolve_dynamic_color(
        color_mode="gradient", fixed_color="#FFFFFF", color_steps=steps, numeric_value=15.0
    ) == "#008080"
    assert resolve_dynamic_color(
        color_mode="thresholds", fixed_color="#FFFFFF", color_steps=steps, numeric_value=25.0
    ) == "#00FF00"
    assert resolve_dynamic_color(
        color_mode="fixed", fixed_color="#123456", color_steps=steps, numeric_value=25.0
    ) == "#123456"


def test_pillow_8x8_conversion_preserves_animation() -> None:
    static_gif, anim_static = convert_image_to_8x8_gif(_make_png_bytes())
    assert not anim_static
    with Image.open(io.BytesIO(static_gif)) as img:
        assert img.format == "GIF"
        assert img.size == (8, 8)

    anim_gif, anim_flag = convert_image_to_8x8_gif(_make_animated_gif_bytes())
    assert anim_flag
    with Image.open(io.BytesIO(anim_gif)) as img:
        assert img.format == "GIF"
        assert img.size == (8, 8)
        assert getattr(img, "n_frames", 1) == 2


def test_notification_summary_and_jinja_export() -> None:
    notif = {
        "name": "Tür offen",
        "trigger": {"type": "state", "entity_id": "binary_sensor.tuer", "to_state": "on"},
        "tokens": [
            {"type": "text", "value": "Tür seit "},
            {"type": "chip", "chip": "duration"},
            {"type": "text", "value": " offen ("},
            {"type": "chip", "chip": "time"},
            {"type": "text", "value": ")"},
        ],
        "behavior": {
            "display_mode": "once",
            "duration_s": 20,
            "repeat_mode": "interval",
            "repeat_interval_min": 10,
            "repeat_max_count": 3,
            "dismiss_mode": "on_state_change",
            "dismiss_state": "off",
        },
    }
    summary_de = summarize_behavior(notif, "de")
    assert "20 s" in summary_de
    assert "alle 10 min" in summary_de
    assert "höchstens 3×" in summary_de
    assert "off" in summary_de

    summary_en = summarize_behavior(notif, "en")
    assert "20 s" in summary_en
    assert "every 10 min" in summary_en

    jinja = tokens_to_jinja(notif)
    assert "relative_time(states['binary_sensor.tuer'].last_changed)" in jinja
    assert "now().strftime('%H:%M')" in jinja


@pytest.mark.asyncio
async def test_feed_engine_lifecycle_sleep_mode_and_resync(
    hass: HomeAssistant, patch_mqtt
) -> None:
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)
    hass.states.async_set("sensor.bu_temp", "23.45", {"unit_of_measurement": "°C"})
    hass.states.async_set("input_boolean.schlafmodus", "off")

    published: list[tuple[str, str]] = []

    async def _fake_publish(_hass, topic, payload, qos=0, retain=False):
        published.append((topic, payload))

    with (
        patch("homeassistant.components.mqtt.async_publish", side_effect=_fake_publish),
        patch(
            "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
            new_callable=AsyncMock,
        ),
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        manager = hass.data[DOMAIN]["manager"]

        saved = await manager.feeds.async_save_feed(
            {
                "name": "Büro Temperatur",
                "app_name": "buero_temp",
                "entity_id": "sensor.bu_temp",
                "text_pattern": "{value}°",
                "decimals": 1,
                "color_mode": "fixed",
                "text_color": "#38BDF8",
                "icon": "2422",
                "duration_s": 8,
                "hide_in_sleep_mode": True,
                "targets": {"mode": "all", "uids": [], "area_ids": []},
            }
        )
        assert saved["app_name"] == "buero_temp"
        assert any(t == "bu-awtrix/cmd/apps/pushed/buero_temp" and "23.4°" in p for t, p in published)

        # Pause today removes app from clock
        published.clear()
        await manager.feeds.async_pause_feed_today(saved["id"], resume=False)
        assert any(t == "bu-awtrix/cmd/apps/pushed/buero_temp" and p == "" for t, p in published)

        # Resume & resync after clock reboot
        await manager.feeds.async_pause_feed_today(saved["id"], resume=True)
        published.clear()
        resynced = await manager.feeds.async_resync_clock("e8db841e8148")
        assert resynced == 1
        assert any(t == "bu-awtrix/cmd/apps/pushed/buero_temp" and "23.4°" in p for t, p in published)

        # Sleep mode hides feed
        hass.states.async_set("input_boolean.schlafmodus", "on")
        rendered = manager.feeds.render_feed(saved)
        assert rendered["visible"] is False
        assert rendered["reason"] == "sleep_mode"

        await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.asyncio
async def test_notification_engine_tokens_sleep_and_service(
    hass: HomeAssistant, patch_mqtt
) -> None:
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)
    hass.states.async_set("binary_sensor.tuer", "on", {"friendly_name": "Wohnungstür"})
    hass.states.async_set("input_boolean.schlafmodus", "off")

    published: list[tuple[str, str]] = []

    async def _fake_publish(_hass, topic, payload, qos=0, retain=False):
        published.append((topic, payload))

    with (
        patch("homeassistant.components.mqtt.async_publish", side_effect=_fake_publish),
        patch(
            "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
            new_callable=AsyncMock,
        ),
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        manager = hass.data[DOMAIN]["manager"]

        saved = await manager.notifications.async_save_notification(
            {
                "name": "Tür offen",
                "slug": "tuer-offen",
                "trigger": {"type": "action_only", "entity_id": "binary_sensor.tuer"},
                "tokens": [
                    {"type": "chip", "chip": "name"},
                    {"type": "text", "value": " ist "},
                    {"type": "chip", "chip": "state"},
                ],
                "color": "#F59E0B",
                "quiet": {"cooldown_s": 0, "sleep_behavior": "indicator_only", "sleep_indicator_id": 2},
            }
        )

        # Call via HA service awtrix_fleet.notify
        await hass.services.async_call(
            DOMAIN,
            "notify",
            {"notification_id": saved["slug"]},
            blocking=True,
        )
        assert any(t == "bu-awtrix/cmd/notify" and "Wohnungstür ist on" in p for t, p in published)

        # Verify SQLite delivery history recorded
        hist, total = await manager.storage.database.async_query_deliveries(
            item_type="notification", item_id=saved["id"]
        )
        assert total == 1
        assert hist[0]["status"] == "sent"
        assert hist[0]["rendered_text"] == "Wohnungstür ist on"

        # Sleep mode -> indicator_only instead of full notify
        published.clear()
        hass.states.async_set("input_boolean.schlafmodus", "on")
        res = await manager.notifications.async_fire_notification(saved)
        assert res["status"] == "suppressed"
        assert res["reason"] == "sleep_mode_indicator_only"
        assert any(t == "bu-awtrix/cmd/indicators/2" for t, _ in published)

        # Targeted dismiss
        published.clear()
        await manager.notifications.async_dismiss_notification(saved)
        assert any(t == "bu-awtrix/cmd/notify/dismiss/tuer-offen" for t, _ in published)

        await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.asyncio
async def test_icons_migration_and_phase2_websockets(
    hass: HomeAssistant, hass_ws_client, patch_mqtt
) -> None:
    await async_setup_component(hass, "websocket_api", {})
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)

    # Mock automation.turn_off / turn_on services for migration apply/undo
    toggled: list[tuple[str, str]] = []

    async def _fake_turn_off(call):
        toggled.append(("off", str(call.data.get("entity_id"))))

    async def _fake_turn_on(call):
        toggled.append(("on", str(call.data.get("entity_id"))))

    hass.services.async_register("automation", "turn_off", _fake_turn_off)
    hass.services.async_register("automation", "turn_on", _fake_turn_on)

    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()

        client = await hass_ws_client(hass)

        # 1. Upload custom icon via WS -> 8x8 GIF + SQLite
        b64_png = base64.b64encode(_make_png_bytes((0, 200, 255))).decode("ascii")
        await client.send_json(
            {
                "id": 1,
                "type": "awtrix_fleet/icons/upload",
                "icon_id": "test_temp",
                "alias": "Thermometer",
                "data_base64": f"data:image/png;base64,{b64_png}",
            }
        )
        up_res = await client.receive_json()
        assert up_res["success"] is True
        assert up_res["result"]["icon"]["icon_id"] == "test_temp"
        assert up_res["result"]["icon"]["sha256"]

        # 2. List icons via WS
        await client.send_json({"id": 2, "type": "awtrix_fleet/icons/list"})
        list_res = await client.receive_json()
        assert list_res["success"] is True
        assert list_res["result"]["total"] == 1

        # 3. Migration apply + 14-day undo via WS
        await client.send_json(
            {
                "id": 3,
                "type": "awtrix_fleet/migration/apply",
                "automation_entity_id": "automation.bu_temp_old",
                "target_kind": "feed",
                "proposal": {"name": "BU Temp", "app_name": "bu_temp", "entity_id": "sensor.bu_t"},
            }
        )
        mig_res = await client.receive_json()
        assert mig_res["success"] is True
        mig_id = mig_res["result"]["migration"]["id"]
        assert ("off", "automation.bu_temp_old") in toggled

        await client.send_json(
            {"id": 4, "type": "awtrix_fleet/migration/undo", "migration_id": mig_id}
        )
        undo_res = await client.receive_json()
        assert undo_res["success"] is True
        assert ("on", "automation.bu_temp_old") in toggled

        # 4. Timeline WS
        await client.send_json({"id": 5, "type": "awtrix_fleet/timeline/get"})
        tl_res = await client.receive_json()
        assert tl_res["success"] is True
        assert len(tl_res["result"]["lanes"]) == 1

        await hass.config_entries.async_unload(entry.entry_id)


@pytest.mark.asyncio
async def test_discovery_deduplicates_managed_host_hostname_and_stale_prefix(
    hass: HomeAssistant, patch_mqtt
) -> None:
    """Managed clocks with auth must never re-appear via Zeroconf host/hostname or stale MQTT prefixes."""
    entry = make_fleet_entry(
        subentries=[
            make_clock_subentry_data(
                uid="e8db841e8148", host="192.168.99.157", room_code="bu", mqtt_prefix="bu-awtrix"
            )
        ]
    )
    entry.add_to_hass(hass)

    with patch(
        "custom_components.awtrix_fleet.coordinator.FleetManager.async_refresh_firmware_releases",
        new_callable=AsyncMock,
    ):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        manager = hass.data[DOMAIN]["manager"]

        # 1. Zeroconf advertises bu-awtrix.local on 192.168.99.157 without uid -> must be ignored!
        res = await manager.discovery.async_register_host(
            "192.168.99.157", 80, source="zeroconf", hostname="bu-awtrix.local"
        )
        assert res is None
        assert manager.discovery.inbox == []

        # 2. Stale retained MQTT prefix BU_AWTRIX arrives, then its device payload shows managed uid -> pruned!
        class _Msg:
            def __init__(self, topic: str, payload: str) -> None:
                self.topic = topic
                self.payload = payload

        manager.discovery._handle_mqtt_prefix(_Msg("BU_AWTRIX/state/prefix", "BU_AWTRIX"))
        assert len(manager.discovery.inbox) == 1
        manager.discovery._handle_mqtt_device(
            _Msg("BU_AWTRIX/state/device", '{"uid":"e8db841e8148","ipAddress":"192.168.99.157"}')
        )
        assert manager.discovery.inbox == []

        await hass.config_entries.async_unload(entry.entry_id)
