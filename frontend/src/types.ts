export interface HomeAssistant {
  language?: string;
  user?: { is_admin?: boolean; name?: string };
  states?: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown> }>;
  callWS<T = unknown>(msg: Record<string, unknown>): Promise<T>;
}

export interface AppSource {
  entity_id: string;
  name: string;
  kind: "automation" | "script" | "fleet_feed";
  feed_id?: string;
  edit_url: string | null;
  enabled: boolean;
}

export interface ClockAppItem {
  name: string;
  enabled?: boolean;
  inLoop?: boolean;
  origin?: string;
  type?: string;
  icon?: string;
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
  sleep_mode_entity?: string;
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
  feeds_count?: number;
  notifications_count?: number;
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
    hardcoded_prefixes?: string[];
    old_prefix?: string;
    new_prefix?: string;
    edit_url: string;
  }>;
  auth_will_be_generated: boolean;
  ha_discovery_will_be_disabled: boolean;
}

export type PanelTab =
  | "clocks"
  | "content"
  | "notifications"
  | "schedule"
  | "icons"
  | "settings";

export interface TargetSpec {
  mode: "all" | "clocks" | "areas" | "presence";
  uids: string[];
  area_ids: string[];
}

export interface ColorStep {
  value: number;
  color: string;
}

export interface FeedConfig {
  id?: string;
  name: string;
  app_name: string;
  enabled: boolean;
  entity_id: string;
  attribute: string;
  text_pattern: string;
  decimals: number | null;
  color_mode: "fixed" | "thresholds" | "gradient";
  text_color: string;
  color_steps: ColorStep[];
  icon: string;
  show_progress: boolean;
  progress_entity_id: string;
  progress_min: number;
  progress_max: number;
  progress_color: string;
  duration_s: number;
  update_mode: "on_change" | "1m" | "5m";
  min_interval_s: number;
  time_window: {
    enabled: boolean;
    start: string;
    end: string;
    days: number[];
  };
  hide_in_sleep_mode: boolean;
  disappear_mode: "never" | "unavailable" | "zero" | "stale";
  stale_minutes: number;
  visibility_entity_id: string;
  visibility_state: string;
  targets: TargetSpec;
  paused_until?: string | null;
  preview?: {
    visible: boolean;
    reason: string;
    text: string;
    color?: string;
    payload: Record<string, unknown>;
    target_uids: string[];
    topic_suffix?: string;
  };
}

export interface FeedTemplate {
  template_id: string;
  title_de: string;
  title_en: string;
  description_de: string;
  description_en: string;
  feed: Partial<FeedConfig>;
}

export interface NotificationToken {
  type: "text" | "chip";
  value?: string;
  chip?: "name" | "state" | "duration" | "time" | "previous_state" | "other_entity";
  entity_id?: string;
  attribute?: string;
  decimals?: number | null;
  unit?: string;
  color?: string;
}

export interface NotificationConfig {
  id?: string;
  slug?: string;
  name: string;
  enabled: boolean;
  trigger: {
    type: "state" | "threshold" | "automation" | "action_only";
    entity_id: string;
    to_state: string;
    for_seconds: number;
    operator: "above" | "below";
    threshold: number;
    automation_entity_id: string;
  };
  tokens: NotificationToken[];
  icon: string;
  color: string;
  sound: string;
  wakeup: boolean;
  stack: boolean;
  priority: "low" | "normal" | "high";
  also_mobile_service: string;
  behavior: {
    display_mode: "once" | "hold" | "while_active";
    duration_s: number;
    repeat_mode: "none" | "interval" | "every_trigger";
    repeat_interval_min: number;
    repeat_max_count: number;
    dismiss_mode: "after_duration" | "on_state_change" | "on_button" | "on_other_entity";
    dismiss_state: string;
    dismiss_entity_id: string;
    dismiss_entity_state: string;
  };
  targets: TargetSpec;
  quiet: {
    cooldown_s: number;
    sleep_behavior: "normal" | "indicator_only" | "suppress";
    sleep_indicator_id: number;
    sleep_indicator_color: string;
  };
  preview?: {
    text: string;
    payload: Record<string, unknown>;
    jinja: string;
    summary: string;
    target_uids: string[];
  };
  stats?: {
    count_30d: number;
    last_fired: string | null;
    last_status?: string | null;
  };
}

export interface DeliveryHistoryItem {
  id: number;
  item_type: string;
  item_id: string;
  timestamp: string;
  rendered_text: string | null;
  target_uids: string[];
  status: string;
  reason: string | null;
  trigger_context: Record<string, unknown> | null;
}

export interface IndicatorConfig {
  id?: string;
  name: string;
  enabled: boolean;
  indicator_slot: number;
  entity_id: string;
  active_state: string;
  color: string;
  blink_ms: number;
  fade_ms: number;
  targets: TargetSpec;
}

export interface TimelineBlock {
  id: string;
  source_kind: "fleet_feed" | "ha_automation";
  feed_id?: string;
  entity_id?: string;
  edit_url?: string;
  name: string;
  app_name: string;
  start_min: number;
  end_min: number;
  conditional: boolean;
  duration_s: number | null;
  paused_until?: string | null;
  last_triggered?: string | null;
  icon?: string;
}

export interface TimelineEvent {
  id: string;
  record_id: number;
  notification_id: string;
  name: string;
  minute: number;
  time_label: string;
  rendered_text: string | null;
  status: string | null;
  reason: string | null;
}

export interface TimelineData {
  date: string;
  now_minute: number;
  now_label: string;
  deliveries_today: number;
  lanes: Array<{
    uid: string;
    room_code: string;
    device_name: string;
    board_type: string;
    online: boolean;
    blocks: TimelineBlock[];
    events: TimelineEvent[];
    rotation: Array<{ name: string; origin: string; in_loop: boolean }>;
  }>;
}

export interface IconItem {
  icon_id: string;
  alias: string | null;
  source: string;
  sha256: string;
  size_bytes: number;
  animated: boolean;
  tags: string[];
  updated_at: string;
  data_url?: string | null;
}

export interface LaMetricIcon {
  id: string;
  title: string;
  type: string;
  thumb_url: string;
}

export interface MigrationCandidate {
  entity_id: string;
  name: string;
  enabled: boolean;
  edit_url: string;
  target_clocks: string[];
  pushed_apps: string[];
  commands: string[];
  source_entities: string[];
  classification: "direct" | "partial" | "manual";
  target_kind: "feed" | "notification" | null;
  reason_de: string;
  reason_en: string;
  proposal: Record<string, unknown> | null;
  migration: {
    id: string;
    created_item_id: string;
    target_kind: string;
    undo_expires_at: string;
    undone: boolean;
  } | null;
  can_undo: boolean;
}
