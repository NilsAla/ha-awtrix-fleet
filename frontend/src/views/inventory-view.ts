import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { Lang, t } from "../i18n";
import { sharedStyles } from "../styles";
import type { HomeAssistant, InventoryItem } from "../types";

@customElement("awtrix-inventory-view")
export class AwtrixInventoryView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";

  @state() private _items: InventoryItem[] = [];
  @state() private _hardcodedCount = 0;
  @state() private _loading = false;
  @state() private _query = "";

  static styles = [
    sharedStyles,
    css`
      .inv-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .chips {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
    `,
  ];

  private _initialized = false;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._initialized) {
      this._initialized = true;
      void this._load(false);
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._initialized) {
      this._initialized = true;
      void this._load(false);
    }
  }

  private async _load(rescan: boolean): Promise<void> {
    if (!this.hass) return;
    this._loading = true;
    try {
      const res = await this.hass.callWS<{
        items: InventoryItem[];
        hardcoded_count: number;
      }>({
        type: "awtrix_fleet/inventory/get",
        rescan,
      });
      this._items = res.items;
      this._hardcodedCount = res.hardcoded_count;
    } finally {
      this._loading = false;
    }
  }

  render() {
    const q = this._query.trim().toLowerCase();
    const filtered = q
      ? this._items.filter(
          (i) =>
            i.name.toLowerCase().includes(q) ||
            i.pushed_apps.some((a) => a.toLowerCase().includes(q)) ||
            i.target_clocks.some((c) => c.toLowerCase().includes(q))
        )
      : this._items;

    return html`
      <div class="stack">
        <div class="card banner-accent stack">
          <div class="between">
            <div>
              <h2>${t(this.lang, "phase2_content_title")}</h2>
              <p class="muted" style="margin-top:4px;">${t(this.lang, "phase2_content_desc")}</p>
            </div>
            <span class="badge badge-accent">${t(this.lang, "phase2_badge")}</span>
          </div>
        </div>

        <div class="between">
          <div>
            <h2>${t(this.lang, "inventory_title")} (${filtered.length})</h2>
            <p class="muted">${t(this.lang, "inventory_subtitle")}</p>
          </div>
          <div class="row">
            <input
              type="search"
              style="width:240px;"
              aria-label=${t(this.lang, "inventory_search")}
              placeholder=${t(this.lang, "inventory_search")}
              .value=${this._query}
              @input=${(e: Event) => (this._query = (e.target as HTMLInputElement).value)}
            />
            <button ?disabled=${this._loading} @click=${() => void this._load(true)}>
              ↻ ${t(this.lang, "inventory_rescan")}
            </button>
          </div>
        </div>

        ${this._hardcodedCount > 0
          ? html`<div class="banner banner-warn">
              ⚠ ${t(this.lang, "inventory_hardcoded_banner")} (${this._hardcodedCount})
            </div>`
          : ""}

        ${filtered.length === 0
          ? html`<div class="card"><p class="muted">${t(this.lang, "inventory_empty")}</p></div>`
          : html`
              <div class="grid-2">
                ${filtered.map(
                  (item) => html`
                    <div class="card inv-card">
                      <div class="between">
                        <h3>${item.name}</h3>
                        <span class="badge ${item.enabled ? "badge-ok" : ""}">
                          ${item.enabled
                            ? t(this.lang, "inventory_active")
                            : t(this.lang, "inventory_disabled")}
                        </span>
                      </div>

                      <div class="chips">
                        ${item.target_clocks.map(
                          (clk) => html`<span class="badge badge-accent">${clk}</span>`
                        )}
                        ${item.pushed_apps.map(
                          (app) => html`<span class="badge">App: ${app}</span>`
                        )}
                        ${item.commands
                          .filter((c) => c !== "apps/pushed")
                          .map((cmd) => html`<span class="badge">${cmd}</span>`)}
                        ${item.blueprint_name
                          ? html`<span class="badge badge-accent">${item.blueprint_name}</span>`
                          : ""}
                        ${item.hardcoded_prefixes.map(
                          (hp) =>
                            html`<span class="badge badge-warn">Fest kodiert: ${hp}</span>`
                        )}
                      </div>

                      <div class="between">
                        <span class="muted">
                          ${t(this.lang, "inventory_last_run")}:
                          ${item.last_triggered
                            ? item.last_triggered.slice(0, 16).replace("T", " ")
                            : t(this.lang, "inventory_never")}
                        </span>
                        <a class="btn" href=${item.edit_url}>
                          ${t(this.lang, "inventory_open_editor")} ↗
                        </a>
                      </div>
                    </div>
                  `
                )}
              </div>
            `}
      </div>
    `;
  }
}
