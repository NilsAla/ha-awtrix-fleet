import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Lang } from "../i18n";
import { sharedStyles } from "../styles";
import type {
  ClockSnapshot,
  DeliveryHistoryItem,
  HomeAssistant,
  NotificationConfig,
  NotificationToken,
} from "../types";
import "../components/pixel-preview";

const COLORS = ["#F59E0B", "#EF4444", "#FFFFFF", "#38BDF8", "#22C55E"];

const CHIP_PALETTE: Array<{
  chip: NonNullable<NotificationToken["chip"]>;
  labelDe: string;
  labelEn: string;
}> = [
  { chip: "name", labelDe: "+ Name", labelEn: "+ Name" },
  { chip: "state", labelDe: "+ Zustand", labelEn: "+ State" },
  { chip: "duration", labelDe: "+ Dauer", labelEn: "+ Duration" },
  { chip: "time", labelDe: "+ Uhrzeit", labelEn: "+ Time" },
  { chip: "previous_state", labelDe: "+ Vorher", labelEn: "+ Previous" },
  { chip: "other_entity", labelDe: "+ Wert eines anderen Sensors", labelEn: "+ Other sensor value" },
];

function blankNotification(): NotificationConfig {
  return {
    name: "",
    enabled: true,
    trigger: {
      type: "state",
      entity_id: "",
      to_state: "on",
      for_seconds: 0,
      operator: "above",
      threshold: 1000,
      automation_entity_id: "",
    },
    tokens: [
      { type: "text", value: "Wohnungstür seit " },
      { type: "chip", chip: "duration" },
      { type: "text", value: " offen" },
    ],
    icon: "",
    color: "#F59E0B",
    sound: "",
    wakeup: true,
    stack: true,
    priority: "normal",
    also_mobile_service: "",
    behavior: {
      display_mode: "once",
      duration_s: 20,
      repeat_mode: "none",
      repeat_interval_min: 10,
      repeat_max_count: 3,
      dismiss_mode: "after_duration",
      dismiss_state: "off",
      dismiss_entity_id: "",
      dismiss_entity_state: "off",
    },
    targets: { mode: "all", uids: [], area_ids: [] },
    quiet: {
      cooldown_s: 0,
      sleep_behavior: "indicator_only",
      sleep_indicator_id: 1,
      sleep_indicator_color: "#F59E0B",
    },
  };
}

