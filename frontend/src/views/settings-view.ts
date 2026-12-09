import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { Lang, t } from "../i18n";
import { sharedStyles } from "../styles";
import type { FleetOptions, HomeAssistant } from "../types";

@customElement("awtrix-settings-view")
export class AwtrixSettingsView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";
  @property({ attribute: false }) options!: FleetOptions;
  @property({ attribute: false }) storage: {
    yaml_mirror: string;
    database: string;
    icons_dir: string;
  } = { yaml_mirror: "", database: "", icons_dir: "" };

  @state() private _retention = 30;
  @state() private _expertMode = false;
  @state() private _mqttHost = "";
  @state() private _mqttPort = 1883;
  @state() private _mqttUser = "";
  @state() private _mqttPass = "";
  @state() private _udpBroadcast = "192.168.99.255";
  @state() private _sleepModeEntity = "input_boolean.schlafmodus";
  @state() private _dirty = false;
  @state() private _saving = false;

  static styles = [
    sharedStyles,
    css`
      .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        min-height: 44px;
      }
      .toggle-row input {
        width: 22px;
        height: 22px;
      }
    `,
  ];

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("options") && this.options && !this._dirty) {
      this._retention = this.options.log_retention_days;
      this._expertMode = this.options.expert_mode;
      this._mqttHost = this.options.mqtt_host;
      this._mqttPort = this.options.mqtt_port;
      this._mqttUser = this.options.mqtt_user;
      this._udpBroadcast = this.options.udp_broadcast;
      this._sleepModeEntity = this.options.sleep_mode_entity || "input_boolean.schlafmodus";
    }
  }

  private _markDirty(): void {
    this._dirty = true;
  }

  private async _save(): Promise<void> {
    this._saving = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/settings/update",
        log_retention_days: this._retention,
        expert_mode: this._expertMode,
        mqtt_host: this._mqttHost,
        mqtt_port: this._mqttPort,
        mqtt_user: this._mqttUser,
        mqtt_pass: this._mqttPass,
        udp_broadcast: this._udpBroadcast,
        sleep_mode_entity: this._sleepModeEntity,
      });
      this._dirty = false;
      this._mqttPass = "";
      this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: t(this.lang, "settings_saved") },
          bubbles: true,
          composed: true,
        })
      );
      this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: true, composed: true }));
    } catch (err: unknown) {
      this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: err instanceof Error ? err.message : String(err), isError: true },
          bubbles: true,
          composed: true,
        })
      );
    } finally {
      this._saving = false;
    }
  }

  render() {
    return html`
      <div class="stack" style="max-width:760px;">
        <div>
          <h1>${t(this.lang, "settings_title")}</h1>
          <p class="muted">${t(this.lang, "settings_subtitle")}</p>
        </div>

        ${this._dirty
          ? html`<div class="banner banner-warn">${t(this.lang, "settings_unsaved")}</div>`
          : ""}

        <div class="card stack">
          <div class="field">
            <label for="set-ret">${t(this.lang, "settings_retention")}</label>
            <input
              id="set-ret"
              type="number"
              min="1"
              max="365"
              .value=${String(this._retention)}
              @input=${(e: Event) => {
                this._retention = Number((e.target as HTMLInputElement).value) || 30;
                this._markDirty();
              }}
            />
            <span class="muted">${t(this.lang, "settings_retention_help")}</span>
          </div>

          <div class="field">
            <label for="set-sleep">
              ${this.lang === "de" ? "Schlafmodus-Schalter (Ruhezeit)" : "Sleep mode entity"}
            </label>
            <input
              id="set-sleep"
              type="text"
              placeholder="input_boolean.schlafmodus"
              .value=${this._sleepModeEntity}
              @input=${(e: Event) => {
                this._sleepModeEntity = (e.target as HTMLInputElement).value;
                this._markDirty();
              }}
            />
            <span class="muted">
              ${this.lang === "de"
                ? "Wenn dieser Schalter aktiv ist, greifen Ruhe-Regeln bei Inhalten und Notifications."
                : "When this entity is on, quiet rules apply to feeds and notifications."}
            </span>
          </div>

          <label class="toggle-row">
            <div>
              <strong>${t(this.lang, "settings_expert")}</strong>
              <p class="muted">${t(this.lang, "settings_expert_help")}</p>
            </div>
            <input
              type="checkbox"
              aria-label=${t(this.lang, "settings_expert")}
              .checked=${this._expertMode}
              @change=${(e: Event) => {
                this._expertMode = (e.target as HTMLInputElement).checked;
                this._markDirty();
              }}
            />
          </label>
        </div>

        <details>
          <summary>${t(this.lang, "settings_advanced")}</summary>
          <div class="stack" style="margin-top:14px;">
            <div class="field">
              <label for="set-mhost">${t(this.lang, "settings_mqtt_host")}</label>
              <input
                id="set-mhost"
                type="text"
                placeholder="192.168.42.10"
                .value=${this._mqttHost}
                @input=${(e: Event) => {
                  this._mqttHost = (e.target as HTMLInputElement).value;
                  this._markDirty();
                }}
              />
            </div>
            <div class="field">
              <label for="set-mport">${t(this.lang, "settings_mqtt_port")}</label>
              <input
                id="set-mport"
                type="number"
                .value=${String(this._mqttPort)}
                @input=${(e: Event) => {
                  this._mqttPort = Number((e.target as HTMLInputElement).value) || 1883;
                  this._markDirty();
                }}
              />
            </div>
            <div class="field">
              <label for="set-muser">${t(this.lang, "settings_mqtt_user")}</label>
              <input
                id="set-muser"
                type="text"
                .value=${this._mqttUser}
                @input=${(e: Event) => {
                  this._mqttUser = (e.target as HTMLInputElement).value;
                  this._markDirty();
                }}
              />
            </div>
            <div class="field">
              <label for="set-mpass">${t(this.lang, "settings_mqtt_pass")}</label>
              <input
                id="set-mpass"
                type="password"
                placeholder=${this.options?.has_mqtt_pass ? "••••••••" : ""}
                .value=${this._mqttPass}
                @input=${(e: Event) => {
                  this._mqttPass = (e.target as HTMLInputElement).value;
                  this._markDirty();
                }}
              />
            </div>
            <div class="field">
              <label for="set-udp">${t(this.lang, "settings_udp")}</label>
              <input
                id="set-udp"
                type="text"
                .value=${this._udpBroadcast}
                @input=${(e: Event) => {
                  this._udpBroadcast = (e.target as HTMLInputElement).value;
                  this._markDirty();
                }}
              />
            </div>
            <div>
              <strong>${t(this.lang, "settings_storage")}</strong>
              <p class="muted">YAML: <code>${this.storage.yaml_mirror}</code></p>
              <p class="muted">SQLite: <code>${this.storage.database}</code></p>
              <p class="muted">Icons: <code>${this.storage.icons_dir}</code></p>
            </div>
          </div>
        </details>

        <div class="row">
          <button
            class="btn-primary"
            ?disabled=${this._saving || !this._dirty}
            @click=${this._save}
          >
            ${t(this.lang, "settings_save")}
          </button>
        </div>
      </div>
    `;
  }
}
