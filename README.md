# AWTRIX Fleet

Home-Assistant-Integration, um mehrere [AWTRIX NG](https://github.com/Blueforcer/awtrix-ng)-Uhren (Ulanzi TC001, TC002, DIY) als Flotte zu verwalten und einsteigerfreundlich mit Inhalten und Notifications zu bespielen. Sie bringt ein eigenes Panel in der Seitenleiste mit.

> **Status:** in Planung. Phase 0 (Spike) steht an.
> **Inoffiziell:** nicht mit Blueforcer bzw. dem AWTRIX-Projekt verbunden.

## Was es werden soll

- **Flotte:** Uhren automatisch finden, per Assistent einrichten (Name, MQTT-Prefix, Zugangsdaten), aus der MQTT-Integration lösen, als eigene Geräte in HA führen
- **Pflege:** Firmware-Updates als `update`-Entities, Logs der Uhren in HA, Settings-Profile
- **Inhalte:** Entität wählen → Aussehen, Icon, Dauer, Ziel-Uhren; Ablaufplan pro Uhr; Zeitplan „was läuft wann wo“
- **Notifications:** Auslöser per Zustand, Schwelle oder bestehender Automation; Text mit verschiebbaren Bausteinen statt Jinja; Verlauf
- **Bestand:** vorhandene AWTRIX-Automationen erkennen, anzeigen und auf Wunsch migrieren

## Für Coding-Agenten

Start: [`AGENTS.md`](AGENTS.md) → [`docs/PROMPT.md`](docs/PROMPT.md). UI-Entwurf: [`docs/ui/`](docs/ui/).

## Danksagung

[Awtrix Studio](https://github.com/3615nulsi/ha-awtrix-studio) (MIT) dient als Referenz. Übernommener Code ist im Datei-Header und in `NOTICE` gekennzeichnet.

## Lizenz

Noch offen (Repo vorerst privat).
