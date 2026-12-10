import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";

/**
 * Authentic 3x5 LED dot-matrix bitmap font (AWTRIX-style uppercase/digits/symbols).
 * Each glyph is an array of 5 rows, each 3 bits wide (MSB = left pixel).
 * Variable-width glyphs (1-5px) are defined with explicit width for crisp kerning.
 */
const FONT_3X5: Record<string, { w: number; rows: number[] }> = {
  " ": { w: 2, rows: [0, 0, 0, 0, 0] },
  "0": { w: 3, rows: [0b111, 0b101, 0b101, 0b101, 0b111] },
  "1": { w: 2, rows: [0b01, 0b11, 0b01, 0b01, 0b01] },
  "2": { w: 3, rows: [0b111, 0b001, 0b111, 0b100, 0b111] },
  "3": { w: 3, rows: [0b111, 0b001, 0b111, 0b001, 0b111] },
  "4": { w: 3, rows: [0b101, 0b101, 0b111, 0b001, 0b001] },
  "5": { w: 3, rows: [0b111, 0b100, 0b111, 0b001, 0b111] },
  "6": { w: 3, rows: [0b111, 0b100, 0b111, 0b101, 0b111] },
  "7": { w: 3, rows: [0b111, 0b001, 0b001, 0b010, 0b010] },
  "8": { w: 3, rows: [0b111, 0b101, 0b111, 0b101, 0b111] },
  "9": { w: 3, rows: [0b111, 0b101, 0b111, 0b001, 0b111] },
  A: { w: 3, rows: [0b111, 0b101, 0b111, 0b101, 0b101] },
  B: { w: 3, rows: [0b110, 0b101, 0b110, 0b101, 0b110] },
  C: { w: 3, rows: [0b111, 0b100, 0b100, 0b100, 0b111] },
  D: { w: 3, rows: [0b110, 0b101, 0b101, 0b101, 0b110] },
  E: { w: 3, rows: [0b111, 0b100, 0b110, 0b100, 0b111] },
  F: { w: 3, rows: [0b111, 0b100, 0b110, 0b100, 0b100] },
  G: { w: 3, rows: [0b111, 0b100, 0b101, 0b101, 0b111] },
  H: { w: 3, rows: [0b101, 0b101, 0b111, 0b101, 0b101] },
  I: { w: 1, rows: [0b1, 0b1, 0b1, 0b1, 0b1] },
  J: { w: 3, rows: [0b001, 0b001, 0b001, 0b101, 0b111] },
  K: { w: 3, rows: [0b101, 0b101, 0b110, 0b101, 0b101] },
  L: { w: 3, rows: [0b100, 0b100, 0b100, 0b100, 0b111] },
  M: { w: 5, rows: [0b10001, 0b11011, 0b10101, 0b10001, 0b10001] },
  N: { w: 4, rows: [0b1001, 0b1101, 0b1011, 0b1001, 0b1001] },
  O: { w: 3, rows: [0b111, 0b101, 0b101, 0b101, 0b111] },
  P: { w: 3, rows: [0b111, 0b101, 0b111, 0b100, 0b100] },
  Q: { w: 3, rows: [0b111, 0b101, 0b101, 0b111, 0b001] },
  R: { w: 3, rows: [0b110, 0b101, 0b110, 0b101, 0b101] },
  S: { w: 3, rows: [0b111, 0b100, 0b111, 0b001, 0b111] },
  T: { w: 3, rows: [0b111, 0b010, 0b010, 0b010, 0b010] },
  U: { w: 3, rows: [0b101, 0b101, 0b101, 0b101, 0b111] },
  V: { w: 3, rows: [0b101, 0b101, 0b101, 0b101, 0b010] },
  W: { w: 5, rows: [0b10001, 0b10001, 0b10101, 0b11011, 0b10001] },
  X: { w: 3, rows: [0b101, 0b101, 0b010, 0b101, 0b101] },
  Y: { w: 3, rows: [0b101, 0b101, 0b010, 0b010, 0b010] },
  Z: { w: 3, rows: [0b111, 0b001, 0b010, 0b100, 0b111] },
  ":": { w: 1, rows: [0b0, 0b1, 0b0, 0b1, 0b0] },
  ".": { w: 1, rows: [0b0, 0b0, 0b0, 0b0, 0b1] },
  ",": { w: 2, rows: [0b00, 0b00, 0b00, 0b01, 0b10] },
  "°": { w: 2, rows: [0b11, 0b11, 0b00, 0b00, 0b00] },
  "%": { w: 3, rows: [0b101, 0b001, 0b010, 0b100, 0b101] },
  "-": { w: 3, rows: [0b000, 0b000, 0b111, 0b000, 0b000] },
  "–": { w: 3, rows: [0b000, 0b000, 0b111, 0b000, 0b000] },
  "_": { w: 3, rows: [0b000, 0b000, 0b000, 0b000, 0b111] },
  "+": { w: 3, rows: [0b000, 0b010, 0b111, 0b010, 0b000] },
  "!": { w: 1, rows: [0b1, 0b1, 0b1, 0b0, 0b1] },
  "?": { w: 3, rows: [0b111, 0b001, 0b010, 0b000, 0b010] },
  "/": { w: 3, rows: [0b001, 0b001, 0b010, 0b100, 0b100] },
};

