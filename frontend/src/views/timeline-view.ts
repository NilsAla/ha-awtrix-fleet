import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Lang } from "../i18n";
import { sharedStyles } from "../styles";
import type { HomeAssistant, TimelineBlock, TimelineData, TimelineEvent } from "../types";

@customElement("awtrix-timeline-view")
export class AwtrixTimelineView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";

  @state() private _data: TimelineData | null = null;
  @state() private _loading = true;
  @state() private _selectedBlock: TimelineBlock | null = null;
  @state() private _selectedEvent: TimelineEvent | null = null;

  private _initialized = false;

  static styles = [
    sharedStyles,
    css`
      .timeline-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.8fr) minmax(280px, 1fr);
        gap: 20px;
        align-items: start;
      }
      .axis {
        display: grid;
        grid-template-columns: 76px repeat(6, 1fr);
        font-size: 0.78rem;
        color: var(--af-muted);
        margin-bottom: 8px;
      }
      .lane {
        display: grid;
        grid-template-columns: 76px 1fr;
        gap: 10px;
        align-items: stretch;
        padding: 12px 0;
        border-top: 1px solid var(--af-border);
      }
      .track {
        position: relative;
        min-height: 76px;
        border-radius: 10px;
        background: var(--af-surface);
        overflow: hidden;
        padding: 8px 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .now-line {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 2px;
        background: var(--af-error);
        z-index: 4;
        pointer-events: none;
      }
      .bar-row {
        position: relative;
        height: 28px;
      }
      .bar {
        position: absolute;
        top: 0;
        height: 26px;
        border-radius: 8px;
        padding: 0 8px;
        font-size: 0.78rem;
        font-weight: 500;
        display: flex;
        align-items: center;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        cursor: pointer;
        border: 1px solid var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        color: var(--af-text);
        min-height: 26px;
      }
      .bar.conditional {
        border-style: dashed;
        border-color: var(--af-warning);
        background: color-mix(in srgb, var(--af-warning) 16%, transparent);
      }
      .bar.selected {
        box-shadow: 0 0 0 2px var(--af-primary);
      }
      .diamond {
        position: absolute;
        bottom: 8px;
        width: 14px;
        height: 14px;
        transform: translateX(-50%) rotate(45deg);
        background: #a855f7;
        border: 2px solid var(--af-card);
        cursor: pointer;
        z-index: 3;
        min-height: 14px;
        padding: 0;
      }
      .legend-dot {
        display: inline-block;
        width: 12px;
        height: 12px;
        border-radius: 3px;
        margin-right: 4px;
      }
      @media (max-width: 900px) {
        .timeline-layout {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._initialized) {
      this._initialized = true;
      void this._load();
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._initialized) {
      this._initialized = true;
      void this._load();
    }
  }

  private async _load(): Promise<void> {
    if (!this.hass) return;
    this._loading = true;
    try {
      this._data = await this.hass.callWS<TimelineData>({ type: "awtrix_fleet/timeline/get" });
    } catch (err: unknown) {
      this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: err instanceof Error ? err.message : String(err), isError: true },
          bubbles: true,
          composed: true,
        })
      );
    } finally {
      this._loading = false;
    }
  }

  private async _pauseFeed(feedId: string, resume: boolean): Promise<void> {
    await this.hass.callWS({ type: "awtrix_fleet/feeds/pause", id: feedId, resume });
    this.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: resume
            ? this.lang === "de"
              ? "Inhalt fortgesetzt"
              : "Feed resumed"
            : this.lang === "de"
              ? "Heute pausiert"
              : "Paused for today",
        },
        bubbles: true,
        composed: true,
      })
    );
    await this._load();
  }

  private _pct(minute: number): number {
    return Math.max(0, Math.min(100, (minute / 1440) * 100));
  }

  private _renderInspector() {
    const de = this.lang === "de";
    if (this._selectedEvent) {
      const ev = this._selectedEvent;
      return html`
        <div class="card stack">
          <span class="muted">${de ? "Woher kommt das?" : "Source details"}</span>
          <h2>${ev.name}</h2>
          <div class="row">
            <span class="badge badge-accent">${de ? "Ereignis · Notification" : "Notification event"}</span>
            <span class="badge">${ev.time_label}</span>
            <span class="badge ${ev.status === "sent" ? "badge-ok" : "badge-warn"}">${ev.status}</span>
          </div>
          <p>${ev.rendered_text || "–"}</p>
          ${ev.reason ? html`<p class="muted">${ev.reason}</p>` : ""}
          <button
            class="btn-primary"
            @click=${() =>
              this.dispatchEvent(
                new CustomEvent("navigate-tab", {
                  detail: { tab: "notifications" },
                  bubbles: true,
                  composed: true,
                })
              )}
          >
            ${de ? "Notifications öffnen" : "Open notifications"}
          </button>
        </div>
      `;
    }

    if (this._selectedBlock) {
      const b = this._selectedBlock;
      return html`
        <div class="card stack">
          <span class="muted">${de ? "Woher kommt das?" : "Source details"}</span>
          <h2>${b.name}</h2>
          <div class="row">
            <span class="badge">
              ${b.conditional
                ? de
                  ? "Nur wenn Bedingung erfüllt"
                  : "Conditional"
                : de
                  ? "Dauerhaft"
                  : "Continuous"}
            </span>
            <span class="badge badge-accent">
              ${b.source_kind === "fleet_feed"
                ? "AWTRIX Fleet"
                : de
                  ? "HA-Automation"
                  : "HA Automation"}
            </span>
          </div>
          ${b.entity_id
            ? html`<p class="muted">${de ? "Quelle:" : "Source:"} <code>${b.entity_id}</code></p>`
            : ""}
          ${b.app_name
            ? html`<p class="muted">App: <code>${b.app_name}</code></p>`
            : ""}
          ${b.duration_s
            ? html`<p class="muted">${de ? "Anzeigedauer:" : "Duration:"} <strong>${b.duration_s} s</strong></p>`
            : ""}

          <div class="row">
            ${b.source_kind === "fleet_feed" && b.feed_id
              ? html`
                  <button @click=${() => this._pauseFeed(b.feed_id!, Boolean(b.paused_until))}>
                    ${b.paused_until
                      ? de
                        ? "Fortsetzen"
                        : "Resume"
                      : de
                        ? "Heute pausieren"
                        : "Pause today"}
                  </button>
                  <button
                    class="btn-primary"
                    @click=${() =>
                      this.dispatchEvent(
                        new CustomEvent("open-feed-editor", {
                          detail: { feedId: b.feed_id },
                          bubbles: true,
                          composed: true,
                        })
                      )}
                  >
                    ${de ? "Im Editor öffnen" : "Open in editor"}
                  </button>
                `
              : b.edit_url
                ? html`
                    <a class="btn btn-primary" href=${b.edit_url} target="_top">
                      ${de ? "In Home Assistant öffnen" : "Open in Home Assistant"}
                    </a>
                  `
                : ""}
          </div>
        </div>
      `;
    }

    return html`
      <div class="card stack">
        <h3>${de ? "Woher kommt das?" : "Source inspector"}</h3>
        <p class="muted">
          ${de
            ? "Klicke links auf einen Balken oder ein lila Ereignis-Symbol, um Quelle, Entität und Steuerung zu sehen."
            : "Click any bar or purple event diamond on the left to inspect its source and controls."}
        </p>
      </div>
    `;
  }

  render() {
    const de = this.lang === "de";
    if (this._loading || !this._data) {
      return html`<div class="card"><p class="muted">${de ? "Lade Zeitplan …" : "Loading schedule …"}</p></div>`;
    }

    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${de ? "Was läuft wann auf welcher Uhr?" : "What runs when on which clock?"}</h1>
            <p class="muted">
              ${this._data.date} · ${de ? "jetzt" : "now"} ${this._data.now_label} ·
              ${this._data.deliveries_today} ${de ? "Versand-Ereignisse heute" : "deliveries today"}
            </p>
          </div>
          <div class="row">
            <span class="badge">
              <span class="legend-dot" style="background:var(--af-primary);"></span>
              ${de ? "Dauerhaft" : "Continuous"}
            </span>
            <span class="badge">
              <span class="legend-dot" style="background:var(--af-warning);"></span>
              ${de ? "Bedingt" : "Conditional"}
            </span>
            <span class="badge">
              <span class="legend-dot" style="background:#a855f7;"></span>
              ${de ? "Ereignis" : "Event"}
            </span>
            <button @click=${this._load}>↻</button>
          </div>
        </div>

        <div class="timeline-layout">
          <div class="card stack" style="gap:0;">
            <div class="axis">
              <span></span>
              <span>00:00</span>
              <span>04:00</span>
              <span>08:00</span>
              <span>12:00</span>
              <span>16:00</span>
              <span>20:00</span>
            </div>

            ${this._data.lanes.map(
              (lane) => html`
                <div class="lane">
                  <div>
                    <strong>${lane.room_code}</strong>
                    <div class="muted" style="font-size:0.75rem;">${lane.board_type}</div>
                  </div>
                  <div class="track">
                    <div
                      class="now-line"
                      style="left:${this._pct(this._data!.now_minute)}%"
                      title=${this._data!.now_label}
                    ></div>

                    ${lane.blocks.length === 0
                      ? html`<span class="muted" style="padding:8px 12px;">${de ? "Nur Built-in-Apps" : "Built-in apps only"}</span>`
                      : lane.blocks.map((b) => {
                          const left = this._pct(b.start_min);
                          const width = Math.max(8, this._pct(b.end_min) - left);
                          return html`
                            <div class="bar-row">
                              <button
                                class="bar ${b.conditional ? "conditional" : ""} ${this._selectedBlock?.id === b.id ? "selected" : ""}"
                                style="left:${left}%; width:${width}%;"
                                @click=${() => {
                                  this._selectedEvent = null;
                                  this._selectedBlock = b;
                                }}
                              >
                                ${b.name}
                              </button>
                            </div>
                          `;
                        })}

                    ${lane.events.map(
                      (ev) => html`
                        <button
                          class="diamond"
                          style="left:${this._pct(ev.minute)}%"
                          title="${ev.time_label}: ${ev.name}"
                          aria-label="${ev.time_label} ${ev.name}"
                          @click=${() => {
                            this._selectedBlock = null;
                            this._selectedEvent = ev;
                          }}
                        ></button>
                      `
                    )}
                  </div>
                </div>
              `
            )}

            <div class="stack" style="margin-top:16px; padding-top:14px; border-top:1px solid var(--af-border); gap:10px;">
              <h3>${de ? "Gerade in der Rotation" : "Currently in rotation"}</h3>
              ${this._data.lanes.map(
                (lane) => html`
                  <div class="row">
                    <strong style="min-width:44px;">${lane.room_code}</strong>
                    ${lane.rotation.length === 0
                      ? html`<span class="muted">–</span>`
                      : lane.rotation.map(
                          (app) => html`
                            <span class="badge ${app.origin === "pushed" ? "badge-accent" : ""}">
                              ${app.name}
                            </span>
                          `
                        )}
                  </div>
                `
              )}
            </div>
          </div>

          <div>${this._renderInspector()}</div>
        </div>
      </div>
    `;
  }
}
