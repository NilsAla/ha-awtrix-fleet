import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { Lang, t } from "../i18n";
import { sharedStyles } from "../styles";
import type {
  AreaItem,
  DiscoveredClock,
  HomeAssistant,
  WizardDiffResult,
  WizardInspectResult,
  WizardSuggestion,
} from "../types";

@customElement("awtrix-wizard-view")
export class AwtrixWizardView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";
  @property({ attribute: false }) areas: AreaItem[] = [];
  @property({ attribute: false }) initialClock: DiscoveredClock | null = null;

  @state() private _step = 0; // 0=connect/inspect, 1=room/name, 2=review/diff, 3=done
  @state() private _host = "";
  @state() private _port = 80;
  @state() private _currentAuthUser = "";
  @state() private _currentAuthPass = "";
  @state() private _inspecting = false;
  @state() private _inspectData: WizardInspectResult | null = null;

  @state() private _areaId = "";
  @state() private _position = "";
  @state() private _roomCode = "";
  @state() private _deviceName = "";
  @state() private _hostname = "";
  @state() private _mqttPrefix = "";
  @state() private _enableAuth = true;
  @state() private _suggestion: WizardSuggestion | null = null;

  @state() private _diff: WizardDiffResult | null = null;
  @state() private _applying = false;
  @state() private _applyResult: {
    ok: boolean;
    rolled_back: boolean;
    error?: string | null;
    cleaned_mqtt_entities?: string[];
  } | null = null;
  @state() private _error = "";

  static styles = [
    sharedStyles,
    css`
      .stepper {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .step-pill {
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 600;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-muted);
      }
      .step-pill.active {
        background: var(--af-primary);
        border-color: var(--af-primary);
        color: var(--af-primary-text);
      }
      .step-pill.done {
        border-color: var(--af-success);
        color: var(--af-success);
      }
      .diff-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.88rem;
      }
      .diff-table th,
      .diff-table td {
        text-align: left;
        padding: 8px 10px;
        border-bottom: 1px solid var(--af-border);
      }
      .checkbox-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 44px;
        cursor: pointer;
      }
      .checkbox-row input {
        width: 20px;
        height: 20px;
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    if (this.initialClock?.host) {
      this._host = this.initialClock.host;
      this._port = this.initialClock.port || 80;
    }
  }

  private async _inspect(): Promise<void> {
    if (!this._host.trim()) return;
    this._inspecting = true;
    this._error = "";
    try {
      const res = await this.hass.callWS<WizardInspectResult>({
        type: "awtrix_fleet/wizard/inspect",
        host: this._host.trim(),
        port: this._port,
        auth_user: this._currentAuthUser,
        auth_pass: this._currentAuthPass,
      });
      this._inspectData = res;
      this._step = 1;
      if (this.areas.length > 0 && !this._areaId) {
        this._areaId = this.areas[0].area_id;
        await this._refreshSuggestion();
      }
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
    } finally {
      this._inspecting = false;
    }
  }

  private async _identify(): Promise<void> {
    if (!this._inspectData) return;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/identify",
        host: this._inspectData.host,
        port: this._inspectData.port,
        label: this._roomCode ? `${this._roomCode.toUpperCase()} HIER` : "AWTRIX FLEET",
      });
      this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: t(this.lang, "identifying") },
          bubbles: true,
          composed: true,
        })
      );
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
    }
  }

  private async _refreshSuggestion(): Promise<void> {
    const area = this.areas.find((a) => a.area_id === this._areaId);
    try {
      const sug = await this.hass.callWS<WizardSuggestion>({
        type: "awtrix_fleet/wizard/suggest",
        area_id: this._areaId || null,
        area_name: area?.name || "",
        position: this._position,
        uid: this._inspectData?.uid || null,
      });
      this._suggestion = sug;
      this._roomCode = sug.room_code;
      this._deviceName = sug.device_name;
      this._hostname = sug.hostname;
      this._mqttPrefix = sug.mqtt_prefix;
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
    }
  }

  private async _loadPlan(): Promise<void> {
    if (!this._inspectData) return;
    this._error = "";
    try {
      this._diff = await this.hass.callWS<WizardDiffResult>({
        type: "awtrix_fleet/wizard/plan",
        current_system: this._inspectData.system,
        hostname: this._hostname,
        mqtt_prefix: this._mqttPrefix,
        enable_auth: this._enableAuth,
      });
      this._step = 2;
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
    }
  }

  private async _apply(): Promise<void> {
    if (!this._inspectData) return;
    this._applying = true;
    this._error = "";
    try {
      const res = await this.hass.callWS<{
        ok: boolean;
        rolled_back: boolean;
        error?: string | null;
        cleaned_mqtt_entities?: string[];
      }>({
        type: "awtrix_fleet/wizard/apply",
        uid: this._inspectData.uid,
        host: this._inspectData.host,
        port: this._inspectData.port,
        room_code: this._roomCode,
        position: this._position,
        area_id: this._areaId || null,
        device_name: this._deviceName,
        hostname: this._hostname,
        mqtt_prefix: this._mqttPrefix,
        enable_auth: this._enableAuth,
        current_auth_user: this._currentAuthUser,
        current_auth_pass: this._currentAuthPass,
      });
      this._applyResult = res;
      this._step = 3;
      if (res.ok) {
        this.dispatchEvent(new CustomEvent("wizard-done", { bubbles: true, composed: true }));
      }
    } catch (err: unknown) {
      this._error = err instanceof Error ? err.message : String(err);
    } finally {
      this._applying = false;
    }
  }

  private _close(): void {
    this.dispatchEvent(new CustomEvent("wizard-cancel", { bubbles: true, composed: true }));
  }

  render() {
    const steps = [
      t(this.lang, "wizard_step_connect"),
      t(this.lang, "wizard_step_room"),
      t(this.lang, "wizard_step_review"),
      t(this.lang, "wizard_step_done"),
    ];
    const title = this._inspectData?.is_adoption
      ? t(this.lang, "wizard_adopt_title")
      : t(this.lang, "wizard_title");

    return html`
      <div class="card stack">
        <div class="between">
          <h2>${title}</h2>
          <button class="btn-ghost" @click=${this._close} aria-label=${t(this.lang, "close")}>
            ✕ ${t(this.lang, "close")}
          </button>
        </div>

        <div class="stepper" role="list">
          ${steps.map(
            (label, idx) => html`
              <span
                role="listitem"
                class="step-pill ${idx === this._step ? "active" : idx < this._step ? "done" : ""}"
              >
                ${label}
              </span>
            `
          )}
        </div>

        ${this._error ? html`<div class="banner banner-err">${this._error}</div>` : ""}

        ${this._step === 0
          ? html`
              <div class="stack">
                <div class="field">
                  <label for="wiz-ip">${t(this.lang, "wizard_ip_label")}</label>
                  <input
                    id="wiz-ip"
                    type="text"
                    placeholder="192.168.99.157"
                    .value=${this._host}
                    @input=${(e: Event) => (this._host = (e.target as HTMLInputElement).value)}
                  />
                </div>
                <details>
                  <summary>${t(this.lang, "settings_advanced")}</summary>
                  <div class="stack" style="margin-top:12px;">
                    <div class="field">
                      <label for="wiz-port">HTTP-Port</label>
                      <input
                        id="wiz-port"
                        type="number"
                        .value=${String(this._port)}
                        @input=${(e: Event) =>
                          (this._port = Number((e.target as HTMLInputElement).value) || 80)}
                      />
                    </div>
                    <div class="field">
                      <label for="wiz-auth-u">HTTP-Benutzer (falls bereits geschützt)</label>
                      <input
                        id="wiz-auth-u"
                        type="text"
                        .value=${this._currentAuthUser}
                        @input=${(e: Event) =>
                          (this._currentAuthUser = (e.target as HTMLInputElement).value)}
                      />
                    </div>
                    <div class="field">
                      <label for="wiz-auth-p">HTTP-Passwort (falls bereits geschützt)</label>
                      <input
                        id="wiz-auth-p"
                        type="password"
                        .value=${this._currentAuthPass}
                        @input=${(e: Event) =>
                          (this._currentAuthPass = (e.target as HTMLInputElement).value)}
                      />
                    </div>
                  </div>
                </details>
                <div class="row">
                  <button
                    class="btn-primary"
                    ?disabled=${this._inspecting || !this._host.trim()}
                    @click=${this._inspect}
                  >
                    ${this._inspecting ? "…" : t(this.lang, "wizard_inspect_btn")}
                  </button>
                  <button @click=${this._close}>${t(this.lang, "cancel")}</button>
                </div>
              </div>
            `
          : ""}

        ${this._step === 1 && this._inspectData
          ? html`
              <div class="stack">
                <div class="banner banner-accent between">
                  <div>
                    <strong>${String(this._inspectData.device.boardType || "AWTRIX NG")}</strong>
                    · NG ${String(this._inspectData.device.version || "?")} · UID
                    <code>${this._inspectData.uid}</code>
                  </div>
                  <button @click=${this._identify}>💡 ${t(this.lang, "identify")}</button>
                </div>

                <div class="field">
                  <label for="wiz-area">${t(this.lang, "wizard_room_label")}</label>
                  <select
                    id="wiz-area"
                    .value=${this._areaId}
                    @change=${async (e: Event) => {
                      this._areaId = (e.target as HTMLSelectElement).value;
                      await this._refreshSuggestion();
                    }}
                  >
                    <option value="">–</option>
                    ${this.areas.map(
                      (a) => html`<option value=${a.area_id}>${a.name}</option>`
                    )}
                  </select>
                </div>

                <div class="field">
                  <label for="wiz-pos">${t(this.lang, "wizard_position_label")}</label>
                  <input
                    id="wiz-pos"
                    type="text"
                    .value=${this._position}
                    @input=${async (e: Event) => {
                      this._position = (e.target as HTMLInputElement).value;
                      await this._refreshSuggestion();
                    }}
                  />
                </div>

                <div class="field">
                  <label for="wiz-name">${t(this.lang, "wizard_name_label")}</label>
                  <input
                    id="wiz-name"
                    type="text"
                    .value=${this._deviceName}
                    @input=${(e: Event) =>
                      (this._deviceName = (e.target as HTMLInputElement).value)}
                  />
                </div>

                <div class="field">
                  <label for="wiz-prefix">${t(this.lang, "wizard_netname_label")}</label>
                  <input
                    id="wiz-prefix"
                    type="text"
                    .value=${this._mqttPrefix}
                    @input=${(e: Event) => {
                      const val = (e.target as HTMLInputElement).value;
                      this._mqttPrefix = val;
                      this._hostname = val;
                    }}
                  />
                  <span class="muted">${t(this.lang, "wizard_netname_help")}</span>
                </div>

                ${this._suggestion?.collision
                  ? html`<div class="banner banner-warn">
                      ${t(this.lang, "wizard_collision_warn")}
                    </div>`
                  : ""}

                <label class="checkbox-row">
                  <input
                    type="checkbox"
                    .checked=${this._enableAuth}
                    @change=${(e: Event) =>
                      (this._enableAuth = (e.target as HTMLInputElement).checked)}
                  />
                  <span>${t(this.lang, "wizard_auth_label")}</span>
                </label>

                <div class="row">
                  <button @click=${() => (this._step = 0)}>${t(this.lang, "back")}</button>
                  <button
                    class="btn-primary"
                    ?disabled=${!this._mqttPrefix.trim() || !this._deviceName.trim()}
                    @click=${this._loadPlan}
                  >
                    ${t(this.lang, "next")}
                  </button>
                </div>
              </div>
            `
          : ""}

        ${this._step === 2 && this._diff
          ? html`
              <div class="stack">
                <h3>${t(this.lang, "wizard_diff_title")}</h3>
                <table class="diff-table">
                  <thead>
                    <tr>
                      <th>Feld</th>
                      <th>Vorher</th>
                      <th>Nachher</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${Object.entries(this._diff.system_changes).map(
                      ([key, change]) => html`
                        <tr>
                          <td><code>${key}</code></td>
                          <td class="muted">${String(change.old ?? "–")}</td>
                          <td><strong>${String(change.new ?? "–")}</strong></td>
                        </tr>
                      `
                    )}
                  </tbody>
                </table>

                ${this._diff.migration_warnings.length > 0
                  ? html`
                      <div class="banner banner-warn stack">
                        <strong>${t(this.lang, "wizard_migration_warn")}</strong>
                        ${this._diff.migration_warnings.map(
                          (w) => html`
                            <div class="between">
                              <span>${w.name} (<code>${w.old_prefix}</code>)</span>
                              <a class="btn" href=${w.edit_url}>${t(this.lang, "inventory_open_editor")}</a>
                            </div>
                          `
                        )}
                      </div>
                    `
                  : ""}

                <div class="row">
                  <button @click=${() => (this._step = 1)} ?disabled=${this._applying}>
                    ${t(this.lang, "back")}
                  </button>
                  <button class="btn-primary" ?disabled=${this._applying} @click=${this._apply}>
                    ${this._applying
                      ? t(this.lang, "wizard_applying")
                      : t(this.lang, "wizard_apply_btn")}
                  </button>
                </div>
              </div>
            `
          : ""}

        ${this._step === 3 && this._applyResult
          ? html`
              <div class="stack">
                ${this._applyResult.ok
                  ? html`
                      <div class="banner banner-accent">
                        <strong>✓ ${t(this.lang, "wizard_success")}</strong>
                        ${this._applyResult.cleaned_mqtt_entities?.length
                          ? html`<p class="muted" style="margin-top:6px;">
                              Bereinigte Alt-Einträge:
                              ${this._applyResult.cleaned_mqtt_entities.join(", ")}
                            </p>`
                          : ""}
                      </div>
                    `
                  : html`
                      <div class="banner banner-err">
                        <strong>${this._applyResult.error || "Fehler"}</strong>
                        ${this._applyResult.rolled_back
                          ? html`<p style="margin-top:6px;">
                              ${t(this.lang, "wizard_rollback")}
                            </p>`
                          : ""}
                      </div>
                    `}
                <div class="row">
                  <button class="btn-primary" @click=${this._close}>
                    ${t(this.lang, "close")}
                  </button>
                </div>
              </div>
            `
          : ""}
      </div>
    `;
  }
}
