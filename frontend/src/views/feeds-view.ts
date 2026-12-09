import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Lang } from "../i18n";
import { sharedStyles } from "../styles";
import type {
  ClockAppItem,
  ClockSnapshot,
  FeedConfig,
  FeedTemplate,
  HomeAssistant,
  IconItem,
  IndicatorConfig,
  MigrationCandidate,
} from "../types";
import "../components/pixel-preview";

const SWATCHES = ["#FFFFFF", "#38BDF8", "#22C55E", "#F59E0B", "#EF4444", "#A855F7"];

function blankFeed(): FeedConfig {
  return {
    name: "",
    app_name: "",
    enabled: true,
    entity_id: "",
    attribute: "",
    text_pattern: "{value}°",
    decimals: 1,
    color_mode: "fixed",
    text_color: "#FFFFFF",
    color_steps: [
      { value: 18, color: "#38BDF8" },
      { value: 22, color: "#22C55E" },
      { value: 26, color: "#EF4444" },
    ],
    icon: "",
    show_progress: false,
    progress_entity_id: "",
    progress_min: 0,
    progress_max: 100,
    progress_color: "#22C55E",
    duration_s: 7,
    update_mode: "on_change",
    min_interval_s: 30,
    time_window: { enabled: false, start: "07:00", end: "23:00", days: [0, 1, 2, 3, 4, 5, 6] },
    hide_in_sleep_mode: true,
    disappear_mode: "unavailable",
    stale_minutes: 30,
    visibility_entity_id: "",
    visibility_state: "",
    targets: { mode: "all", uids: [], area_ids: [] },
  };
}