@customElement("awtrix-notifications-view")
export class AwtrixNotificationsView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";
  @property({ attribute: false }) clocks: ClockSnapshot[] = [];
  @property({ type: Boolean }) expertMode = false;

  @state() private _items: NotificationConfig[] = [];
  @state() private _history: DeliveryHistoryItem[] = [];
  @state() private _loading = true;
  @state() private _editing: NotificationConfig | null = null;
  @state() private _preview: NotificationConfig["preview"] | null = null;
  @state() private _showJinja = false;
  @state() private _appendText = "";
  @state() private _dragTokenIdx: number | null = null;
  @state() private _selectedTokenIdx: number | null = null;
  @state() private _saving = false;

  private _initialized = false;

  static styles = [
    sharedStyles,
    css`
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
      .trigger-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }
      .trigger-card {
        text-align: left;
        flex-direction: column;
        align-items: flex-start;
        padding: 12px;
        min-height: 72px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        cursor: pointer;
      }
      .trigger-card.active {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 14%, transparent);
      }
      .token-canvas {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-height: 60px;
        padding: 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
      }
      .token-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 999px;
        font-size: 0.85rem;
        cursor: grab;
        border: 1px solid var(--af-border);
        background: var(--af-card);
      }
      .token-pill.chip {
        background: color-mix(in srgb, var(--af-primary) 22%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
        font-weight: 600;
      }
      .token-pill.selected {
        box-shadow: 0 0 0 2px var(--af-primary);
      }
      .chip-add {
        min-height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        border: 1px dashed var(--af-primary);
        background: transparent;
        color: var(--af-primary);
        font-size: 0.84rem;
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
      .swatch {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 2px solid var(--af-border);
        min-height: 36px;
        padding: 0;
      }
      .swatch.active {
        border-color: var(--af-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--af-primary) 35%, transparent);
      }
      .summary-box {
        padding: 12px 14px;
        border-radius: 10px;
        border: 1px solid color-mix(in srgb, var(--af-primary) 40%, transparent);
        background: color-mix(in srgb, var(--af-primary) 8%, transparent);
        font-size: 0.9rem;
      }
      .history-row {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .mini-btn {
        min-height: 28px;
        padding: 0 8px;
        font-size: 0.78rem;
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
      const [listRes, histRes] = await Promise.all([
        this.hass.callWS<{ items: NotificationConfig[] }>({
          type: "awtrix_fleet/notifications/list",
        }),
        this.hass.callWS<{ items: DeliveryHistoryItem[] }>({
          type: "awtrix_fleet/notifications/history",
          limit: 40,
        }),
      ]);
      this._items = listRes.items;
      this._history = histRes.items;
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._loading = false;
    }
  }

  private _openEditor(n: NotificationConfig): void {
    this._editing = structuredClone(n);
    this._selectedTokenIdx = null;
    void this._refreshPreview();
  }

  private _patch(part: Partial<NotificationConfig>): void {
    if (!this._editing) return;
    this._editing = { ...this._editing, ...part };
    void this._refreshPreview();
  }

  private async _refreshPreview(): Promise<void> {
    if (!this._editing || !this.hass) return;
    try {
      this._preview = await this.hass.callWS<NotificationConfig["preview"]>({
        type: "awtrix_fleet/notifications/preview",
        notification: this._editing,
        lang: this.lang,
      });
    } catch {
      // ignore transient preview error
    }
  }

  private _addTextToken(): void {
    if (!this._editing || !this._appendText) return;
    this._patch({
      tokens: [...this._editing.tokens, { type: "text", value: this._appendText }],
    });
    this._appendText = "";
  }

  private _addChip(chip: NonNullable<NotificationToken["chip"]>): void {
    if (!this._editing) return;
    const next: NotificationToken = { type: "chip", chip };
    const tokens = [...this._editing.tokens, next];
    this._patch({ tokens });
    this._selectedTokenIdx = tokens.length - 1;
  }

  private _moveToken(from: number, to: number): void {
    if (!this._editing || to < 0 || to >= this._editing.tokens.length) return;
    const copy = [...this._editing.tokens];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    this._patch({ tokens: copy });
    this._selectedTokenIdx = to;
  }

  private _removeToken(idx: number): void {
    if (!this._editing) return;
    const copy = this._editing.tokens.filter((_, i) => i !== idx);
    this._patch({ tokens: copy.length ? copy : [{ type: "text", value: "" }] });
    this._selectedTokenIdx = null;
  }

  private async _save(): Promise<void> {
    if (!this._editing) return;
    this._saving = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/notifications/save",
        notification: this._editing,
      });
      this._toast(this.lang === "de" ? "Notification gespeichert" : "Notification saved");
      this._editing = null;
      await this._loadAll();
      this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: true, composed: true }));
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._saving = false;
    }
  }

  private async _delete(id: string): Promise<void> {
    await this.hass.callWS({ type: "awtrix_fleet/notifications/delete", id });
    this._toast(this.lang === "de" ? "Notification gelöscht" : "Notification deleted");
    await this._loadAll();
  }

  private async _test(notif: NotificationConfig): Promise<void> {
    try {
      const res = await this.hass.callWS<{ status: string; text: string }>({
        type: "awtrix_fleet/notifications/test",
        notification: notif,
      });
      this._toast(`Test (${res.status}): ${res.text}`);
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _resend(recordId: number): Promise<void> {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/notifications/resend", record_id: recordId });
      this._toast(this.lang === "de" ? "Erneut gesendet" : "Resent");
      await this._loadAll();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private _chipLabel(tok: NotificationToken): string {
    if (tok.type === "text") return tok.value || "…";
    const labels: Record<string, string> = {
      name: this.lang === "de" ? "Name" : "Name",
      state: this.lang === "de" ? "Zustand" : "State",
      duration: this.lang === "de" ? "Dauer" : "Duration",
      time: this.lang === "de" ? "Uhrzeit" : "Time",
      previous_state: this.lang === "de" ? "Vorher" : "Previous",
      other_entity: tok.entity_id || (this.lang === "de" ? "Anderer Sensor" : "Other sensor"),
    };
    return labels[tok.chip || "state"] || "Chip";
  }

  private _renderEditor() {
    const n = this._editing!;
    const de = this.lang === "de";
    const trig = n.trigger;
    const beh = n.behavior;
    const selTok =
      this._selectedTokenIdx !== null ? n.tokens[this._selectedTokenIdx] || null : null;
    const itemHistory = this._history.filter((h) => !n.id || h.item_id === n.id).slice(0, 8);

    return html`
      <div class="stack">
        <div class="between">
          <div>
            <button class="btn-ghost" @click=${() => (this._editing = null)}>
              ← ${de ? "Zurück zu Notifications" : "Back to notifications"}
            </button>
            <h1>${n.name || (de ? "Neue Notification" : "New notification")}</h1>
          </div>
          <div class="row">
            <button @click=${() => (this._editing = null)}>${de ? "Abbrechen" : "Cancel"}</button>
            <button class="btn-primary" ?disabled=${this._saving} @click=${this._save}>
              ${de ? "Notification speichern" : "Save notification"}
            </button>
          </div>
        </div>

        <div class="editor-layout">
          <div class="stack">
            <div class="card stack">
              <div class="field">
                <label>${de ? "Name der Notification" : "Notification name"}</label>
                <input
                  type="text"
                  placeholder="Wohnungstür offen gelassen"
                  .value=${n.name}
                  @input=${(e: Event) => this._patch({ name: (e.target as HTMLInputElement).value })}
                />
              </div>

              <h3>1 · ${de ? "Wann soll sie kommen?" : "When should it trigger?"}</h3>
              <div class="trigger-grid">
                ${(
                  [
                    ["state", de ? "Zustand ändert sich" : "State changes", de ? "z. B. Tür geht auf" : "e.g. door opens"],
                    ["threshold", de ? "Wert über/unter …" : "Above/below …", de ? "z. B. CO₂ über 1200" : "e.g. CO₂ > 1200"],
                    ["automation", de ? "Wenn eine Automation läuft" : "When automation runs", de ? "koppelt an Bestehendes" : "hooks existing"],
                    ["action_only", de ? "Nur per Action" : "Action only", "awtrix_fleet.notify"],
                  ] as const
                ).map(
                  ([type, title, sub]) => html`
                    <button
                      class="trigger-card ${trig.type === type ? "active" : ""}"
                      @click=${() => this._patch({ trigger: { ...trig, type } })}
                    >
                      <strong>${title}</strong>
                      <span class="muted" style="font-size:0.78rem;">${sub}</span>
                    </button>
                  `
                )}
              </div>

              ${trig.type === "state"
                ? html`
                    <div class="grid-2">
                      <div class="field">
                        <label>${de ? "Entität" : "Entity"}</label>
                        <input
                          type="text"
                          placeholder="binary_sensor.wohnungstur"
                          .value=${trig.entity_id}
                          @input=${(e: Event) =>
                            this._patch({
                              trigger: { ...trig, entity_id: (e.target as HTMLInputElement).value },
                            })}
                        />
                      </div>
                      <div class="field">
                        <label>${de ? "Wechselt zu" : "Changes to"}</label>
                        <input
                          type="text"
                          .value=${trig.to_state}
                          @input=${(e: Event) =>
                            this._patch({
                              trigger: { ...trig, to_state: (e.target as HTMLInputElement).value },
                            })}
                        />
                      </div>
                      <div class="field">
                        <label>${de ? "Für mindestens (Sekunden)" : "For at least (seconds)"}</label>
                        <input
                          type="number"
                          min="0"
                          .value=${String(trig.for_seconds)}
                          @input=${(e: Event) =>
                            this._patch({
                              trigger: {
                                ...trig,
                                for_seconds: Number((e.target as HTMLInputElement).value) || 0,
                              },
                            })}
                        />
                      </div>
                    </div>
                  `
                : trig.type === "threshold"
                  ? html`
                      <div class="grid-2">
                        <div class="field">
                          <label>${de ? "Sensor" : "Sensor"}</label>
                          <input
                            type="text"
                            placeholder="sensor.bu_co2"
                            .value=${trig.entity_id}
                            @input=${(e: Event) =>
                              this._patch({
                                trigger: { ...trig, entity_id: (e.target as HTMLInputElement).value },
                              })}
                          />
                        </div>
                        <div class="row">
                          <select
                            .value=${trig.operator}
                            @change=${(e: Event) =>
                              this._patch({
                                trigger: {
                                  ...trig,
                                  operator: (e.target as HTMLSelectElement).value as "above" | "below",
                                },
                              })}
                          >
                            <option value="above">${de ? "über" : "above"}</option>
                            <option value="below">${de ? "unter" : "below"}</option>
                          </select>
                          <input
                            type="number"
                            .value=${String(trig.threshold)}
                            @input=${(e: Event) =>
                              this._patch({
                                trigger: {
                                  ...trig,
                                  threshold: Number((e.target as HTMLInputElement).value) || 0,
                                },
                              })}
                          />
                        </div>
                      </div>
                    `
                  : trig.type === "automation"
                    ? html`
                        <div class="field">
                          <label>${de ? "Bestehende HA-Automation" : "Existing HA automation"}</label>
                          <input
                            type="text"
                            placeholder="automation.klingel_awtrix_ding_dong"
                            .value=${trig.automation_entity_id}
                            @input=${(e: Event) =>
                              this._patch({
                                trigger: {
                                  ...trig,
                                  automation_entity_id: (e.target as HTMLInputElement).value,
                                },
                              })}
                          />
                          <span class="muted">
                            ${de
                              ? "Die bestehende Automation bleibt unverändert – wir lauschen auf automation_triggered."
                              : "Existing automation stays untouched – we listen to automation_triggered."}
                          </span>
                        </div>
                      `
                    : html`
                        <p class="muted">
                          ${de
                            ? `Aufrufbar über Aktion awtrix_fleet.notify mit notification_id: "${n.slug || n.id || "…"}".`
                            : `Call via action awtrix_fleet.notify with notification_id: "${n.slug || n.id || "…"}".`}
                        </p>
                      `}
            </div>

            <div class="card stack">
              <h3>2 · ${de ? "Was soll draufstehen?" : "Message content"}</h3>
              <p class="muted">
                ${de
                  ? "Text einfach tippen. Blaue Bausteine sind Live-Werte – ziehe sie (oder nutze ←/→) an die gewünschte Stelle."
                  : "Type text and add blue live-value chips. Drag or use ←/→ arrows to reorder."}
              </p>

              <div class="token-canvas">
                ${n.tokens.map(
                  (tok, idx) => html`
                    <span
                      class="token-pill ${tok.type === "chip" ? "chip" : ""} ${this._selectedTokenIdx === idx ? "selected" : ""}"
                      draggable="true"
                      @click=${() => (this._selectedTokenIdx = idx)}
                      @dragstart=${() => (this._dragTokenIdx = idx)}
                      @dragover=${(e: DragEvent) => e.preventDefault()}
                      @drop=${() => {
                        if (this._dragTokenIdx !== null && this._dragTokenIdx !== idx) {
                          this._moveToken(this._dragTokenIdx, idx);
                        }
                        this._dragTokenIdx = null;
                      }}
                    >
                      <span>${this._chipLabel(tok)}</span>
                      <button
                        class="mini-btn btn-ghost"
                        aria-label="Remove"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._removeToken(idx);
                        }}
                      >
                        ×
                      </button>
                    </span>
                  `
                )}
              </div>

              ${selTok && this._selectedTokenIdx !== null
                ? html`
                    <div class="row" style="padding:10px;border-radius:10px;background:var(--af-surface);">
                      <button
                        class="mini-btn"
                        aria-label="Move left"
                        ?disabled=${this._selectedTokenIdx === 0}
                        @click=${() => this._moveToken(this._selectedTokenIdx!, this._selectedTokenIdx! - 1)}
                      >
                        ←
                      </button>
                      <button
                        class="mini-btn"
                        aria-label="Move right"
                        ?disabled=${this._selectedTokenIdx === n.tokens.length - 1}
                        @click=${() => this._moveToken(this._selectedTokenIdx!, this._selectedTokenIdx! + 1)}
                      >
                        →
                      </button>
                      ${selTok.type === "chip"
                        ? html`
                            ${selTok.chip === "other_entity"
                              ? html`
                                  <input
                                    type="text"
                                    style="max-width:220px"
                                    placeholder="sensor.andere_entitaet"
                                    .value=${selTok.entity_id || ""}
                                    @input=${(e: Event) => {
                                      const copy = [...n.tokens];
                                      copy[this._selectedTokenIdx!] = {
                                        ...selTok,
                                        entity_id: (e.target as HTMLInputElement).value,
                                      };
                                      this._patch({ tokens: copy });
                                    }}
                                  />
                                `
                              : ""}
                            <input
                              type="text"
                              style="max-width:84px"
                              placeholder=${de ? "Einheit" : "Unit"}
                              .value=${selTok.unit || ""}
                              @input=${(e: Event) => {
                                const copy = [...n.tokens];
                                copy[this._selectedTokenIdx!] = {
                                  ...selTok,
                                  unit: (e.target as HTMLInputElement).value,
                                };
                                this._patch({ tokens: copy });
                              }}
                            />
                            <input
                              type="text"
                              style="max-width:100px"
                              placeholder="#FFAA00"
                              .value=${selTok.color || ""}
                              @input=${(e: Event) => {
                                const copy = [...n.tokens];
                                copy[this._selectedTokenIdx!] = {
                                  ...selTok,
                                  color: (e.target as HTMLInputElement).value,
                                };
                                this._patch({ tokens: copy });
                              }}
                            />
                          `
                        : html`
                            <input
                              type="text"
                              style="flex:1"
                              .value=${selTok.value || ""}
                              @input=${(e: Event) => {
                                const copy = [...n.tokens];
                                copy[this._selectedTokenIdx!] = {
                                  ...selTok,
                                  value: (e.target as HTMLInputElement).value,
                                };
                                this._patch({ tokens: copy });
                              }}
                            />
                          `}
                    </div>
                  `
                : ""}

              <div class="row">
                <input
                  type="text"
                  style="flex:1"
                  placeholder=${de ? "Text anhängen, z. B. – bitte schließen" : "Append text"}
                  .value=${this._appendText}
                  @input=${(e: Event) => (this._appendText = (e.target as HTMLInputElement).value)}
                  @keydown=${(e: KeyboardEvent) => e.key === "Enter" && this._addTextToken()}
                />
                <button @click=${this._addTextToken}>${de ? "Hinzufügen" : "Add"}</button>
              </div>

              <div>
                <span class="muted">${de ? "Baustein einfügen:" : "Insert chip:"}</span>
                <div class="row" style="margin-top:6px;">
                  ${CHIP_PALETTE.map(
                    (c) => html`
                      <button class="chip-add" @click=${() => this._addChip(c.chip)}>
                        ${de ? c.labelDe : c.labelEn}
                      </button>
                    `
                  )}
                </div>
              </div>
            </div>

            <div class="card stack">
              <h3>3 · ${de ? "Wie soll sie aussehen?" : "Appearance"}</h3>
              <div class="row">
                ${COLORS.map(
                  (hex) => html`
                    <button
                      class="swatch ${n.color === hex ? "active" : ""}"
                      style="background:${hex}"
                      aria-label=${hex}
                      @click=${() => this._patch({ color: hex })}
                    ></button>
                  `
                )}
                <input
                  type="text"
                  style="max-width:120px"
                  placeholder="Icon-ID"
                  .value=${n.icon}
                  @input=${(e: Event) => this._patch({ icon: (e.target as HTMLInputElement).value })}
                />
              </div>
              <div class="row">
                <button
                  class="pill ${n.wakeup ? "active" : ""}"
                  @click=${() => this._patch({ wakeup: !n.wakeup })}
                >
                  ${de ? "Display aufwecken" : "Wake display"}
                </button>
                <button
                  class="pill ${!n.stack ? "active" : ""}"
                  @click=${() => this._patch({ stack: !n.stack })}
                >
                  ${de ? "Sofort vordrängeln (wichtig)" : "High priority (replace)"}
                </button>
                <input
                  type="text"
                  style="max-width:210px"
                  placeholder=${de ? "Auch aufs Handy (z. B. notify.n)" : "Mobile notify service"}
                  .value=${n.also_mobile_service}
                  @input=${(e: Event) =>
                    this._patch({ also_mobile_service: (e.target as HTMLInputElement).value })}
                />
              </div>
            </div>

            <div class="card stack">
              <h3>4 · ${de ? "Wie lange, wie oft, wann weg?" : "Duration, repeat, dismiss"}</h3>

              <div class="field">
                <label>${de ? "Anzeigen" : "Display"}</label>
                <div class="row">
                  ${(
                    [
                      ["once", de ? "Einmal kurz" : "Once briefly"],
                      ["hold", de ? "Stehen lassen, bis ich es wegdrücke" : "Hold until dismissed"],
                      ["while_active", de ? "Solange der Auslöser zutrifft" : "While trigger active"],
                    ] as const
                  ).map(
                    ([mode, label]) => html`
                      <button
                        class="pill ${beh.display_mode === mode ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...beh, display_mode: mode } })}
                      >
                        ${label}
                      </button>
                    `
                  )}
                </div>
              </div>

              ${beh.display_mode === "once"
                ? html`
                    <div class="field">
                      <div class="between">
                        <label>${de ? "Dauer" : "Duration"}</label>
                        <strong>${beh.duration_s} s</strong>
                      </div>
                      <input
                        type="range"
                        min="3"
                        max="60"
                        .value=${String(beh.duration_s)}
                        @input=${(e: Event) =>
                          this._patch({
                            behavior: {
                              ...beh,
                              duration_s: Number((e.target as HTMLInputElement).value),
                            },
                          })}
                      />
                    </div>
                  `
                : ""}

              <div class="field">
                <label>${de ? "Wiederholen" : "Repeat"}</label>
                <div class="row">
                  ${(
                    [
                      ["none", de ? "Nein" : "No"],
                      ["interval", de ? "In Abständen erinnern" : "Remind at intervals"],
                      ["every_trigger", de ? "Bei jeder neuen Auslösung" : "On every trigger"],
                    ] as const
                  ).map(
                    ([mode, label]) => html`
                      <button
                        class="pill ${beh.repeat_mode === mode ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...beh, repeat_mode: mode } })}
                      >
                        ${label}
                      </button>
                    `
                  )}
                </div>
                ${beh.repeat_mode === "interval"
                  ? html`
                      <div class="row" style="margin-top:6px;">
                        <span>${de ? "alle" : "every"}</span>
                        <input
                          type="number"
                          min="1"
                          style="width:76px"
                          .value=${String(beh.repeat_interval_min)}
                          @input=${(e: Event) =>
                            this._patch({
                              behavior: {
                                ...beh,
                                repeat_interval_min: Number((e.target as HTMLInputElement).value) || 5,
                              },
                            })}
                        />
                        <span>min · ${de ? "höchstens" : "max"}</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          style="width:68px"
                          .value=${String(beh.repeat_max_count)}
                          @input=${(e: Event) =>
                            this._patch({
                              behavior: {
                                ...beh,
                                repeat_max_count: Number((e.target as HTMLInputElement).value) || 3,
                              },
                            })}
                        />
                        <span>×</span>
                      </div>
                    `
                  : ""}
              </div>

              <div class="field">
                <label>${de ? "Verschwinden" : "Dismiss"}</label>
                <div class="row">
                  ${(
                    [
                      ["after_duration", de ? "Nach der Anzeigedauer" : "After duration"],
                      ["on_state_change", de ? "Wenn sich der Zustand ändert" : "When state changes"],
                      ["on_button", de ? "Per Taste an der Uhr" : "On clock button"],
                      ["on_other_entity", de ? "Wenn eine andere Entität …" : "Other entity …"],
                    ] as const
                  ).map(
                    ([mode, label]) => html`
                      <button
                        class="pill ${beh.dismiss_mode === mode ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...beh, dismiss_mode: mode } })}
                      >
                        ${label}
                      </button>
                    `
                  )}
                </div>
                ${beh.dismiss_mode === "on_state_change"
                  ? html`
                      <input
                        type="text"
                        style="max-width:220px;margin-top:6px;"
                        placeholder=${de ? "Zielzustand, z. B. off" : "Target state, e.g. off"}
                        .value=${beh.dismiss_state}
                        @input=${(e: Event) =>
                          this._patch({
                            behavior: {
                              ...beh,
                              dismiss_state: (e.target as HTMLInputElement).value,
                            },
                          })}
                      />
                    `
                  : beh.dismiss_mode === "on_other_entity"
                    ? html`
                        <div class="row" style="margin-top:6px;">
                          <input
                            type="text"
                            style="max-width:220px"
                            placeholder="binary_sensor.andere"
                            .value=${beh.dismiss_entity_id}
                            @input=${(e: Event) =>
                              this._patch({
                                behavior: {
                                  ...beh,
                                  dismiss_entity_id: (e.target as HTMLInputElement).value,
                                },
                              })}
                          />
                          <input
                            type="text"
                            style="max-width:120px"
                            placeholder="off"
                            .value=${beh.dismiss_entity_state}
                            @input=${(e: Event) =>
                              this._patch({
                                behavior: {
                                  ...beh,
                                  dismiss_entity_state: (e.target as HTMLInputElement).value,
                                },
                              })}
                          />
                        </div>
                      `
                    : ""}
              </div>

              <div class="summary-box">
                ${this._preview?.summary || ""}
              </div>
            </div>

            <div class="card stack">
              <h3>5 · ${de ? "Wohin?" : "Target clocks"}</h3>
              <div class="row">
                <button
                  class="pill ${n.targets.mode === "all" ? "active" : ""}"
                  @click=${() => this._patch({ targets: { mode: "all", uids: [], area_ids: [] } })}
                >
                  ${de ? "Alle Uhren" : "All clocks"}
                </button>
                <button
                  class="pill ${n.targets.mode === "presence" ? "active" : ""}"
                  @click=${() =>
                    this._patch({ targets: { mode: "presence", uids: [], area_ids: [] } })}
                >
                  ${de ? "Wo ich gerade bin" : "Where I am"}
                </button>
                ${this.clocks.map((clk) => {
                  const selected =
                    n.targets.mode === "clocks" && n.targets.uids.includes(clk.uid);
                  return html`
                    <button
                      class="pill ${selected ? "active" : ""}"
                      @click=${() => {
                        const prev = n.targets.mode === "clocks" ? [...n.targets.uids] : [];
                        const next = prev.includes(clk.uid)
                          ? prev.filter((u) => u !== clk.uid)
                          : [...prev, clk.uid];
                        this._patch({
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

            <details>
              <summary>6 · ${de ? "Ruhe & Sonderfälle (erweitert)" : "Quiet hours & edge cases"}</summary>
              <div class="stack" style="margin-top:12px;">
                <div class="grid-2">
                  <div class="field">
                    <label>${de ? "Mindestabstand gegen Dauerfeuer (s)" : "Cooldown (s)"}</label>
                    <input
                      type="number"
                      min="0"
                      .value=${String(n.quiet.cooldown_s)}
                      @input=${(e: Event) =>
                        this._patch({
                          quiet: {
                            ...n.quiet,
                            cooldown_s: Number((e.target as HTMLInputElement).value) || 0,
                          },
                        })}
                    />
                  </div>
                  <div class="field">
                    <label>${de ? "Verhalten im Schlafmodus" : "Sleep mode behavior"}</label>
                    <select
                      .value=${n.quiet.sleep_behavior}
                      @change=${(e: Event) =>
                        this._patch({
                          quiet: {
                            ...n.quiet,
                            sleep_behavior: (e.target as HTMLSelectElement).value as
                              | "normal"
                              | "indicator_only"
                              | "suppress",
                          },
                        })}
                    >
                      <option value="normal">${de ? "Normal senden" : "Send normally"}</option>
                      <option value="indicator_only">
                        ${de ? "Nur Eck-Indikator zeigen" : "Corner indicator only"}
                      </option>
                      <option value="suppress">${de ? "Unterdrücken" : "Suppress"}</option>
                    </select>
                  </div>
                </div>
              </div>
            </details>
          </div>

          <div class="sticky-col">
            <div class="card stack">
              <h3>${de ? "Vorschau" : "Preview"}</h3>
              <awtrix-pixel-preview
                .text=${this._preview?.text || n.name || "Notification"}
                .color=${n.color}
              ></awtrix-pixel-preview>
              <p class="muted">
                ${de ? "So mit aktuellen Werten:" : "Live rendered:"}
                <strong>${this._preview?.text || "–"}</strong>
              </p>
              <button @click=${() => this._test(n)}>
                ${de ? "Jetzt testweise senden" : "Send test now"}
              </button>
              ${this.expertMode
                ? html`
                    <button
                      class="btn-ghost"
                      @click=${() => (this._showJinja = !this._showJinja)}
                    >
                      ${de ? "Erzeugtes Template zeigen (Experte)" : "Show generated template"}
                    </button>
                    ${this._showJinja
                      ? html`<code style="word-break:break-all;">${this._preview?.jinja}</code>`
                      : ""}
                  `
                : ""}
            </div>

            <div class="card stack">
              <div class="between">
                <h3>${de ? "Verlauf" : "History"}</h3>
                <span class="muted">${n.stats?.count_30d || itemHistory.length}× / 30d</span>
              </div>
              ${itemHistory.length === 0
                ? html`<p class="muted">${de ? "Noch keine Auslösungen." : "No deliveries yet."}</p>`
                : itemHistory.map(
                    (h) => html`
                      <div class="history-row">
                        <div class="between">
                          <span class="muted">${h.timestamp.slice(0, 16).replace("T", " ")}</span>
                          <span
                            class="badge ${h.status === "sent"
                              ? "badge-ok"
                              : h.status === "suppressed"
                                ? "badge-warn"
                                : "badge-err"}"
                          >
                            ${h.status}
                          </span>
                        </div>
                        <span>${h.rendered_text || h.reason || "–"}</span>
                        <div>
                          <button class="mini-btn" @click=${() => this._resend(h.id)}>
                            ${de ? "Erneut senden" : "Resend"}
                          </button>
                        </div>
                      </div>
                    `
                  )}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    if (this._editing) {
      return this._renderEditor();
    }
    const de = this.lang === "de";
    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${de ? "Notifications" : "Notifications"}</h1>
            <p class="muted">
              ${de
                ? "Ereignisse mit Bausteinen statt Jinja, Wiederholungen, Auto-Dismiss und Verlauf."
                : "Event notifications with drag-and-drop chips, reminders, auto-dismiss, and history."}
            </p>
          </div>
          <button class="btn-primary" @click=${() => this._openEditor(blankNotification())}>
            + ${de ? "Neue Notification" : "New notification"}
          </button>
        </div>

        ${this._loading
          ? html`<div class="card"><p class="muted">${de ? "Lade …" : "Loading …"}</p></div>`
          : html`
              <div class="grid-2">
                ${this._items.length === 0
                  ? html`
                      <div class="card stack">
                        <h3>${de ? "Noch keine Notifications angelegt" : "No notifications yet"}</h3>
                        <p class="muted">
                          ${de
                            ? "Lege z. B. „Wohnungstür offen“ oder „Klingel“ an – ganz ohne Jinja-Templates."
                            : "Create your first alert rule with drag-and-drop live-value chips."}
                        </p>
                        <div>
                          <button
                            class="btn-primary"
                            @click=${() => this._openEditor(blankNotification())}
                          >
                            + ${de ? "Erste Notification anlegen" : "Create first notification"}
                          </button>
                        </div>
                      </div>
                    `
                  : this._items.map(
                      (n) => html`
                        <div class="card card-hover stack" style="gap:10px;">
                          <div class="between">
                            <strong>${n.name}</strong>
                            <span class="badge ${n.enabled ? "badge-ok" : ""}">
                              ${n.stats?.count_30d || 0}× / 30d
                            </span>
                          </div>
                          <p class="muted">${n.preview?.summary}</p>
                          <awtrix-pixel-preview
                            .text=${n.preview?.text || n.name}
                            .color=${n.color}
                          ></awtrix-pixel-preview>
                          <div class="between">
                            <div class="row">
                              <button @click=${() => this._openEditor(n)}>
                                ${de ? "Bearbeiten" : "Edit"}
                              </button>
                              <button @click=${() => this._test(n)}>
                                ${de ? "Testen" : "Test"}
                              </button>
                            </div>
                            <button class="btn-danger" @click=${() => n.id && this._delete(n.id)}>
                              ${de ? "Löschen" : "Delete"}
                            </button>
                          </div>
                        </div>
                      `
                    )}
              </div>

              <div class="card stack">
                <h3>${de ? "Gesamtverlauf (zuletzt gesendet)" : "Global delivery history"}</h3>
                ${this._history.length === 0
                  ? html`<p class="muted">${de ? "Noch keine Einträge im Verlauf." : "No history entries yet."}</p>`
                  : this._history.slice(0, 15).map(
                      (h) => html`
                        <div class="history-row">
                          <div class="between">
                            <strong>${h.rendered_text || h.item_id}</strong>
                            <div class="row">
                              <span class="muted">${h.timestamp.slice(0, 16).replace("T", " ")}</span>
                              <span
                                class="badge ${h.status === "sent"
                                  ? "badge-ok"
                                  : h.status === "suppressed"
                                    ? "badge-warn"
                                    : "badge-err"}"
                              >
                                ${h.status}
                              </span>
                              <button class="mini-btn" @click=${() => this._resend(h.id)}>
                                ${de ? "Erneut" : "Resend"}
                              </button>
                            </div>
                          </div>
                          ${h.reason ? html`<span class="muted">${h.reason}</span>` : ""}
                        </div>
                      `
                    )}
              </div>
            `}
      </div>
    `;
  }
}
