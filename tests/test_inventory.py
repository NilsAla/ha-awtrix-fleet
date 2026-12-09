"""Tests for the read-only Bestandsaufnahme (automations & scripts inventory scanner)."""

from __future__ import annotations

from custom_components.awtrix_fleet.inventory import analyze_raw_config


def test_inventory_detects_hardcoded_and_dynamic_and_blueprints() -> None:
    """Verify detection of hardcoded prefixes, dynamic templates, blueprints, and entities."""
    # 1. Hardcoded BU Raumklima automation
    bu_auto = {
        "id": "1787820000001",
        "alias": "BU AWTRIX – Raumklima Anzeige",
        "actions": [
            {
                "action": "mqtt.publish",
                "data": {"topic": "BU_AWTRIX/cmd/apps/pushed/buero_temp", "payload": "{}"},
            },
            {
                "action": "mqtt.publish",
                "data": {"topic": "BU_AWTRIX/cmd/apps/pushed/buero_co2", "payload": "{}"},
            },
        ],
    }
    res_bu = analyze_raw_config(
        entity_id="automation.bu_awtrix_raumklima_anzeige",
        kind="automation",
        name=bu_auto["alias"],
        enabled=True,
        last_triggered="2026-12-09T20:00:00+00:00",
        raw_config=bu_auto,
    )
    assert res_bu is not None
    assert res_bu.pushed_apps == ["buero_co2", "buero_temp"]
    assert res_bu.hardcoded_prefixes == ["BU_AWTRIX"]
    assert res_bu.target_clocks == ["BU"]
    assert res_bu.edit_url == "/config/automation/edit/1787820000001"

    # 2. Hardcoded KI Raumklima with SPACE in prefix
    ki_auto = {
        "id": "1787833713226",
        "alias": "KI AWTRIX – Raumklima Anzeige",
        "actions": [
            {
                "action": "mqtt.publish",
                "data": {"topic": "KI AWTRIX/cmd/apps/pushed/kueche_temp", "payload": "{}"},
            }
        ],
    }
    res_ki = analyze_raw_config(
        entity_id="automation.ki_awtrix_raumklima_anzeige",
        kind="automation",
        name=ki_auto["alias"],
        enabled=True,
        last_triggered=None,
        raw_config=ki_auto,
    )
    assert res_ki is not None
    assert res_ki.hardcoded_prefixes == ["KI AWTRIX"]
    assert res_ki.pushed_apps == ["kueche_temp"]

    # 3. Dynamic repeat loop over sensor.*_awtrix_mqtt_prefix (Drucker)
    drucker_auto = {
        "id": "1787828633300",
        "alias": "Drucker AWTRIX - Fortschritt & Restzeit",
        "actions": [
            {
                "repeat": {
                    "for_each": "{{ states.sensor | selectattr('entity_id','search','_awtrix_mqtt_prefix$') | map(attribute='state') | list }}",
                    "sequence": [
                        {
                            "action": "mqtt.publish",
                            "data": {"topic": "{{ repeat.item }}/cmd/apps/pushed/drucker_progress"},
                        },
                        {
                            "action": "mqtt.publish",
                            "data": {"topic": "{{ repeat.item }}/cmd/notify"},
                        },
                    ],
                }
            }
        ],
    }
    res_dr = analyze_raw_config(
        entity_id="automation.drucker_awtrix_fortschrittsanzeige",
        kind="automation",
        name=drucker_auto["alias"],
        enabled=True,
        last_triggered=None,
        raw_config=drucker_auto,
    )
    assert res_dr is not None
    assert res_dr.hardcoded_prefixes == []
    assert res_dr.target_clocks == ["all"]
    assert res_dr.pushed_apps == ["drucker_progress"]
    assert "notify" in res_dr.commands

    # 4. Known Blueprint (10der awtrix-simple)
    bp_auto = {
        "id": "bp1",
        "alias": "Awtrix Simple Wetter",
        "use_blueprint": {"path": "10der/awtrix-simple.yaml", "input": {}},
    }
    res_bp = analyze_raw_config(
        entity_id="automation.awtrix_simple_wetter",
        kind="automation",
        name=bp_auto["alias"],
        enabled=True,
        last_triggered=None,
        raw_config=bp_auto,
    )
    assert res_bp is not None
    assert res_bp.blueprint_name == "10der awtrix-simple"

    # 5. Entity reference only (WZ AWTRIX Matrix folgt Raumlicht)
    matrix_auto = {
        "id": "wz1",
        "alias": "WZ AWTRIX Matrix folgt Raumlicht",
        "actions": [{"action": "light.turn_off", "target": {"entity_id": "light.wz_awtrix_matrix"}}],
    }
    res_wz = analyze_raw_config(
        entity_id="automation.wz_awtrix_matrix_folgt_raumlicht",
        kind="automation",
        name=matrix_auto["alias"],
        enabled=True,
        last_triggered=None,
        raw_config=matrix_auto,
    )
    assert res_wz is not None
    assert res_wz.referenced_entities == ["light.wz_awtrix_matrix"]
    assert res_wz.target_clocks == ["WZ"]

    # 6. Unrelated automation returns None
    unrelated = {
        "id": "u1",
        "alias": "Flur Licht an",
        "actions": [{"action": "light.turn_on", "target": {"entity_id": "light.fl_deckenlampe"}}],
    }
    assert (
        analyze_raw_config(
            entity_id="automation.flur_licht_an",
            kind="automation",
            name="Flur Licht an",
            enabled=True,
            last_triggered=None,
            raw_config=unrelated,
        )
        is None
    )