@customElement("awtrix-feeds-view")
export class AwtrixFeedsView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";
  @property({ attribute: false }) clocks: ClockSnapshot[] = [];
  @property({ type: Boolean }) expertMode = false;
  @property({ type: String }) editFeedId: string | null = null;

  @state() private _subtab: "feeds" | "indicators" | "migration" = "feeds";
  @state() private _feeds: FeedConfig[] = [];
  @state() private _templates: FeedTemplate[] = [];
  @state() private _icons: IconItem[] = [];
  @state() private _indicators: IndicatorConfig[] = [];
  @state() private _migrations: MigrationCandidate[] = [];
  @state() private _migSummary = { direct: 0, partial: 0, manual: 0, migrated: 0 };
  @state() private _loading = true;
  @state() private _editing: FeedConfig | null = null;
  @state() private _preview: FeedConfig["preview"] | null = null;
  @state() private _saving = false;
  @state() private _orderClockUid: string | null = null;
  @state() private _clockApps: ClockAppItem[] = [];
  @state() private _dragIndex: number | null = null;
  @state() private _migModal: MigrationCandidate | null = null;
  @state() private _newIndicator: IndicatorConfig | null = null;

  private _initialized = false;

  static styles = [
    sharedStyles,
    css`
      .subtabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .pill {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-text);
        cursor: pointer;
        font-weight: 500;
      }
      .pill.active {
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
      }
      .editor-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr);
        gap: 20px;
        align-items: start;
      }
      .sticky-col {
        position: sticky;
        top: 84px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .swatch {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 2px solid var(--af-border);
        cursor: pointer;
        padding: 0;
        min-height: 36px;
      }
      .swatch.active {
        border-color: var(--af-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--af-primary) 35%, transparent);
      }
      .icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
        gap: 8px;
      }
      .icon-tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 8px 6px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        cursor: pointer;
        min-height: 76px;
      }
      .icon-tile.active {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 15%, transparent);
      }
      .icon-tile img {
        width: 32px;
        height: 32px;
        image-rendering: pixelated;
        background: #0b0d10;
        border-radius: 4px;
      }
      .order-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
      }
      .order-row.highlight {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 14%, transparent);
      }
      .icon-btn {
        min-height: 36px;
        min-width: 36px;
        padding: 0 8px;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 70;
        background: rgba(0, 0, 0, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .modal-card {
        max-width: 640px;
        width: 100%;
        max-height: 90vh;
        overflow: auto;
      }
      pre.code-box {
        margin: 0;
        padding: 12px;
        border-radius: 10px;
        background: #0b0d10;
        color: #d7e5f0;
        font-size: 0.8rem;
        overflow-x: auto;
      }
      @media (max-width: 900px) {
        .editor-layout {
          grid-template-columns: 1fr;
        }
        .sticky-col {
          position: static;
        }
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadAll();
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadAll();
    }
    if (changed.has("editFeedId") && this.editFeedId && this._feeds.length) {
      const target = this._feeds.find((f) => f.id === this.editFeedId);
      if (target) this._openEditor(target);
    }
  }

  private _toast(message: string, isError = false): void {
    this.dispatchEvent(
      new CustomEvent("toast", { detail: { message, isError }, bubbles: true, composed: true })
    );
  }

  private async _loadAll(): Promise<void> {
    if (!this.hass) return;
    this._loading = true;
    try {
      const [feedsRes, indRes, iconsRes, migRes] = await Promise.all([
        this.hass.callWS<{ items: FeedConfig[]; templates: FeedTemplate[] }>({
          type: "awtrix_fleet/feeds/list",
        }),
        this.hass.callWS<{ items: IndicatorConfig[] }>({ type: "awtrix_fleet/indicators/list" }),
        this.hass.callWS<{ items: IconItem[] }>({ type: "awtrix_fleet/icons/list", limit: 60 }),
        this.hass.callWS<{
          items: MigrationCandidate[];
          summary: { direct: number; partial: number; manual: number; migrated: number };
        }>({ type: "awtrix_fleet/migration/analyze" }),
      ]);
      this._feeds = feedsRes.items;
      this._templates = feedsRes.templates;
      this._indicators = indRes.items;
      this._icons = iconsRes.items;
      this._migrations = migRes.items;
      this._migSummary = migRes.summary;
      if (this.editFeedId) {
        const target = this._feeds.find((f) => f.id === this.editFeedId);
        if (target) this._openEditor(target);
      }
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._loading = false;
    }
  }

  private _openEditor(feed: Partial<FeedConfig>): void {
    const merged: FeedConfig = {
      ...blankFeed(),
      ...feed,
      time_window: { ...blankFeed().time_window, ...(feed.time_window || {}) },
      targets: { ...blankFeed().targets, ...(feed.targets || {}) },
    };
    this._editing = merged;
    this._orderClockUid = this.clocks[0]?.uid ?? null;
    void this._refreshPreview();
    if (this._orderClockUid) void this._loadClockOrder(this._orderClockUid);
  }

  private async _refreshPreview(): Promise<void> {
    if (!this._editing || !this.hass) return;
    try {
      this._preview = await this.hass.callWS<FeedConfig["preview"]>({
        type: "awtrix_fleet/feeds/preview",
        feed: this._editing,
      });
    } catch {
      // ignore transient preview failures
    }
  }

  private async _loadClockOrder(uid: string): Promise<void> {
    this._orderClockUid = uid;
    try {
      const res = await this.hass.callWS<{ uid: string; apps: ClockAppItem[] }>({
        type: "awtrix_fleet/apps/order/get",
        uid,
      });
      this._clockApps = [...res.apps];
    } catch {
      const clk = this.clocks.find((c) => c.uid === uid);
      this._clockApps = clk ? [...clk.apps] : [];
    }
  }

  private _moveApp(from: number, to: number): void {
    if (to < 0 || to >= this._clockApps.length) return;
    const copy = [...this._clockApps];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    this._clockApps = copy;
  }

  private async _saveClockOrder(): Promise<void> {
    if (!this._orderClockUid) return;
    const order = this._clockApps
      .filter((a) => a.enabled !== false)
      .map((a) => a.name);
    const disabled = this._clockApps
      .filter((a) => a.enabled === false)
      .map((a) => a.name);
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/apps/order/set",
        uid: this._orderClockUid,
        order,
        disabled,
      });
      this._toast(
        this.lang === "de" ? "Ablaufplan auf der Uhr gespeichert" : "App rotation saved to clock"
      );
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private _updateEditing(patch: Partial<FeedConfig>): void {
    if (!this._editing) return;
    this._editing = { ...this._editing, ...patch };
    void this._refreshPreview();
  }

  private async _saveFeed(): Promise<void> {
    if (!this._editing) return;
    this._saving = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/feeds/save",
        feed: this._editing,
      });
      this._toast(this.lang === "de" ? "Inhalt gespeichert" : "Content saved");
      this._editing = null;
      await this._loadAll();
      this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: true, composed: true }));
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._saving = false;
    }
  }

  private async _deleteFeed(id: string): Promise<void> {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/feeds/delete", id });
      this._toast(this.lang === "de" ? "Inhalt gelöscht" : "Content deleted");
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _testFeed(): Promise<void> {
    if (!this._editing) return;
    try {
      const res = await this.hass.callWS<{ sent_uids: string[]; text: string }>({
        type: "awtrix_fleet/feeds/test",
        feed: this._editing,
      });
      this._toast(
        this.lang === "de"
          ? `Test gesendet („${res.text}“) an ${res.sent_uids.length} Uhr(en)`
          : `Test sent (“${res.text}”) to ${res.sent_uids.length} clock(s)`
      );
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _applyMigration(cand: MigrationCandidate): Promise<void> {
    if (!cand.target_kind || !cand.proposal) return;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/migration/apply",
        automation_entity_id: cand.entity_id,
        target_kind: cand.target_kind,
        proposal: cand.proposal,
        disable_original: true,
      });
      this._migModal = null;
      this._toast(
        this.lang === "de"
          ? "Übernommen! Alte Automation wurde deaktiviert (14 Tage rückgängig machbar)."
          : "Migrated! Old automation disabled (14-day undo available)."
      );
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _undoMigration(migrationId: string): Promise<void> {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/migration/undo", migration_id: migrationId });
      this._toast(
        this.lang === "de"
          ? "Migration rückgängig gemacht – alte Automation wieder aktiv."
          : "Migration undone – original automation re-enabled."
      );
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _saveIndicator(): Promise<void> {
    if (!this._newIndicator) return;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/indicators/save",
        indicator: this._newIndicator,
      });
      this._newIndicator = null;
      this._toast(this.lang === "de" ? "Indikator gespeichert" : "Indicator saved");
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _deleteIndicator(id: string): Promise<void> {
    await this.hass.callWS({ type: "awtrix_fleet/indicators/delete", id });
    await this._loadAll();
  }

  private _entityDatalist() {
    const ids = Object.keys(this.hass?.states || {}).sort();
    return html`
      <datalist id="af-entities">
        ${ids.slice(0, 300).map((id) => html`<option value=${id}></option>`)}
      </datalist>
    `;
  }

  private _renderFeedEditor() {
    const f = this._editing!;
    const de = this.lang === "de";
    const previewText = this._preview?.text || f.name || "21.4°";
    const previewColor = this._preview?.color || f.text_color;
    const totalLoopS = this._clockApps
      .filter((a) => a.enabled !== false)
      .reduce((acc, a) => acc + (a.name === f.app_name ? f.duration_s : 7), 0);

    return html`
      ${this._entityDatalist()}
      <div class="stack">
        <div class="between">
          <div>
            <button class="btn-ghost" @click=${() => (this._editing = null)}>
              ← ${de ? "Zurück zu Inhalte" : "Back to content"}
            </button>
            <h1>${f.name || (de ? "Neuer Inhalt" : "New content")}</h1>
          </div>
          <div class="row">
            <button @click=${() => (this._editing = null)}>${de ? "Abbrechen" : "Cancel"}</button>
            <button class="btn-primary" ?disabled=${this._saving} @click=${this._saveFeed}>
              ${de ? "Inhalt speichern" : "Save content"}
            </button>
          </div>
        </div>

        <div class="editor-layout">
          <div class="stack">
            <div class="card stack">
              <h3>1 · ${de ? "Was soll angezeigt werden?" : "What should be displayed?"}</h3>
              <div class="grid-2">
                <div class="field">
                  <label>${de ? "Name des Inhalts" : "Content name"}</label>
                  <input
                    type="text"
                    placeholder="KI Temperatur anzeigen"
                    .value=${f.name}
                    @input=${(e: Event) => {
                      const val = (e.target as HTMLInputElement).value;
                      this._updateEditing({
                        name: val,
                        app_name: f.app_name || val.toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 24),
                      });
                    }}
                  />
                </div>
                <div class="field">
                  <label>${de ? "Entität" : "Entity"}</label>
                  <input
                    type="text"
                    list="af-entities"
                    placeholder="sensor.ki_thermometer_temperatur"
                    .value=${f.entity_id}
                    @input=${(e: Event) =>
                      this._updateEditing({ entity_id: (e.target as HTMLInputElement).value })}
                  />
                </div>
              </div>
              <div class="row">
                <div class="field" style="flex:1; min-width:160px;">
                  <label>${de ? "Text" : "Text"}</label>
                  <input
                    type="text"
                    .value=${f.text_pattern}
                    @input=${(e: Event) =>
                      this._updateEditing({ text_pattern: (e.target as HTMLInputElement).value })}
                  />
                </div>
                <div class="field">
                  <label>${de ? "Nachkommastellen" : "Decimals"}</label>
                  <div class="row">
                    ${[null, 0, 1, 2].map(
                      (dec) => html`
                        <button
                          class="pill ${f.decimals === dec ? "active" : ""}"
                          @click=${() => this._updateEditing({ decimals: dec })}
                        >
                          ${dec === null ? (de ? "keine" : "auto") : dec}
                        </button>
                      `
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div class="card stack">
              <h3>2 · ${de ? "Wie soll es aussehen?" : "How should it look?"}</h3>
              <div class="row">
                ${SWATCHES.map(
                  (hex) => html`
                    <button
                      class="swatch ${f.color_mode === "fixed" && f.text_color === hex ? "active" : ""}"
                      style="background:${hex}"
                      aria-label=${hex}
                      @click=${() => this._updateEditing({ color_mode: "fixed", text_color: hex })}
                    ></button>
                  `
                )}
                <button
                  class="pill ${f.color_mode !== "fixed" ? "active" : ""}"
                  @click=${() =>
                    this._updateEditing({
                      color_mode: f.color_mode === "gradient" ? "thresholds" : "gradient",
                    })}
                >
                  ${de ? "Nach Wert färben" : "Color by value"}
                  ${f.color_mode !== "fixed" ? ` (${f.color_mode})` : ""}
                </button>
              </div>

              <div class="field">
                <label>${de ? "Icon-ID (oder aus deiner Library wählen)" : "Icon ID (or pick from library)"}</label>
                <input
                  type="text"
                  placeholder="z. B. 2422"
                  .value=${f.icon}
                  @input=${(e: Event) =>
                    this._updateEditing({ icon: (e.target as HTMLInputElement).value })}
                />
              </div>

              ${this._icons.length
                ? html`
                    <div class="icon-grid">
                      ${this._icons.slice(0, 12).map(
                        (ic) => html`
                          <button
                            class="icon-tile ${f.icon === ic.icon_id ? "active" : ""}"
                            @click=${() => this._updateEditing({ icon: ic.icon_id })}
                          >
                            ${ic.data_url ? html`<img src=${ic.data_url} alt=${ic.icon_id} />` : ""}
                            <span class="muted" style="font-size:0.75rem;">
                              ${ic.alias || ic.icon_id}
                            </span>
                          </button>
                        `
                      )}
                    </div>
                  `
                : ""}

              <label class="row">
                <input
                  type="checkbox"
                  .checked=${f.show_progress}
                  @change=${(e: Event) =>
                    this._updateEditing({ show_progress: (e.target as HTMLInputElement).checked })}
                />
                <span>${de ? "Fortschrittsbalken unten anzeigen" : "Show bottom progress bar"}</span>
              </label>
            </div>

            <div class="card stack">
              <h3>3 · ${de ? "Wie lange und wie oft?" : "How long and how often?"}</h3>
              <div class="field">
                <div class="between">
                  <label>${de ? "Anzeigedauer pro Durchlauf" : "Duration per cycle"}</label>
                  <strong>${f.duration_s} s</strong>
                </div>
                <input
                  type="range"
                  min="3"
                  max="30"
                  .value=${String(f.duration_s)}
                  @input=${(e: Event) =>
                    this._updateEditing({ duration_s: Number((e.target as HTMLInputElement).value) })}
                />
              </div>
              <div class="row">
                ${(
                  [
                    ["on_change", de ? "Bei jeder Änderung" : "On change"],
                    ["1m", de ? "Jede Minute" : "Every minute"],
                    ["5m", de ? "Alle 5 Minuten" : "Every 5 minutes"],
                  ] as const
                ).map(
                  ([mode, label]) => html`
                    <button
                      class="pill ${f.update_mode === mode ? "active" : ""}"
                      @click=${() => this._updateEditing({ update_mode: mode })}
                    >
                      ${label}
                    </button>
                  `
                )}
              </div>
            </div>

            <div class="card stack">
              <h3>4 · ${de ? "Wann sichtbar, wann weg?" : "When visible, when hidden?"}</h3>
              <div class="row">
                <label class="row">
                  <input
                    type="checkbox"
                    .checked=${f.time_window.enabled}
                    @change=${(e: Event) =>
                      this._updateEditing({
                        time_window: {
                          ...f.time_window,
                          enabled: (e.target as HTMLInputElement).checked,
                        },
                      })}
                  />
                  <span>${de ? "Zeitfenster" : "Time window"}</span>
                </label>
                ${f.time_window.enabled
                  ? html`
                      <input
                        type="text"
                        style="width:90px"
                        .value=${f.time_window.start}
                        @input=${(e: Event) =>
                          this._updateEditing({
                            time_window: {
                              ...f.time_window,
                              start: (e.target as HTMLInputElement).value,
                            },
                          })}
                      />
                      <span>–</span>
                      <input
                        type="text"
                        style="width:90px"
                        .value=${f.time_window.end}
                        @input=${(e: Event) =>
                          this._updateEditing({
                            time_window: {
                              ...f.time_window,
                              end: (e.target as HTMLInputElement).value,
                            },
                          })}
                      />
                    `
                  : ""}
                <label class="row">
                  <input
                    type="checkbox"
                    .checked=${f.hide_in_sleep_mode}
                    @change=${(e: Event) =>
                      this._updateEditing({
                        hide_in_sleep_mode: (e.target as HTMLInputElement).checked,
                      })}
                  />
                  <span>${de ? "Schlafmodus: ausblenden" : "Hide in sleep mode"}</span>
                </label>
              </div>
              <div class="row">
                ${(
                  [
                    ["never", de ? "Nie – bleibt in der Rotation" : "Never – stay in rotation"],
                    ["unavailable", de ? "Wenn Sensor nicht verfügbar" : "When sensor unavailable"],
                    ["zero", de ? "Bei 0 ausblenden" : "Hide when 0"],
                    ["stale", de ? "Nach 30 min ohne Update" : "After 30m stale"],
                  ] as const
                ).map(
                  ([mode, label]) => html`
                    <button
                      class="pill ${f.disappear_mode === mode ? "active" : ""}"
                      @click=${() => this._updateEditing({ disappear_mode: mode })}
                    >
                      ${label}
                    </button>
                  `
                )}
              </div>
            </div>

            <div class="card stack">
              <h3>5 · ${de ? "Auf welchen Uhren?" : "On which clocks?"}</h3>
              <div class="row">
                <button
                  class="pill ${f.targets.mode === "all" ? "active" : ""}"
                  @click=${() =>
                    this._updateEditing({ targets: { mode: "all", uids: [], area_ids: [] } })}
                >
                  ${de ? "Alle Uhren" : "All clocks"}
                </button>
                <button
                  class="pill ${f.targets.mode === "presence" ? "active" : ""}"
                  @click=${() =>
                    this._updateEditing({ targets: { mode: "presence", uids: [], area_ids: [] } })}
                >
                  ${de ? "Wo ich gerade bin" : "Where I am"}
                </button>
                ${this.clocks.map((clk) => {
                  const selected =
                    f.targets.mode === "clocks" && f.targets.uids.includes(clk.uid);
                  return html`
                    <button
                      class="pill ${selected ? "active" : ""}"
                      @click=${() => {
                        const prev = f.targets.mode === "clocks" ? [...f.targets.uids] : [];
                        const next = prev.includes(clk.uid)
                          ? prev.filter((u) => u !== clk.uid)
                          : [...prev, clk.uid];
                        this._updateEditing({
                          targets: next.length
                            ? { mode: "clocks", uids: next, area_ids: [] }
                            : { mode: "all", uids: [], area_ids: [] },
                        });
                      }}
                    >
                      ${clk.room_code.toUpperCase() || clk.hostname}
                    </button>
                  `;
                })}
              </div>
            </div>

            ${this.clocks.length
              ? html`
                  <div class="card stack">
                    <div class="between">
                      <h3>6 · ${de ? "Ablaufplan: wo in der Rotation?" : "App rotation order"}</h3>
                      <span class="muted">
                        ${de ? "Ein Durchlauf:" : "Cycle:"} <strong>${totalLoopS} s</strong>
                      </span>
                    </div>
                    <div class="row">
                      ${this.clocks.map(
                        (clk) => html`
                          <button
                            class="pill ${this._orderClockUid === clk.uid ? "active" : ""}"
                            @click=${() => this._loadClockOrder(clk.uid)}
                          >
                            ${clk.room_code.toUpperCase()} AWTRIX
                          </button>
                        `
                      )}
                    </div>
                    <div class="stack" style="gap:8px;">
                      ${this._clockApps.map(
                        (app, idx) => html`
                          <div
                            class="order-row ${app.name === f.app_name ? "highlight" : ""}"
                            draggable="true"
                            @dragstart=${() => (this._dragIndex = idx)}
                            @dragover=${(e: DragEvent) => e.preventDefault()}
                            @drop=${() => {
                              if (this._dragIndex !== null && this._dragIndex !== idx) {
                                this._moveApp(this._dragIndex, idx);
                              }
                              this._dragIndex = null;
                            }}
                          >
                            <div class="row">
                              <span class="muted" style="min-width:20px;">${idx + 1}</span>
                              <strong>${app.name}</strong>
                              <span class="badge">${app.origin || "builtin"}</span>
                            </div>
                            <div class="row" style="gap:6px;">
                              <button
                                class="icon-btn"
                                aria-label="Up"
                                ?disabled=${idx === 0}
                                @click=${() => this._moveApp(idx, idx - 1)}
                              >
                                ↑
                              </button>
                              <button
                                class="icon-btn"
                                aria-label="Down"
                                ?disabled=${idx === this._clockApps.length - 1}
                                @click=${() => this._moveApp(idx, idx + 1)}
                              >
                                ↓
                              </button>
                              <input
                                type="checkbox"
                                aria-label=${app.name}
                                .checked=${app.enabled !== false}
                                @change=${(e: Event) => {
                                  const checked = (e.target as HTMLInputElement).checked;
                                  this._clockApps = this._clockApps.map((item, i) =>
                                    i === idx ? { ...item, enabled: checked } : item
                                  );
                                }}
                              />
                            </div>
                          </div>
                        `
                      )}
                    </div>
                    <div class="between">
                      <span class="muted">
                        ${de
                          ? "Ziehen oder Pfeile zum Sortieren."
                          : "Drag or use arrows to reorder."}
                      </span>
                      <button @click=${this._saveClockOrder}>
                        ${de ? "Reihenfolge an Uhr senden" : "Apply order to clock"}
                      </button>
                    </div>
                  </div>
                `
              : ""}
          </div>

          <div class="sticky-col">
            <div class="card stack">
              <h3>${de ? "Vorschau" : "Preview"}</h3>
              <p class="muted">${de ? "So sieht es auf der Uhr aus (32 × 8)" : "Live 32 × 8 clock preview"}</p>
              <awtrix-pixel-preview
                .text=${previewText}
                .color=${previewColor}
                .width=${32}
                .height=${8}
              ></awtrix-pixel-preview>
              <button @click=${this._testFeed}>
                ${de ? "Jetzt testweise auf Uhr anzeigen" : "Test on clock now"}
              </button>
            </div>

            ${this.expertMode || this._preview?.payload
              ? html`
                  <details ?open=${this.expertMode}>
                    <summary>
                      ${de ? "Was an die Uhr gesendet wird" : "Payload sent to clock"}
                    </summary>
                    <p class="muted" style="margin:8px 0;">
                      <code>&lt;prefix&gt;/${this._preview?.topic_suffix || `cmd/apps/pushed/${f.app_name || "app"}`}</code>
                    </p>
                    <pre class="code-box">${JSON.stringify(this._preview?.payload || {}, null, 2)}</pre>
                  </details>
                `
              : ""}
          </div>
        </div>
      </div>
    `;
  }

  private _renderFeedsList() {
    const de = this.lang === "de";
    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h2>${de ? "Verwaltete Inhalte (Feeds)" : "Managed content (Feeds)"}</h2>
            <p class="muted">
              ${de
                ? "Zustände aus Home Assistant direkt auf eine oder mehrere Uhren bringen."
                : "Show Home Assistant states on one or more clocks."}
            </p>
          </div>
          <button class="btn-primary" @click=${() => this._openEditor(blankFeed())}>
            + ${de ? "Neuer Inhalt" : "New content"}
          </button>
        </div>

        ${this._feeds.length === 0
          ? html`
              <div class="card stack">
                <h3>${de ? "Noch keine Inhalte – starte mit einer Vorlage" : "No content yet – pick a template"}</h3>
                <div class="grid-2">
                  ${this._templates.map(
                    (tpl) => html`
                      <div class="card card-hover stack" style="gap:10px;">
                        <strong>${de ? tpl.title_de : tpl.title_en}</strong>
                        <p class="muted">${de ? tpl.description_de : tpl.description_en}</p>
                        <div>
                          <button class="btn-primary" @click=${() => this._openEditor(tpl.feed)}>
                            ${de ? "Vorlage öffnen" : "Use template"}
                          </button>
                        </div>
                      </div>
                    `
                  )}
                </div>
              </div>
            `
          : html`
              <div class="grid-2">
                ${this._feeds.map(
                  (feed) => html`
                    <div class="card card-hover stack" style="gap:12px;">
                      <div class="between">
                        <div>
                          <h3>${feed.name}</h3>
                          <span class="muted">${feed.entity_id || feed.app_name}</span>
                        </div>
                        <span class="badge ${feed.enabled ? "badge-ok" : ""}">
                          ${feed.paused_until
                            ? de
                              ? "Pausiert"
                              : "Paused"
                            : feed.enabled
                              ? de
                                ? "Aktiv"
                                : "Active"
                              : de
                                ? "Aus"
                                : "Off"}
                        </span>
                      </div>
                      <awtrix-pixel-preview
                        .text=${feed.preview?.text || feed.name}
                        .color=${feed.preview?.color || feed.text_color}
                      ></awtrix-pixel-preview>
                      <div class="row">
                        <span class="badge">${feed.duration_s} s</span>
                        <span class="badge">
                          ${feed.targets.mode === "all"
                            ? de
                              ? "Alle Uhren"
                              : "All clocks"
                            : feed.targets.mode === "presence"
                              ? de
                                ? "Wo ich bin"
                                : "Presence"
                              : `${feed.targets.uids.length} Uhr(en)`}
                        </span>
                      </div>
                      <div class="between">
                        <button @click=${() => this._openEditor(feed)}>
                          ${de ? "Bearbeiten" : "Edit"}
                        </button>
                        <button class="btn-danger" @click=${() => feed.id && this._deleteFeed(feed.id)}>
                          ${de ? "Löschen" : "Delete"}
                        </button>
                      </div>
                    </div>
                  `
                )}
              </div>
            `}
      </div>
    `;
  }

  private _renderIndicators() {
    const de = this.lang === "de";
    return html`
      ${this._entityDatalist()}
      <div class="stack">
        <div class="between">
          <div>
            <h2>${de ? "Eck-Indikatoren (1–3)" : "Corner indicators (1–3)"}</h2>
            <p class="muted">
              ${de
                ? "Kleine farbige Status-LEDs in den Ecken deiner Uhren."
                : "Colored status LEDs in the corners of your clocks."}
            </p>
          </div>
          <button
            class="btn-primary"
            @click=${() =>
              (this._newIndicator = {
                name: "",
                enabled: true,
                indicator_slot: 1,
                entity_id: "",
                active_state: "on",
                color: "#F59E0B",
                blink_ms: 0,
                fade_ms: 0,
                targets: { mode: "all", uids: [], area_ids: [] },
              })}
          >
            + ${de ? "Neuer Indikator" : "New indicator"}
          </button>
        </div>

        ${this._newIndicator
          ? html`
              <div class="card stack">
                <div class="grid-2">
                  <div class="field">
                    <label>${de ? "Name" : "Name"}</label>
                    <input
                      type="text"
                      placeholder="Fenster offen"
                      .value=${this._newIndicator.name}
                      @input=${(e: Event) =>
                        (this._newIndicator = {
                          ...this._newIndicator!,
                          name: (e.target as HTMLInputElement).value,
                        })}
                    />
                  </div>
                  <div class="field">
                    <label>${de ? "Entität" : "Entity"}</label>
                    <input
                      type="text"
                      list="af-entities"
                      placeholder="binary_sensor.fenster"
                      .value=${this._newIndicator.entity_id}
                      @input=${(e: Event) =>
                        (this._newIndicator = {
                          ...this._newIndicator!,
                          entity_id: (e.target as HTMLInputElement).value,
                        })}
                    />
                  </div>
                  <div class="field">
                    <label>${de ? "Aktiv bei Zustand" : "Active state"}</label>
                    <input
                      type="text"
                      .value=${this._newIndicator.active_state}
                      @input=${(e: Event) =>
                        (this._newIndicator = {
                          ...this._newIndicator!,
                          active_state: (e.target as HTMLInputElement).value,
                        })}
                    />
                  </div>
                  <div class="field">
                    <label>${de ? "Indikator-Platz (1–3)" : "Slot (1–3)"}</label>
                    <select
                      .value=${String(this._newIndicator.indicator_slot)}
                      @change=${(e: Event) =>
                        (this._newIndicator = {
                          ...this._newIndicator!,
                          indicator_slot: Number((e.target as HTMLSelectElement).value),
                        })}
                    >
                      <option value="1">1 (${de ? "oben rechts" : "top right"})</option>
                      <option value="2">2 (${de ? "mitte rechts" : "middle right"})</option>
                      <option value="3">3 (${de ? "unten rechts" : "bottom right"})</option>
                    </select>
                  </div>
                </div>
                <div class="row">
                  ${SWATCHES.map(
                    (c) => html`
                      <button
                        class="swatch ${this._newIndicator!.color === c ? "active" : ""}"
                        style="background:${c}"
                        @click=${() => (this._newIndicator = { ...this._newIndicator!, color: c })}
                      ></button>
                    `
                  )}
                </div>
                <div class="row">
                  <button class="btn-primary" @click=${this._saveIndicator}>
                    ${de ? "Speichern" : "Save"}
                  </button>
                  <button @click=${() => (this._newIndicator = null)}>
                    ${de ? "Abbrechen" : "Cancel"}
                  </button>
                </div>
              </div>
            `
          : ""}

        <div class="grid-2">
          ${this._indicators.map(
            (ind) => html`
              <div class="card between">
                <div class="row">
                  <span class="dot" style="width:14px;height:14px;color:${ind.color};"></span>
                  <div>
                    <strong>${ind.name}</strong>
                    <p class="muted">
                      #${ind.indicator_slot} · ${ind.entity_id} = ${ind.active_state}
                    </p>
                  </div>
                </div>
                <button class="btn-danger" @click=${() => ind.id && this._deleteIndicator(ind.id)}>
                  ${de ? "Löschen" : "Delete"}
                </button>
              </div>
            `
          )}
        </div>
      </div>
    `;
  }

  private _renderMigration() {
    const de = this.lang === "de";
    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h2>${de ? "Vorhandene Automationen & Migrationsassistent" : "Existing automations & migration"}</h2>
            <p class="muted">
              ${de
                ? "Einstufung deiner HA-Automationen. Bei Übernahme wird die alte Automation nur deaktiviert (14 Tage rückgängig)."
                : "Classification of existing HA automations. Migrating only disables the original (14-day undo)."}
            </p>
          </div>
          <div class="row">
            <span class="badge badge-ok">${de ? "Direkt:" : "Direct:"} ${this._migSummary.direct}</span>
            <span class="badge badge-warn">${de ? "Teilweise:" : "Partial:"} ${this._migSummary.partial}</span>
            <span class="badge">${de ? "Bleibt HA:" : "HA only:"} ${this._migSummary.manual}</span>
          </div>
        </div>

        <div class="stack" style="gap:10px;">
          ${this._migrations.map(
            (c) => html`
              <div class="card between">
                <div class="stack" style="gap:6px; flex:1;">
                  <div class="row">
                    <strong>${c.name}</strong>
                    <span
                      class="badge ${c.classification === "direct"
                        ? "badge-ok"
                        : c.classification === "partial"
                          ? "badge-warn"
                          : ""}"
                    >
                      ${c.classification === "direct"
                        ? de
                          ? "Direkt übernehmbar"
                          : "Direct"
                        : c.classification === "partial"
                          ? de
                            ? "Teilweise"
                            : "Partial"
                          : de
                            ? "Bleibt HA-Quelle"
                            : "Stays in HA"}
                    </span>
                    ${!c.enabled ? html`<span class="badge">${de ? "Deaktiviert" : "Disabled"}</span>` : ""}
                  </div>
                  <p class="muted">${de ? c.reason_de : c.reason_en}</p>
                  <div class="row">
                    ${c.target_clocks.map((cl) => html`<span class="badge">${cl}</span>`)}
                    ${c.pushed_apps.map((ap) => html`<span class="badge badge-accent">${ap}</span>`)}
                  </div>
                </div>
                <div class="row">
                  <a class="btn" href=${c.edit_url} target="_top">
                    ${de ? "In HA öffnen" : "Open in HA"}
                  </a>
                  ${c.migration && c.can_undo
                    ? html`
                        <button @click=${() => this._undoMigration(c.migration!.id)}>
                          ${de ? "Rückgängig (14 Tage)" : "Undo (14d)"}
                        </button>
                      `
                    : c.proposal && c.classification !== "manual"
                      ? html`
                          <button class="btn-primary" @click=${() => (this._migModal = c)}>
                            ${de ? "Übernehmen …" : "Migrate …"}
                          </button>
                        `
                      : ""}
                </div>
              </div>
            `
          )}
        </div>
      </div>

      ${this._migModal
        ? html`
            <div class="modal-backdrop">
              <div class="card modal-card stack">
                <h2>${de ? "Automation übernehmen" : "Migrate automation"}: ${this._migModal.name}</h2>
                <div class="grid-2">
                  <div class="card stack" style="gap:6px;">
                    <span class="badge">${de ? "Alt (Home Assistant)" : "Old (Home Assistant)"}</span>
                    <strong>${this._migModal.name}</strong>
                    <p class="muted">${this._migModal.entity_id}</p>
                    <p class="muted">
                      ${de
                        ? "Wird nach Bestätigung deaktiviert (nicht gelöscht)."
                        : "Will be disabled (never deleted) upon confirmation."}
                    </p>
                  </div>
                  <div class="card stack" style="gap:6px;">
                    <span class="badge badge-accent">
                      ${de ? "Neu (AWTRIX Fleet)" : "New (AWTRIX Fleet)"} · ${this._migModal.target_kind}
                    </span>
                    <strong>${String(this._migModal.proposal?.name || this._migModal.name)}</strong>
                    <pre class="code-box">${JSON.stringify(this._migModal.proposal, null, 2)}</pre>
                  </div>
                </div>
                <div class="row" style="justify-content:flex-end;">
                  <button @click=${() => (this._migModal = null)}>
                    ${de ? "Abbrechen" : "Cancel"}
                  </button>
                  <button class="btn-primary" @click=${() => this._applyMigration(this._migModal!)}>
                    ${de ? "Übernehmen & alte Automation deaktivieren" : "Confirm & disable old"}
                  </button>
                </div>
              </div>
            </div>
          `
        : ""}
    `;
  }

  render() {
    if (this._editing) {
      return this._renderFeedEditor();
    }
    const de = this.lang === "de";
    return html`
      <div class="stack">
        <div class="between">
          <h1>${de ? "Inhalte" : "Content"}</h1>
          <div class="subtabs">
            <button
              class="pill ${this._subtab === "feeds" ? "active" : ""}"
              @click=${() => (this._subtab = "feeds")}
            >
              ${de ? "Inhalte (Feeds)" : "Feeds"} (${this._feeds.length})
            </button>
            <button
              class="pill ${this._subtab === "indicators" ? "active" : ""}"
              @click=${() => (this._subtab = "indicators")}
            >
              ${de ? "Indikatoren" : "Indicators"} (${this._indicators.length})
            </button>
            <button
              class="pill ${this._subtab === "migration" ? "active" : ""}"
              @click=${() => (this._subtab = "migration")}
            >
              ${de ? "Automationen & Migration" : "Automations & Migration"} (${this._migrations.length})
            </button>
          </div>
        </div>

        ${this._loading
          ? html`<div class="card"><p class="muted">${de ? "Lade …" : "Loading …"}</p></div>`
          : this._subtab === "feeds"
            ? this._renderFeedsList()
            : this._subtab === "indicators"
              ? this._renderIndicators()
              : this._renderMigration()}
      </div>
    `;
  }
}
