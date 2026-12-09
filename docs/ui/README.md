# UI-Entwurf

Mockups aus der Konzeptphase (09.12.2026). Sie sind eine **Gestaltungsreferenz**, keine Vorgabe aufs Pixel. Verbindlich sind die UI-Anforderungen in [`../PROMPT.md`](../PROMPT.md).

| Ansicht | Screenshot | Quelle |
|---|---|---|
| Feed-Editor (Inhalt anlegen, inkl. Ablaufplan pro Uhr) | [feed-editor.png](feed-editor.png) | [source/Main.dc.html](source/Main.dc.html) |
| Zeitplan („was läuft wann wo“, Klick → Herkunft) | [zeitplan.png](zeitplan.png) | [source/Zeitplan.dc.html](source/Zeitplan.dc.html) |
| Notification-Editor (Bausteine statt Jinja, Dauer/Wiederholen/Verschwinden, Verlauf) | [notification-editor.png](notification-editor.png) | [source/Notification.dc.html](source/Notification.dc.html) |

Hinweise:
- Die `.dc.html`-Dateien sind Prototypen für einen Design-Viewer und laufen nicht eigenständig im Browser. Sie zeigen aber Struktur, Texte, Zustände und Interaktionslogik (im `<script>`-Block).
- Die Menüpunkte in der Navigation unterscheiden sich zwischen den Entwürfen. Gültig ist: **Uhren · Inhalte · Notifications · Zeitplan · Icons · Einstellungen**.
- Farben im Entwurf entsprechen einem dunklen HA-Theme. Die Integration folgt dem aktiven HA-Theme (hell/dunkel) über HAs CSS-Variablen.
- Alle Werte, Zeiten und Verläufe sind Beispieldaten.