function normalizeMatrixText(raw: string): string {
  return raw
    .replace(/Ä|ä/g, "AE")
    .replace(/Ö|ö/g, "OE")
    .replace(/Ü|ü/g, "UE")
    .replace(/ß/g, "SS")
    .replace(/₂/g, "2")
    .toUpperCase();
}

/**
 * Renders a crisp pixel-matrix preview matching the clock's true dimensions (e.g. 32x8 or 52x16).
 * Uses either live RGB pixel buffers from GET /api/v1/display/screen or a razor-sharp 3x5 LED bitmap font.
 */
@customElement("awtrix-pixel-preview")
export class AwtrixPixelPreview extends LitElement {
  @property({ type: Number }) width = 32;
  @property({ type: Number }) height = 8;
  @property({ type: String }) text = "";
  @property({ type: String }) textColor = "";
  @property({ type: String }) color = "";
  @property({ type: Boolean }) online = true;
  @property({ type: Boolean }) matrixOff = false;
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

  private _measureText(norm: string): number {
    let total = 0;
    for (let i = 0; i < norm.length; i++) {
      const g = FONT_3X5[norm[i]] ?? FONT_3X5["?"];
      total += g.w + (i > 0 ? 1 : 0);
    }
    return total;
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

    if (!this.online || this.matrixOff) {
      return;
    }

    // 1. Live screen RGB framebuffer from GET /api/v1/display/screen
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

    // 2. Crisp 3x5 LED bitmap font preview (zero anti-aliasing smear!)
    let rawText = (this.text || "").trim();
    if (!rawText || rawText.toLowerCase() === "time") {
      const now = new Date();
      rawText = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    } else if (rawText.toLowerCase() === "date") {
      const now = new Date();
      rawText = `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}`;
    }

    const norm = normalizeMatrixText(rawText);
    const ledColor = this.textColor || this.color || "#FFFFFF";
    const textWidth = this._measureText(norm);
    const startX = textWidth <= cols ? Math.floor((cols - textWidth) / 2) : 1;
    const startY = Math.max(0, Math.floor((rows - 5) / 2));

    ctx.fillStyle = ledColor;
    let cursorX = startX;
    for (const ch of norm) {
      const glyph = FONT_3X5[ch] ?? FONT_3X5["?"];
      if (cursorX >= cols) break;
      for (let gy = 0; gy < 5; gy++) {
        const bits = glyph.rows[gy];
        const py = startY + gy;
        if (py < 0 || py >= rows) continue;
        for (let gx = 0; gx < glyph.w; gx++) {
          const px = cursorX + gx;
          if (px < 0 || px >= cols) continue;
          const mask = 1 << (glyph.w - 1 - gx);
          if (bits & mask) {
            ctx.fillRect(px * cell + 1, py * cell + 1, cell - gap, cell - gap);
          }
        }
      }
      cursorX += glyph.w + 1;
    }
  }

  render() {
    return html`
      <div
        class="bezel"
        role="img"
        aria-label=${this.label || `Matrix ${this.width}x${this.height}: ${this.text}`}
      >
        <div class="matrix-wrap">
          <canvas></canvas>
        </div>
      </div>
      ${this.label
        ? html`<div class="caption">
            <span>${this.matrixOff ? `${this.label} (Display aus)` : this.label}</span>
            <span>${this.width} × ${this.height}</span>
          </div>`
        : ""}
    `;
  }
}
