export interface HomeAssistant {
  language?: string;
  user?: { is_admin?: boolean; name?: string };
  callWS<T = unknown>(msg: Record<string, unknown>): Promise<T>;
}

export interface AppSource {
  entity_id: string;
  name: string;
  kind: "automation" | "script";
  edit_url: string;
  enabled: boolean;
}

export interface ClockAppItem {
  name: string;
  enabled?: boolean;
  type?: string;
  sources?: AppSource[];
}

export interface ClockSnapshot {
  uid: string;
  host: string;
  port: number;
  room_code: string;
  position: string;
  area_id: string | null;
  device_name: string;
  hostname: string;
  mqtt_prefix: string;
  auth_enabled: boolean;
  slug: string;
  online: boolean;
  last_seen: string | null;
  version: string | null;
  latest_version: string | null;
  update_available: boolean;
  ota_asset: string | null;
  ota_supported: boolean;
  breaking_warning: string;
  display_size: [number, number] | null;
  active_app: string | null;
  active_app_sources: AppSource[];
  apps: ClockAppItem[];
  device: Record<string, unknown>;
  settings: Record<string, unknown>;
  capabilities: Record<string, unknown>;
  last_error: Record<string, unknown> | null;
  command_errors: Record<string, Record<string, unknown>>;
  reboot_count: number;
  web_ui_url: string;
}

export interface DiscoveredClock {
  uid: string | null;
  host: string | null;
  port: number;
  hostname: string | null;
  mqtt_prefix: string | null;
  version: string | null;
  board_type: string | null;
  sources: string[];
  auth_required: boolean;
  ha_discovery: boolean | null;
  first_seen: string;
  last_seen: string;
}

export interface FirmwareRelease {
  tag: string;
  version: string;
  published_at: string;
  html_url: string;
  release_notes: string;
  has_breaking_changes: boolean;
  breaking_summary: string;
}

export interface FleetOptions {
  mqtt_host: string;
  mqtt_port: number;
  mqtt_user: string;
  has_mqtt_pass: boolean;
  log_retention_days: number;
  udp_broadcast: string;
  expert_mode: boolean;
}

export interface AreaItem {
  area_id: string;
  name: string;
}

export interface FleetData {
  clocks: ClockSnapshot[];
  inbox: DiscoveredClock[];
  latest_release: FirmwareRelease | null;
  inventory_count: number;
  options: FleetOptions;
  areas: AreaItem[];
  storage: {
    yaml_mirror: string;
    database: string;
    icons_dir: string;
  };
}

export interface InventoryItem {
  entity_id: string;
  kind: "automation" | "script";
  name: string;
  enabled: boolean;
  last_triggered: string | null;
  edit_url: string;
  target_clocks: string[];
  pushed_apps: string[];
  commands: string[];
  hardcoded_prefixes: string[];
  blueprint_path: string | null;
  blueprint_name: string | null;
  other_integration_calls: string[];
  referenced_entities: string[];
}

export interface LogEntry {
  id: number;
  uid: string;
  timestamp: string;
  source: string;
  level: "debug" | "info" | "warning" | "error";
  message: string;
  cursor: number | null;
  details: Record<string, unknown> | null;
}

export interface WizardInspectResult {
  uid: string;
  host: string;
  port: number;
  device: Record<string, unknown>;
  system: Record<string, unknown>;
  capabilities: Record<string, unknown>;
  settings: Record<string, unknown>;
  is_adoption: boolean;
}

export interface WizardSuggestion {
  room_code: string;
  device_name: string;
  hostname: string;
  mqtt_prefix: string;
  needs_position: boolean;
  collision: boolean;
}

export interface WizardDiffResult {
  is_adoption: boolean;
  system_changes: Record<string, { old: unknown; new: unknown }>;
  migration_warnings: Array<{
    entity_id: string;
    name: string;
    edit_url: string;
    old_prefix: string;
    pushed_apps: string[];
  }>;
}

export type PanelTab =
  | "clocks"
  | "content"
  | "notifications"
  | "schedule"
  | "icons"
  | "settings";
