import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { Lang, t } from "../i18n";
import { sharedStyles } from "../styles";
import type { ClockSnapshot, HomeAssistant, LogEntry } from "../types";
import "../components/pixel-preview";

@customElement("awtrix-clock-detail-view")
export class AwtrixClockDetailView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";
  @property({ attribute: false }) clock!: ClockSnapshot;
  @property({ type: Boolean }) expertMode = false;

  @state() private _testText = "";
  @state() private _sendingTest = false;
  @state() private _updatingFw = false;
  @state() private _rotatingAuth = false;
  @state() private _creds: { auth_user: string; auth_pass: string; auth_enabled: boolean } | null =
    null;
  @state() private _loadingCreds = false;
  @state() private _logs: LogEntry[] = [];
  @state() private _logsTotal = 0;
  @state() private _logLevel = "";
  @state() private _logSearch = "";
  @state() private _logLimit = 50;

  static styles = [
    sharedStyles,
    css`
      .detail-grid {
        display: grid;
        grid-template-columns: 1.1fr 0.9fr;
        gap: 16px;
      }
      @media (max-width: 900px) {
        .detail-grid {
          grid-template-columns: 1fr;
        }
      }
      .app-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        flex-wrap: wrap;
      }
      .log-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 360px;
        overflow-y: auto;
      }
      .log-row {
        display: grid;
        grid-template-columns: auto auto 1fr;
        gap: 10px;
        align-items: baseline;
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--af-surface);
        border: 1px solid var(--af-border);
        font-size: 0.84rem;
      }
      .log-row.error {
        border-color: color-mix(in srgb, var(--af-error) 50%, transparent);
      }
      .log-row.warning {
        border-color: color-mix(in srgb, var(--af-warning) 50%, transparent);
      }
      @media (max-width: 600px) {
        .log-row {
          grid-template-columns: 1fr;
          gap: 4px;
        }
      }
    `,
  ];

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("clock") && this.clock) {
      void this._loadLogs();
    }
  }

  private async _loadLogs(): Promise<void> {
    if (!this.hass || !this.clock) return;
    try {
      const res = await this.hass.callWS<{ items: LogEntry[]; total: number }>({
        type: "awtrix_fleet/logs/query",
        uid: this.clock.uid,
        level: this._logLevel || null,
        search: this._logSearch.trim() || null,
        limit: this._logLimit,
        offset: 0,
      });
      this._logs = res.items;
      this._logsTotal = res.total;
    } catch {
      // Ignore transient query errors
    }
  }

  private async _sendTest(): Promise<void> {
    const text = this._testText.trim() || t(this.lang, "test_placeholder");
    this._sendingTest = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/test_message",
        uid: this.clock.uid,
        text,
      });
      this._toast("✓ Gesendet");
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._sendingTest = false;
    }
  }

  private _confirmFirmwareUpdate(): void {
    const msg = this.clock.breaking_warning
      ? `${this.clock.breaking_warning}\n\nFirmware auf ${this.clock.latest_version} aktualisieren?`
      : `Firmware auf ${this.clock.latest_version} aktualisieren? Die Uhr startet danach neu.`;
    this.dispatchEvent(
      new CustomEvent("request-confirm", {
        detail: {
          message: msg,
          onConfirm: () => void this._installFirmware(),
        },
        bubbles: true,
        composed: true,
      })
    );
  }

  private async _installFirmware(): Promise<void> {
    this._updatingFw = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/update_firmware",
        uid: this.clock.uid,
      });
      this._toast("✓ Firmware aktualisiert");
      this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: true, composed: true }));
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._updatingFw = false;
    }
  }

  private _confirmRotateAuth(): void {
    this.dispatchEvent(
      new CustomEvent("request-confirm", {
        detail: {
          message: "Neue zufällige Zugangsdaten für diese Uhr erzeugen und direkt anwenden?",
          onConfirm: () => void this._rotateAuth(),
        },
        bubbles: true,
        composed: true,
      })
    );
  }

  private async _rotateAuth(): Promise<void> {
    this._rotatingAuth = true;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/rotate_auth",
        uid: this.clock.uid,
      });
      this._creds = null;
      this._toast("✓ Zugangsdaten erneuert");
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._rotatingAuth = false;
    }
  }

  private async _toggleCredentials(): Promise<void> {
    if (this._creds) {
      this._creds = null;
      return;
    }
    this._loadingCreds = true;
    try {
      this._creds = await this.hass.callWS<{
        auth_user: string;
        auth_pass: string;
        auth_enabled: boolean;
      }>({
        type: "awtrix_fleet/clock/credentials",
        uid: this.clock.uid,
      });
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._loadingCreds = false;
    }
  }

  private async _copyText(value: string, label: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this._toast(`✓ ${label} kopiert`);
    } catch {
      this._toast(`${label}: ${value}`);
    }
  }

  private _toast(message: string, isError = false): void {
    this.dispatchEvent(
      new CustomEvent("toast", {
        detail: { message, isError },
        bubbles: true,
        composed: true,
      })
    );
  }

  render() {
    const c = this.clock;
    const width = c.display_size?.[0] ?? 32;
    const height = c.display_size?.[1] ?? 8;
    const cmdErrors = Object.values(c.command_errors || {});

    return html`
      <div class="stack">
        <div class="between">
          <div class="row">
            <button
              @click=${() =>
                this.dispatchEvent(new CustomEvent("back", { bubbles: true, composed: true }))}
            >
              ← ${t(this.lang, "back_to_clocks")}
            </button>
            <h1>${c.device_name || c.hostname || c.uid}</h1>
            <span class="badge ${c.online ? "badge-ok" : "badge-err"}">
              <span class="dot"></span>
              ${c.online ? t(this.lang, "online") : t(this.lang, "offline")}
            </span>
          </div>
          <a class="btn" href=${c.web_ui_url} target="_blank" rel="noopener">
            ${t(this.lang, "firmware_webui")} ↗
          </a>
        </div>

        ${cmdErrors.length > 0
          ? html`
              <div class="banner banner-err stack">
                <strong>Abgelehnte Befehle an dieser Uhr:</strong>
                ${cmdErrors.map(
                  (e) => html`<div><code>${String(e.cmd || "")}</code>: ${String(e.message || "")}</div>`
                )}
              </div>
            `
          : ""}

        <div class="detail-grid">
          <div class="card stack">
            <h2>${t(this.lang, "active_app")}</h2>
            <awtrix-pixel-preview
              .width=${width}
              .height=${height}
              .online=${c.online}
              .text=${this._testText || c.active_app || "Time"}
              .label=${c.active_app ? `${t(this.lang, "active_app")}: ${c.active_app}` : c.mqtt_prefix}
            ></awtrix-pixel-preview>

            ${c.active_app_sources.length > 0
              ? html`
                  <div class="banner banner-accent between">
                    <span>
                      ${t(this.lang, "source_label")}:
                      <strong>${c.active_app_sources[0].name}</strong>
                    </span>
                    <a class="btn" href=${c.active_app_sources[0].edit_url}>
                      ${t(this.lang, "inventory_open_editor")}
                    </a>
                  </div>
                `
              : ""}

            <div class="row">
              <input
                type="text"
                style="flex:1; min-width:180px;"
                aria-label=${t(this.lang, "test_on_clock")}
                placeholder=${t(this.lang, "test_placeholder")}
                .value=${this._testText}
                @input=${(e: Event) => (this._testText = (e.target as HTMLInputElement).value)}
              />
              <button
                class="btn-primary"
                ?disabled=${this._sendingTest || !c.online}
                @click=${this._sendTest}
              >
                ${t(this.lang, "send_test")}
              </button>
            </div>
          </div>

          <div class="stack">
            <div class="card stack">
              <div class="between">
                <h2>${t(this.lang, "firmware_title")}</h2>
                <span class="badge ${c.update_available ? "badge-warn" : "badge-ok"}">
                  ${c.version || "?"}
                  ${c.update_available && c.latest_version ? ` → ${c.latest_version}` : ""}
                </span>
              </div>
              ${c.breaking_warning
                ? html`<div class="banner banner-warn">${c.breaking_warning}</div>`
                : ""}
              <div class="row">
                ${c.update_available && c.ota_supported
                  ? html`
                      <button
                        class="btn-primary"
                        ?disabled=${this._updatingFw || !c.online}
                        @click=${this._confirmFirmwareUpdate}
                      >
                        ${this._updatingFw
                          ? t(this.lang, "firmware_installing")
                          : t(this.lang, "firmware_install")}
                      </button>
                    `
                  : html`<span class="muted">
                      ${c.update_available
                        ? "OTA-Datei nicht eindeutig – bitte im Web-UI aktualisieren."
                        : t(this.lang, "up_to_date")}
                    </span>`}
              </div>
            </div>

            <div class="card stack">
              <div class="between">
                <h2>${t(this.lang, "security_title")}</h2>
                <span class="badge ${c.auth_enabled ? "badge-ok" : "badge-warn"}">
                  ${c.auth_enabled
                    ? t(this.lang, "security_active")
                    : t(this.lang, "security_inactive")}
                </span>
              </div>
              <div class="row">
                ${c.auth_enabled
                  ? html`
                      <button
                        ?disabled=${this._loadingCreds}
                        @click=${this._toggleCredentials}
                      >
                        ${this._creds
                          ? this.lang === "de"
                            ? "🙈 Login ausblenden"
                            : "🙈 Hide login"
                          : this.lang === "de"
                            ? "👁️ Web-UI Login anzeigen"
                            : "👁️ Show Web-UI login"}
                      </button>
                    `
                  : ""}
                <button
                  ?disabled=${this._rotatingAuth || !c.online}
                  @click=${this._confirmRotateAuth}
                >
                  🔑 ${t(this.lang, "rotate_auth")}
                </button>
              </div>
              ${this._creds && this._creds.auth_enabled
                ? html`
                    <div class="stack" style="gap:8px; padding:12px; border-radius:10px; background:var(--af-surface); border:1px solid var(--af-border);">
                      <div class="between">
                        <span>
                          <span class="muted">${this.lang === "de" ? "Benutzer:" : "User:"}</span>
                          <code>${this._creds.auth_user}</code>
                        </span>
                        <button
                          style="min-height:34px; padding:0 10px;"
                          @click=${() => this._copyText(this._creds!.auth_user, "Benutzername")}
                        >
                          📋 ${this.lang === "de" ? "Kopieren" : "Copy"}
                        </button>
                      </div>
                      <div class="between">
                        <span>
                          <span class="muted">${this.lang === "de" ? "Passwort:" : "Password:"}</span>
                          <code>${this._creds.auth_pass}</code>
                        </span>
                        <button
                          style="min-height:34px; padding:0 10px;"
                          @click=${() => this._copyText(this._creds!.auth_pass, "Passwort")}
                        >
                          📋 ${this.lang === "de" ? "Kopieren" : "Copy"}
                        </button>
                      </div>
                    </div>
                  `
                : ""}
            </div>
          </div>
        </div>

        <div class="card stack">
          <h2>${t(this.lang, "rotation_title")}</h2>
          ${c.apps.length === 0
            ? html`<p class="muted">Aktuelle Rotation wird geladen oder über die Uhr abgerufen.</p>`
            : c.apps.map(
                (app) => html`
                  <div class="app-row">
                    <div class="row">
                      <strong>${app.name}</strong>
                      ${app.type ? html`<span class="badge">${app.type}</span>` : ""}
                      ${app.sources?.length
                        ? html`<span class="badge badge-accent">
                            ${t(this.lang, "source_label")}: ${app.sources[0].name}
                          </span>`
                        : ""}
                    </div>
                    ${app.sources?.length
                      ? html`<a class="btn" href=${app.sources[0].edit_url}>
                          ${t(this.lang, "inventory_open_editor")}
                        </a>`
                      : ""}
                  </div>
                `
              )}
        </div>

        <div class="card stack">
          <div class="between">
            <h2>${t(this.lang, "logs_title")} (${this._logsTotal})</h2>
            <div class="row">
              <select
                aria-label="Log-Level"
                style="width:auto; min-width:140px;"
                .value=${this._logLevel}
                @change=${(e: Event) => {
                  this._logLevel = (e.target as HTMLSelectElement).value;
                  void this._loadLogs();
                }}
              >
                <option value="">${t(this.lang, "logs_all_levels")}</option>
                <option value="error">Error</option>
                <option value="warning">Warning</option>
                <option value="info">Info</option>
              </select>
              <input
                type="search"
                style="width:220px;"
                placeholder=${t(this.lang, "logs_search")}
                .value=${this._logSearch}
                @input=${(e: Event) => {
                  this._logSearch = (e.target as HTMLInputElement).value;
                  void this._loadLogs();
                }}
              />
            </div>
          </div>

          ${this._logs.length === 0
            ? html`<p class="muted">${t(this.lang, "logs_empty")}</p>`
            : html`
                <div class="log-list">
                  ${this._logs.map(
                    (entry) => html`
                      <div class="log-row ${entry.level}">
                        <span class="muted">${entry.timestamp.slice(11, 19)}</span>
                        <span
                          class="badge ${entry.level === "error"
                            ? "badge-err"
                            : entry.level === "warning"
                              ? "badge-warn"
                              : ""}"
                        >
                          ${entry.level.toUpperCase()}
                        </span>
                        <code>${entry.message}</code>
                      </div>
                    `
                  )}
                </div>
                ${this._logs.length < this._logsTotal
                  ? html`
                      <button
                        @click=${() => {
                          this._logLimit += 50;
                          void this._loadLogs();
                        }}
                      >
                        ${t(this.lang, "logs_load_more")}
                      </button>
                    `
                  : ""}
              `}
        </div>

        ${this.expertMode
          ? html`
              <details open>
                <summary>${t(this.lang, "expert_section")}</summary>
                <p class="muted" style="margin-top:8px;">
                  MQTT Prefix: <code>${c.mqtt_prefix}</code> · Host: <code>${c.host}:${c.port}</code> · UID: <code>${c.uid}</code>
                </p>
                <pre>${JSON.stringify({ device: c.device, settings: c.settings, capabilities: c.capabilities }, null, 2)}</pre>
              </details>
            `
          : ""}
      </div>
    `;
  }
}
