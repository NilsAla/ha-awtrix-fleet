import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";

/**
 * Renders a crisp pixel-matrix preview matching the clock's true dimensions (e.g. 32x8 or 52x16).
 * Supports either live RGB pixel buffers from GET /api/v1/display/screen or a clean simulated readout.
 */
@customElement("awtrix-pixel-preview")
export class AwtrixPixelPreview extends LitElement {
  @property({ type: Number }) width = 32;
  @property({ type: Number }) height = 8;
  @property({ type: String }) text = "";
  @property({ type: String }) textColor = "#FFFFFF";
  @property({ type: Boolean }) online = true;
  @property({ attribute: false }) pixels: number[] | null = null;
  @property({ type: String }) label = "";

  static styles = css`
    :host {
      display: block;
    }
    .bezel {
      background: #0b0d10;
      border-radius: 10px;
      padding: 10px 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: inset 0 1px 6px rgba(0, 0, 0, 0.65);
    }
    .matrix-wrap {
      position: relative;
      width: 100%;
      overflow: hidden;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      image-rendering: pixelated;
    }
    .caption {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6px;
      font-size: 0.76rem;
      color: var(--secondary-text-color, #8e95a0);
    }
  `;

  protected updated(): void {
    this._draw();
  }

  private _draw(): void {
    const canvas = this.renderRoot.querySelector("canvas");
    if (!canvas) return;
    const cols = Math.max(8, this.width || 32);
    const rows = Math.max(8, this.height || 8);
    const cell = cols > 40 ? 8 : 11;
    const gap = 2;

    canvas.width = cols * cell;
    canvas.height = rows * cell;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw unlit LED grid
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        ctx.fillStyle = "#191e26";
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - gap, cell - gap);
      }
    }

    if (!this.online) {
      return;
    }

    // Live screen pixels from /api/v1/display/screen
    if (this.pixels && this.pixels.length >= cols * rows) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const rgb = this.pixels[y * cols + x] ?? 0;
          if (rgb === 0) continue;
          const r = (rgb >> 16) & 255;
          const g = (rgb >> 8) & 255;
          const b = rgb & 255;
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x * cell + 1, y * cell + 1, cell - gap, cell - gap);
        }
      }
      return;
    }

    // Simulated dot-matrix preview when live pixels aren't polled
    const offscreen = document.createElement("canvas");
    offscreen.width = cols;
    offscreen.height = rows;
    const octx = offscreen.getContext("2d");
    if (!octx) return;

    // Small decorative accent bar on left 5px if displaying an app name
    const accent = this.textColor || "#00D4FF";
    const displayText = (this.text || "12:34").slice(0, cols > 40 ? 14 : 9);

    octx.fillStyle = "#000000";
    octx.fillRect(0, 0, cols, rows);

    // 5x5 mini status icon block on left
    octx.fillStyle = "#03A9F4";
    octx.fillRect(1, 1, 5, 5);
    octx.fillStyle = "#FFFFFF";
    octx.fillRect(2, 2, 3, 3);

    octx.fillStyle = accent;
    octx.font = `bold ${Math.max(6, rows - 1)}px monospace`;
    octx.textBaseline = "middle";
    octx.fillText(displayText, 8, Math.ceil(rows / 2) + 0.5);

    const img = octx.getImageData(0, 0, cols, rows).data;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const r = img[idx];
        const g = img[idx + 1];
        const b = img[idx + 2];
        if (r + g + b < 45) continue;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - gap, cell - gap);
      }
    }
  }

  render() {
    return html`
      <div class="bezel" role="img" aria-label=${this.label || `Matrix ${this.width}x${this.height}: ${this.text}`}>
        <div class="matrix-wrap">
          <canvas></canvas>
        </div>
      </div>
      ${this.label
        ? html`<div class="caption"><span>${this.label}</span><span>${this.width} × ${this.height}</span></div>`
        : ""}
    `;
  }
}
