import { css } from "lit";

export const sharedStyles = css`
  :host {
    display: block;
    color: var(--primary-text-color, #212121);
    font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, -apple-system, sans-serif);
    --af-bg: var(--primary-background-color, #fafafa);
    --af-card: var(--card-background-color, #ffffff);
    --af-surface: var(--secondary-background-color, #f1f3f5);
    --af-border: var(--divider-color, rgba(127, 127, 127, 0.24));
    --af-text: var(--primary-text-color, #212121);
    --af-muted: var(--secondary-text-color, #5f6368);
    --af-primary: var(--primary-color, #03a9f4);
    --af-primary-text: var(--text-primary-color, #ffffff);
    --af-success: var(--success-color, #2e7d32);
    --af-warning: var(--warning-color, #ed6c02);
    --af-error: var(--error-color, #d32f2f);
    --af-radius: var(--ha-card-border-radius, 12px);
    --af-transition: 180ms ease;
  }

  @media (prefers-reduced-motion: reduce) {
    :host {
      --af-transition: 0ms;
    }
    *, *::before, *::after {
      transition-duration: 0ms !important;
      animation-duration: 0ms !important;
    }
  }

  * {
    box-sizing: border-box;
  }

  .card {
    background: var(--af-card);
    border: 1px solid var(--af-border);
    border-radius: var(--af-radius);
    padding: 20px;
    transition: border-color var(--af-transition), box-shadow var(--af-transition);
  }

  .card-hover:hover {
    border-color: var(--af-primary);
  }

  h1, h2, h3 {
    margin: 0;
    font-weight: 600;
    color: var(--af-text);
  }

  h1 {
    font-size: 1.5rem;
    line-height: 1.3;
  }

  h2 {
    font-size: 1.125rem;
    line-height: 1.35;
  }

  h3 {
    font-size: 0.98rem;
  }

  p {
    margin: 0;
    line-height: 1.5;
  }

  .muted {
    color: var(--af-muted);
    font-size: 0.875rem;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .between {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .grid-2 {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 16px;
  }

  button, .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border-radius: 10px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    transition: background var(--af-transition), border-color var(--af-transition), opacity var(--af-transition);
  }

  button:hover:not(:disabled), .btn:hover {
    border-color: var(--af-primary);
  }

  button:focus-visible, .btn:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible {
    outline: 2px solid var(--af-primary);
    outline-offset: 2px;
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--af-primary);
    color: var(--af-primary-text);
    border-color: var(--af-primary);
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.92;
  }

  .btn-danger {
    background: transparent;
    color: var(--af-error);
    border-color: var(--af-error);
  }

  .btn-ghost {
    background: transparent;
    border-color: transparent;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 600;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    white-space: nowrap;
  }

  .badge-ok {
    border-color: color-mix(in srgb, var(--af-success) 45%, transparent);
    background: color-mix(in srgb, var(--af-success) 15%, transparent);
    color: var(--af-success);
  }

  .badge-warn {
    border-color: color-mix(in srgb, var(--af-warning) 50%, transparent);
    background: color-mix(in srgb, var(--af-warning) 15%, transparent);
    color: var(--af-warning);
  }

  .badge-err {
    border-color: color-mix(in srgb, var(--af-error) 50%, transparent);
    background: color-mix(in srgb, var(--af-error) 15%, transparent);
    color: var(--af-error);
  }

  .badge-accent {
    border-color: color-mix(in srgb, var(--af-primary) 50%, transparent);
    background: color-mix(in srgb, var(--af-primary) 15%, transparent);
    color: var(--af-primary);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--af-text);
  }

  input[type="text"],
  input[type="number"],
  input[type="password"],
  input[type="search"],
  select {
    min-height: 44px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    font-size: 0.94rem;
    width: 100%;
  }

  details {
    border: 1px solid var(--af-border);
    border-radius: 10px;
    padding: 12px 14px;
    background: var(--af-surface);
  }

  summary {
    cursor: pointer;
    font-weight: 500;
    min-height: 36px;
    display: flex;
    align-items: center;
  }

  .banner {
    border-radius: var(--af-radius);
    padding: 14px 16px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
  }

  .banner-warn {
    border-color: color-mix(in srgb, var(--af-warning) 55%, transparent);
    background: color-mix(in srgb, var(--af-warning) 12%, var(--af-card));
  }

  .banner-accent {
    border-color: color-mix(in srgb, var(--af-primary) 55%, transparent);
    background: color-mix(in srgb, var(--af-primary) 10%, var(--af-card));
  }

  .banner-err {
    border-color: color-mix(in srgb, var(--af-error) 55%, transparent);
    background: color-mix(in srgb, var(--af-error) 12%, var(--af-card));
  }

  code, pre {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.82rem;
  }

  pre {
    margin: 8px 0 0;
    padding: 12px;
    border-radius: 8px;
    background: var(--af-bg);
    border: 1px solid var(--af-border);
    overflow-x: auto;
    max-height: 280px;
  }

  @media (max-width: 720px) {
    .grid-2 {
      grid-template-columns: 1fr;
    }
    .card {
      padding: 16px;
    }
  }
`;
