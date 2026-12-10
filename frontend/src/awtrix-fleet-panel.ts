import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { Lang, resolveLang, t } from "./i18n";
import { sharedStyles } from "./styles";
import type {
  ClockSnapshot,
  DiscoveredClock,
  FleetData,
  HomeAssistant,
  PanelTab,
} from "./types";
import "./components/pixel-preview";
import "./views/clock-detail-view";
import "./views/feeds-view";
import "./views/icons-view";
import "./views/inventory-view";
import "./views/notifications-view";
import "./views/settings-view";
import "./views/timeline-view";
import "./views/wizard-view";

@customElement("awtrix-fleet-panel")
export class AwtrixFleetPanel extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: Boolean }) narrow = false;

  @state() private _tab: PanelTab = "clocks";
  @state() private _fleet: FleetData | null = null;
  @state() private _loading = true;
  @state() private _scanning = false;
  @state() private _selectedClockUid: string | null = null;
  @state() private _editFeedId: string | null = null;
  @state() private _wizardOpen = false;
  @state() private _wizardClock: DiscoveredClock | null = null;
  @state() private _toast: { message: string; isError: boolean } | null = null;
  @state() private _confirm: { message: string; onConfirm: () => void } | null = null;
  @state() private _screens: Record<string, number[]> = {};

  private _toastTimer?: number;

  static styles = [
    sharedStyles,
    css`
      :host {
        min-height: 100vh;
        background: var(--af-bg);
      }
      .shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }
      header {
        position: sticky;
        top: 0;
        z-index: 20;
        background: var(--af-card);
        border-bottom: 1px solid var(--af-border);
        padding: 10px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        font-weight: 700;
        font-size: 1.08rem;
      }
      .brand-icon {
        width: 30px;
        height: 22px;
        border-radius: 6px;
        background: #0b0d10;
        border: 1px solid var(--af-primary);
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 2px;
        padding: 4px;
      }
      .brand-icon span {
        border-radius: 1px;
        background: var(--af-primary);
      }
      nav {
        display: flex;
        align-items: center;
        gap: 4px;
        overflow-x: auto;
        max-width: 100%;
      }
      .nav-btn {
        min-height: 44px;
        padding: 0 14px;
        border-radius: 10px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--af-muted);
        font-weight: 500;
        white-space: nowrap;
      }
      .nav-btn.active {
        background: color-mix(in srgb, var(--af-primary) 16%, transparent);
        border-color: color-mix(in srgb, var(--af-primary) 45%, transparent);
        color: var(--af-primary);
        font-weight: 600;
      }
      main {
        max-width: 1200px;
        width: 100%;
        margin: 0 auto;
        padding: 20px;
        flex: 1;
      }
      .toast {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 60;
        padding: 12px 18px;
        border-radius: 10px;
        background: var(--af-card);
        border: 1px solid var(--af-primary);
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);
        font-weight: 500;
      }
      .toast.error {
        border-color: var(--af-error);
        color: var(--af-error);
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
        max-width: 460px;
        width: 100%;
      }
      .clock-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .inbox-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px;
        border-radius: 10px;
        background: var(--af-card);
        border: 1px solid var(--af-border);
        flex-wrap: wrap;
      }
      @media (max-width: 720px) {
        header {
          padding: 10px 12px;
        }
        main {
          padding: 14px 12px;
        }
      }
    `,
  ];

  private get _lang(): Lang {
    return resolveLang(this.hass?.language);
  }

  private _initialized = false;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadFleet();
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadFleet();
    }
  }

  private async _loadFleet(): Promise<void> {
    if (!this.hass) return;
    this._loading = true;
    try {
      this._fleet = await this.hass.callWS<FleetData>({ type: "awtrix_fleet/fleet/get" });
      void this._loadLiveScreens();
    } catch (err: unknown) {
      this._showToast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._loading = false;
    }
  }

  private async _loadLiveScreens(): Promise<void> {
    if (!this.hass || !this._fleet) return;
    const online = this._fleet.clocks.filter(
      (c) => c.online && c.settings?.matrixPower !== false
    );
    await Promise.all(
      online.map(async (clk) => {
        try {
          const res = await this.hass.callWS<{ pixels?: number[] }>({
            type: "awtrix_fleet/clock/screen",
            uid: clk.uid,
          });
          if (Array.isArray(res?.pixels) && res.pixels.length > 0) {
            this._screens = { ...this._screens, [clk.uid]: res.pixels };
          }
        } catch {
          // ignore offline/unreachable transient screen fetch
        }
      })
    );
  }

  private async _dismissInboxItem(item: DiscoveredClock): Promise<void> {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/discovery/dismiss",
        uid: item.uid,
        host: item.host,
        mqtt_prefix: item.mqtt_prefix,
        clear_retained_mqtt: Boolean(item.mqtt_prefix && !item.host),
      });
      await this._loadFleet();
    } catch (err: unknown) {
      this._showToast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _scanNetwork(): Promise<void> {
    this._scanning = true;
    try {
      await this.hass.callWS({ type: "awtrix_fleet/discovery/scan" });
      await this._loadFleet();
    } catch (err: unknown) {
      this._showToast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._scanning = false;
    }
  }

  private async _identifyClock(clock: ClockSnapshot): Promise<void> {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/identify",
        uid: clock.uid,
        host: clock.host,
        port: clock.port,
        label: clock.room_code ? clock.room_code.toUpperCase() : "AWTRIX",
      });
      this._showToast(`💡 ${clock.device_name || clock.hostname}: ${t(this._lang, "identifying")}`);
    } catch (err: unknown) {
      this._showToast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private _showToast(message: string, isError = false): void {
    this._toast = { message, isError };
    window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => {
      this._toast = null;
    }, 4000);
  }

  private _renderClocksTab() {
    if (!this._fleet) {
      return html`<div class="card"><p class="muted">Lade AWTRIX Fleet …</p></div>`;
    }

    if (this._wizardOpen) {
      return html`
        <awtrix-wizard-view
          .hass=${this.hass}
          .lang=${this._lang}
          .areas=${this._fleet.areas}
          .initialClock=${this._wizardClock}
          @wizard-cancel=${() => {
            this._wizardOpen = false;
            this._wizardClock = null;
          }}
          @wizard-done=${() => {
            void this._loadFleet();
          }}
        ></awtrix-wizard-view>
      `;
    }

    if (this._selectedClockUid) {
      const selected = this._fleet.clocks.find((c) => c.uid === this._selectedClockUid);
      if (selected) {
        return html`
          <awtrix-clock-detail-view
            .hass=${this.hass}
            .lang=${this._lang}
            .clock=${selected}
            .expertMode=${this._fleet.options.expert_mode}
            @back=${() => (this._selectedClockUid = null)}
            @refresh-fleet=${() => void this._loadFleet()}
          ></awtrix-clock-detail-view>
        `;
      }
    }

    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${t(this._lang, "nav_clocks")}</h1>
            <p class="muted">
              ${this._fleet.clocks.length} verwaltet
              ${this._fleet.inbox.length > 0 ? ` · ${this._fleet.inbox.length} neu entdeckt` : ""}
            </p>
          </div>
          <div class="row">
            <button ?disabled=${this._scanning} @click=${this._scanNetwork}>
              🔍 ${this._scanning ? t(this._lang, "scanning") : t(this._lang, "scan_network")}
            </button>
            <button
              class="btn-primary"
              @click=${() => {
                this._wizardClock = null;
                this._wizardOpen = true;
              }}
            >
              + ${t(this._lang, "add_clock_manual")}
            </button>
          </div>
        </div>

        ${this._fleet.inbox.length > 0
          ? html`
              <div class="banner banner-accent stack">
                <div>
                  <h2>${t(this._lang, "inbox_title")} (${this._fleet.inbox.length})</h2>
                  <p class="muted">${t(this._lang, "inbox_subtitle")}</p>
                </div>
                ${this._fleet.inbox.map(
                  (item) => html`
                    <div class="inbox-item">
                      <div>
                        <strong>${item.hostname || item.mqtt_prefix || item.host || item.uid}</strong>
                        <p class="muted">
                          ${[
                            item.board_type,
                            item.version ? `NG ${item.version}` : null,
                            item.host,
                            item.mqtt_prefix ? `Netzwerkname: ${item.mqtt_prefix}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <div class="row">
                        <button
                          class="btn-primary"
                          @click=${() => {
                            this._wizardClock = item;
                            this._wizardOpen = true;
                          }}
                        >
                          ${item.mqtt_prefix ? t(this._lang, "adopt_btn") : t(this._lang, "setup_btn")}
                        </button>
                        <button
                          class="btn-ghost"
                          aria-label=${this._lang === "de" ? "Ausblenden" : "Dismiss"}
                          title=${this._lang === "de" ? "Ausblenden" : "Dismiss"}
                          @click=${() => void this._dismissInboxItem(item)}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  `
                )}
              </div>
            `
          : ""}

        ${this._fleet.clocks.length === 0
          ? html`
              <div class="card stack">
                <h2>${t(this._lang, "empty_title")}</h2>
                <p class="muted">${t(this._lang, "empty_desc")}</p>
                <div class="stack" style="gap:8px;">
                  <p>${t(this._lang, "empty_step1")}</p>
                  <p>${t(this._lang, "empty_step2")}</p>
                  <p>${t(this._lang, "empty_step3")}</p>
                </div>
                <div class="row">
                  <a
                    class="btn"
                    href="https://blueforcer.github.io/awtrix-ng/getting-started/flashing/"
                    target="_blank"
                    rel="noopener"
                  >
                    ${t(this._lang, "open_flasher")} ↗
                  </a>
                  <button class="btn-primary" @click=${this._scanNetwork}>
                    🔍 ${t(this._lang, "scan_network")}
                  </button>
                </div>
              </div>
            `
          : html`
              <div class="grid-2">
                ${this._fleet.clocks.map(
                  (clock) => html`
                    <article class="card card-hover clock-card">
                      <div class="between">
                        <div>
                          <h2>${clock.device_name || clock.hostname || clock.uid}</h2>
                          <p class="muted">
                            ${clock.mqtt_prefix} · ${clock.host}
                          </p>
                        </div>
                        <span class="badge ${clock.online ? "badge-ok" : "badge-err"}">
                          <span class="dot"></span>
                          ${clock.online ? t(this._lang, "online") : t(this._lang, "offline")}
                        </span>
                      </div>

                      <awtrix-pixel-preview
                        .width=${clock.display_size?.[0] ?? 32}
                        .height=${clock.display_size?.[1] ?? 8}
                        .online=${clock.online}
                        .matrixOff=${clock.settings?.matrixPower === false}
                        .pixels=${this._screens[clock.uid] ?? null}
                        .text=${clock.active_app || "Time"}
                        .label=${clock.active_app || ""}
                      ></awtrix-pixel-preview>

                      <div class="row">
                        <span class="badge ${clock.update_available ? "badge-warn" : "badge-ok"}">
                          NG ${clock.version || "?"}
                          ${clock.update_available ? ` · ${t(this._lang, "update_available")}` : ""}
                        </span>
                        ${clock.auth_enabled
                          ? html`<span class="badge badge-ok">🔒 Auth</span>`
                          : ""}
                        ${clock.active_app_sources.length > 0
                          ? html`<span class="badge badge-accent">
                              ${t(this._lang, "source_label")}: ${clock.active_app_sources[0].name}
                            </span>`
                          : ""}
                      </div>

                      <div class="between">
                        <button @click=${() => void this._identifyClock(clock)}>
                          💡 ${t(this._lang, "identify")}
                        </button>
                        <button
                          class="btn-primary"
                          @click=${() => (this._selectedClockUid = clock.uid)}
                        >
                          ${t(this._lang, "details")} →
                        </button>
                      </div>
                    </article>
                  `
                )}
              </div>
            `}
      </div>
    `;
  }

  render() {
    const navItems: Array<{ id: PanelTab; label: string }> = [
      { id: "clocks", label: t(this._lang, "nav_clocks") },
      { id: "content", label: t(this._lang, "nav_content") },
      { id: "notifications", label: t(this._lang, "nav_notifications") },
      { id: "schedule", label: t(this._lang, "nav_schedule") },
      { id: "icons", label: t(this._lang, "nav_icons") },
      { id: "settings", label: t(this._lang, "nav_settings") },
    ];

    return html`
      <div
        class="shell"
        @toast=${(e: CustomEvent<{ message: string; isError?: boolean }>) =>
          this._showToast(e.detail.message, Boolean(e.detail.isError))}
        @request-confirm=${(e: CustomEvent<{ message: string; onConfirm: () => void }>) =>
          (this._confirm = e.detail)}
        @refresh-fleet=${() => void this._loadFleet()}
        @navigate-tab=${(e: CustomEvent<{ tab: PanelTab }>) => {
          this._tab = e.detail.tab;
        }}
        @open-feed-editor=${(e: CustomEvent<{ feedId: string }>) => {
          this._editFeedId = e.detail.feedId;
          this._tab = "content";
        }}
      >
        <header>
          <div class="brand">
            <div class="brand-icon" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span>
            </div>
            <span>${t(this._lang, "brand")}</span>
          </div>
          <nav aria-label="AWTRIX Fleet Navigation">
            ${navItems.map(
              (item) => html`
                <button
                  class="nav-btn ${this._tab === item.id ? "active" : ""}"
                  aria-current=${this._tab === item.id ? "page" : "false"}
                  @click=${() => {
                    this._tab = item.id;
                    this._editFeedId = null;
                    if (item.id !== "clocks") {
                      this._selectedClockUid = null;
                      this._wizardOpen = false;
                    }
                  }}
                >
                  ${item.label}
                </button>
              `
            )}
          </nav>
        </header>

        <main>
          ${this._loading && !this._fleet
            ? html`<div class="card"><p class="muted">Lade …</p></div>`
            : this._tab === "clocks"
              ? this._renderClocksTab()
              : this._tab === "content"
                ? html`
                    <awtrix-feeds-view
                      .hass=${this.hass}
                      .lang=${this._lang}
                      .clocks=${this._fleet?.clocks || []}
                      .expertMode=${Boolean(this._fleet?.options.expert_mode)}
                      .editFeedId=${this._editFeedId}
                    ></awtrix-feeds-view>
                  `
                : this._tab === "notifications"
                  ? html`
                      <awtrix-notifications-view
                        .hass=${this.hass}
                        .lang=${this._lang}
                        .clocks=${this._fleet?.clocks || []}
                        .expertMode=${Boolean(this._fleet?.options.expert_mode)}
                      ></awtrix-notifications-view>
                    `
                  : this._tab === "schedule"
                    ? html`
                        <awtrix-timeline-view
                          .hass=${this.hass}
                          .lang=${this._lang}
                        ></awtrix-timeline-view>
                      `
                    : this._tab === "icons"
                      ? html`
                          <awtrix-icons-view
                            .hass=${this.hass}
                            .lang=${this._lang}
                          ></awtrix-icons-view>
                        `
                      : this._fleet
                        ? html`
                            <awtrix-settings-view
                              .hass=${this.hass}
                              .lang=${this._lang}
                              .options=${this._fleet.options}
                              .storage=${this._fleet.storage}
                            ></awtrix-settings-view>
                          `
                        : ""}
        </main>

        ${this._toast
          ? html`<div class="toast ${this._toast.isError ? "error" : ""}" role="status">
              ${this._toast.message}
            </div>`
          : ""}

        ${this._confirm
          ? html`
              <div class="modal-backdrop" role="dialog" aria-modal="true">
                <div class="card modal-card stack">
                  <h2>${t(this._lang, "confirm_title")}</h2>
                  <p style="white-space:pre-line;">${this._confirm.message}</p>
                  <div class="row" style="justify-content:flex-end;">
                    <button @click=${() => (this._confirm = null)}>
                      ${t(this._lang, "confirm_cancel")}
                    </button>
                    <button
                      class="btn-primary"
                      @click=${() => {
                        const fn = this._confirm?.onConfirm;
                        this._confirm = null;
                        fn?.();
                      }}
                    >
                      ${t(this._lang, "confirm_ok")}
                    </button>
                  </div>
                </div>
              </div>
            `
          : ""}
      </div>
    `;
  }
}
