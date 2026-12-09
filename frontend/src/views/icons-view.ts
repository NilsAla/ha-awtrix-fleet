import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Lang } from "../i18n";
import { sharedStyles } from "../styles";
import type { HomeAssistant, IconItem, LaMetricIcon } from "../types";

@customElement("awtrix-icons-view")
export class AwtrixIconsView extends LitElement {
  @property({ attribute: false }) hass!: HomeAssistant;
  @property({ type: String }) lang: Lang = "de";

  @state() private _tab: "library" | "lametric" | "upload" = "library";
  @state() private _icons: IconItem[] = [];
  @state() private _search = "";
  @state() private _lmQuery = "";
  @state() private _lmPage = 0;
  @state() private _lmTotal = 0;
  @state() private _lmItems: LaMetricIcon[] = [];
  @state() private _lmLoading = false;
  @state() private _syncing = false;
  @state() private _syncReport: string | null = null;
  @state() private _uploadId = "";
  @state() private _uploadAlias = "";
  @state() private _uploadB64 = "";

  private _initialized = false;

  static styles = [
    sharedStyles,
    css`
      .icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 12px;
      }
      .icon-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 14px;
        border-radius: var(--af-radius);
        border: 1px solid var(--af-border);
        background: var(--af-card);
        text-align: center;
      }
      .pixel-thumb {
        width: 48px;
        height: 48px;
        image-rendering: pixelated;
        background: #0b0d10;
        border-radius: 8px;
        border: 1px solid var(--af-border);
        object-fit: contain;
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
    `,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadIcons();
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("hass") && this.hass && !this._initialized) {
      this._initialized = true;
      void this._loadIcons();
    }
  }

  private _toast(message: string, isError = false): void {
    this.dispatchEvent(
      new CustomEvent("toast", { detail: { message, isError }, bubbles: true, composed: true })
    );
  }

  private async _loadIcons(): Promise<void> {
    if (!this.hass) return;
    try {
      const res = await this.hass.callWS<{ items: IconItem[] }>({
        type: "awtrix_fleet/icons/list",
        search: this._search || null,
        limit: 200,
      });
      this._icons = res.items;
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _searchLaMetric(page = 0, refreshRemote = false): Promise<void> {
    this._lmLoading = true;
    this._lmPage = page;
    try {
      const res = await this.hass.callWS<{
        items: LaMetricIcon[];
        total: number;
      }>({
        type: "awtrix_fleet/icons/lametric/search",
        query: this._lmQuery,
        page,
        page_size: 24,
        refresh_remote: refreshRemote,
      });
      this._lmItems = res.items;
      this._lmTotal = res.total;
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._lmLoading = false;
    }
  }

  private async _importLaMetric(icon: LaMetricIcon): Promise<void> {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/icons/lametric/import",
        lametric_id: icon.id,
        alias: icon.title,
      });
      this._toast(`Icon #${icon.id} (${icon.title}) importiert!`);
      await this._loadIcons();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _deleteIcon(iconId: string): Promise<void> {
    await this.hass.callWS({ type: "awtrix_fleet/icons/delete", icon_id: iconId });
    await this._loadIcons();
  }

  private _handleFileChange(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!this._uploadId) {
      this._uploadId = file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "_");
    }
    const reader = new FileReader();
    reader.onload = () => {
      this._uploadB64 = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  private async _uploadCustom(): Promise<void> {
    if (!this._uploadId || !this._uploadB64) return;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/icons/upload",
        icon_id: this._uploadId,
        alias: this._uploadAlias || null,
        data_base64: this._uploadB64,
      });
      this._uploadId = "";
      this._uploadAlias = "";
      this._uploadB64 = "";
      this._tab = "library";
      this._toast(this.lang === "de" ? "Icon als 8×8 GIF gespeichert" : "Icon saved as 8×8 GIF");
      await this._loadIcons();
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    }
  }

  private async _syncAllClocks(): Promise<void> {
    this._syncing = true;
    this._syncReport = null;
    try {
      const res = await this.hass.callWS<{
        clocks: Record<string, { uploaded: string[]; skipped: string[]; errors: string[] }>;
        total_icons: number;
      }>({ type: "awtrix_fleet/icons/sync" });
      const parts = Object.entries(res.clocks).map(
        ([uid, st]) =>
          `${uid.slice(-4)}: +${st.uploaded.length} hochgeladen, ${st.skipped.length} aktuell` +
          (st.errors.length ? ` (${st.errors.length} Fehler)` : "")
      );
      this._syncReport = parts.join(" · ") || "Keine Uhren verbunden";
      this._toast(this.lang === "de" ? "Icon-Sync abgeschlossen" : "Icon sync finished");
    } catch (err: unknown) {
      this._toast(err instanceof Error ? err.message : String(err), true);
    } finally {
      this._syncing = false;
    }
  }

  render() {
    const de = this.lang === "de";
    return html`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${de ? "Icon-Library" : "Icon library"}</h1>
            <p class="muted">
              ${de
                ? "8×8-GIF-Icons zentral verwalten, aus LaMetric importieren und per SHA-256-Abgleich auf alle Uhren synchronisieren."
                : "Manage 8×8 GIF icons centrally, import from LaMetric, and sync to all clocks."}
            </p>
          </div>
          <div class="row">
            <button
              class="btn-primary"
              ?disabled=${this._syncing || this._icons.length === 0}
              @click=${this._syncAllClocks}
            >
              ${this._syncing
                ? de
                  ? "Synchronisiere …"
                  : "Syncing …"
                : de
                  ? "Mit allen Uhren synchronisieren"
                  : "Sync to all clocks"}
            </button>
          </div>
        </div>

        ${this._syncReport ? html`<div class="banner">${this._syncReport}</div>` : ""}

        <div class="row">
          <button
            class="pill ${this._tab === "library" ? "active" : ""}"
            @click=${() => (this._tab = "library")}
          >
            ${de ? "Meine Icons" : "My icons"} (${this._icons.length})
          </button>
          <button
            class="pill ${this._tab === "lametric" ? "active" : ""}"
            @click=${() => {
              this._tab = "lametric";
              if (this._lmItems.length === 0) void this._searchLaMetric(0, false);
            }}
          >
            ${de ? "LaMetric durchsuchen" : "Browse LaMetric"}
          </button>
          <button
            class="pill ${this._tab === "upload" ? "active" : ""}"
            @click=${() => (this._tab = "upload")}
          >
            + ${de ? "Eigenes Icon hochladen" : "Upload custom icon"}
          </button>
        </div>

        ${this._tab === "library"
          ? html`
              <div class="row">
                <input
                  type="search"
                  style="max-width:340px"
                  placeholder=${de ? "Nach ID oder Name suchen …" : "Search ID or name …"}
                  .value=${this._search}
                  @input=${(e: Event) => {
                    this._search = (e.target as HTMLInputElement).value;
                    void this._loadIcons();
                  }}
                />
              </div>

              ${this._icons.length === 0
                ? html`
                    <div class="card stack">
                      <h3>${de ? "Deine Library ist noch leer" : "Your library is empty"}</h3>
                      <p class="muted">
                        ${de
                          ? "Importiere Icons direkt aus dem LaMetric-Katalog (Original-ID bleibt erhalten) oder lade eigene Bilder hoch."
                          : "Import icons from LaMetric (numeric IDs are preserved) or upload your own images."}
                      </p>
                      <div class="row">
                        <button
                          class="btn-primary"
                          @click=${() => {
                            this._tab = "lametric";
                            void this._searchLaMetric(0, false);
                          }}
                        >
                          ${de ? "LaMetric-Katalog öffnen" : "Open LaMetric catalog"}
                        </button>
                        <button @click=${() => (this._tab = "upload")}>
                          ${de ? "Bild hochladen" : "Upload image"}
                        </button>
                      </div>
                    </div>
                  `
                : html`
                    <div class="icon-grid">
                      ${this._icons.map(
                        (ic) => html`
                          <div class="icon-card">
                            ${ic.data_url
                              ? html`<img class="pixel-thumb" src=${ic.data_url} alt=${ic.icon_id} />`
                              : html`<div class="pixel-thumb"></div>`}
                            <strong>${ic.alias || ic.icon_id}</strong>
                            <span class="muted" style="font-size:0.78rem;">
                              ID: <code>${ic.icon_id}</code> · ${ic.size_bytes} B
                            </span>
                            <div class="row" style="gap:6px;">
                              <span class="badge">${ic.source}</span>
                              ${ic.animated ? html`<span class="badge badge-accent">GIF</span>` : ""}
                            </div>
                            <button class="btn-danger" style="min-height:34px;font-size:0.8rem;" @click=${() => this._deleteIcon(ic.icon_id)}>
                              ${de ? "Löschen" : "Delete"}
                            </button>
                          </div>
                        `
                      )}
                    </div>
                  `}
            `
          : this._tab === "lametric"
            ? html`
                <div class="row">
                  <input
                    type="search"
                    style="max-width:340px"
                    placeholder=${de ? "LaMetric suchen (z. B. temp, bell, 5453) …" : "Search LaMetric …"}
                    .value=${this._lmQuery}
                    @input=${(e: Event) => (this._lmQuery = (e.target as HTMLInputElement).value)}
                    @keydown=${(e: KeyboardEvent) =>
                      e.key === "Enter" && this._searchLaMetric(0, true)}
                  />
                  <button class="btn-primary" @click=${() => this._searchLaMetric(0, true)}>
                    ${de ? "Suchen" : "Search"}
                  </button>
                </div>

                ${this._lmLoading
                  ? html`<div class="card"><p class="muted">${de ? "Lade Katalog …" : "Loading catalog …"}</p></div>`
                  : html`
                      <div class="icon-grid">
                        ${this._lmItems.map(
                          (lm) => html`
                            <div class="icon-card">
                              <img
                                class="pixel-thumb"
                                src=${lm.thumb_url}
                                alt=${lm.title}
                                loading="lazy"
                              />
                              <strong>${lm.title}</strong>
                              <span class="muted">#${lm.id}</span>
                              <button
                                class="btn-primary"
                                style="min-height:36px;"
                                @click=${() => this._importLaMetric(lm)}
                              >
                                ${de ? "Importieren" : "Import"}
                              </button>
                            </div>
                          `
                        )}
                      </div>
                      ${this._lmTotal > 24
                        ? html`
                            <div class="row" style="justify-content:center;">
                              <button
                                ?disabled=${this._lmPage === 0}
                                @click=${() => this._searchLaMetric(this._lmPage - 1, false)}
                              >
                                ← ${de ? "Zurück" : "Prev"}
                              </button>
                              <span class="muted">Seite ${this._lmPage + 1}</span>
                              <button
                                ?disabled=${(this._lmPage + 1) * 24 >= this._lmTotal}
                                @click=${() => this._searchLaMetric(this._lmPage + 1, false)}
                              >
                                ${de ? "Weiter" : "Next"} →
                              </button>
                            </div>
                          `
                        : ""}
                    `}
              `
            : html`
                <div class="card stack" style="max-width:520px;">
                  <h3>${de ? "Eigenes Icon hochladen (wird zu 8×8 GIF)" : "Upload custom icon (converted to 8×8 GIF)"}</h3>
                  <div class="field">
                    <label>${de ? "Bilddatei (GIF, PNG, JPG)" : "Image file (GIF, PNG, JPG)"}</label>
                    <input type="file" accept="image/gif,image/png,image/jpeg" @change=${this._handleFileChange} />
                  </div>
                  <div class="field">
                    <label>${de ? "Icon-ID (Dateiname auf der Uhr)" : "Icon ID"}</label>
                    <input
                      type="text"
                      placeholder="z. B. klingel oder 5453"
                      .value=${this._uploadId}
                      @input=${(e: Event) => (this._uploadId = (e.target as HTMLInputElement).value)}
                    />
                  </div>
                  <div class="field">
                    <label>${de ? "Anzeigename (optional)" : "Alias (optional)"}</label>
                    <input
                      type="text"
                      placeholder="Türklingel"
                      .value=${this._uploadAlias}
                      @input=${(e: Event) =>
                        (this._uploadAlias = (e.target as HTMLInputElement).value)}
                    />
                  </div>
                  <button
                    class="btn-primary"
                    ?disabled=${!this._uploadId || !this._uploadB64}
                    @click=${this._uploadCustom}
                  >
                    ${de ? "In Library speichern" : "Save to library"}
                  </button>
                </div>
              `}
      </div>
    `;
  }
}
