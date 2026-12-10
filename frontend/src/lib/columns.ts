// One entry per column of the seats table, in CSV order. `type` decides the filter control.

export type ColumnType = "text" | "category" | "boolean" | "number" | "date";
export type ColumnGroup = "Actions" | "Person" | "Licence" | "Usage (last 30 days)";

export type Seat = {
  seat_id: string;
  employee_id: string;
  full_name: string | null;
  email: string | null;
  team: string | null;
  seniority_level: string | null;
  is_leadership: boolean | null;
  vendor: string | null;
  plan: string | null;
  assigned_on: string | null;
  cost_per_month: number | null;
  status: string | null;
  double_flag: boolean | null;
  on_leave: boolean | null;
  leave_days_30d: number | null;
  returned_from_leave_on: string | null;
  available_days_30d: number | null;
  last_active_on: string | null;
  active_days_30d: number | null;
  messages_7d: number | null;
  messages_30d: number | null;
  active_day_rate_30d: number | null;
  avg_messages_per_day_30d: number | null;
  projects_used_30d: number | null;
  files_uploaded_30d: number | null;
  connectors_used_30d: number | null;
  custom_assistants_used_30d: number | null;
  apps_used_30d: number | null;
  code_tool_used: boolean | null;
  advanced_model_share: number | null;
  limit_hits_30d: number | null;
  // Added by the backend from the action log (not in the CSV)
  action: string | null; // "Keep" | "Nudged" | "Disabled"
  action_on: string | null;
  action_due_on: string | null;
  // Worked out in the browser from the usage columns (see lib/zones.ts)
  zone: string | null; // "Red" | "Orange" | "Yellow"
};

export type ColumnKey = keyof Seat;

export type Column = {
  key: ColumnKey;
  label: string;
  type: ColumnType;
  group: ColumnGroup;
  decimals?: number;
};

export const COLUMNS: Column[] = [
  { key: "seat_id", label: "Seat ID", type: "text", group: "Licence" },
  { key: "zone", label: "Zone", type: "category", group: "Actions" },
  { key: "action", label: "Action", type: "category", group: "Actions" },
  { key: "action_on", label: "Action date", type: "date", group: "Actions" },
  { key: "employee_id", label: "Employee ID", type: "text", group: "Person" },
  { key: "full_name", label: "Name", type: "text", group: "Person" },
  { key: "email", label: "Email", type: "text", group: "Person" },
  { key: "team", label: "Team", type: "category", group: "Person" },
  { key: "seniority_level", label: "Seniority", type: "category", group: "Person" },
  { key: "is_leadership", label: "Leadership", type: "boolean", group: "Person" },
  { key: "vendor", label: "Vendor", type: "category", group: "Licence" },
  { key: "plan", label: "Plan", type: "category", group: "Licence" },
  { key: "assigned_on", label: "Assigned on", type: "date", group: "Licence" },
  { key: "cost_per_month", label: "Cost / month", type: "number", group: "Licence", decimals: 2 },
  { key: "status", label: "Status", type: "category", group: "Licence" },
  { key: "double_flag", label: "Double flag", type: "boolean", group: "Licence" },
  { key: "on_leave", label: "On leave", type: "boolean", group: "Person" },
  { key: "leave_days_30d", label: "Leave days", type: "number", group: "Usage (last 30 days)" },
  { key: "returned_from_leave_on", label: "Back from leave", type: "date", group: "Person" },
  { key: "available_days_30d", label: "Available days", type: "number", group: "Usage (last 30 days)" },
  { key: "last_active_on", label: "Last active", type: "date", group: "Usage (last 30 days)" },
  { key: "active_days_30d", label: "Active days", type: "number", group: "Usage (last 30 days)" },
  { key: "messages_7d", label: "Messages (7 days)", type: "number", group: "Usage (last 30 days)" },
  { key: "messages_30d", label: "Messages", type: "number", group: "Usage (last 30 days)" },
  { key: "active_day_rate_30d", label: "Active-day rate", type: "number", group: "Usage (last 30 days)", decimals: 3 },
  { key: "avg_messages_per_day_30d", label: "Avg messages / day", type: "number", group: "Usage (last 30 days)", decimals: 2 },
  { key: "projects_used_30d", label: "Projects", type: "number", group: "Usage (last 30 days)" },
  { key: "files_uploaded_30d", label: "Files uploaded", type: "number", group: "Usage (last 30 days)" },
  { key: "connectors_used_30d", label: "Connectors", type: "number", group: "Usage (last 30 days)" },
  { key: "custom_assistants_used_30d", label: "Custom assistants", type: "number", group: "Usage (last 30 days)" },
  { key: "apps_used_30d", label: "Apps", type: "number", group: "Usage (last 30 days)" },
  { key: "code_tool_used", label: "Code tool used", type: "boolean", group: "Usage (last 30 days)" },
  { key: "advanced_model_share", label: "Advanced model share", type: "number", group: "Usage (last 30 days)", decimals: 2 },
  { key: "limit_hits_30d", label: "Limit hits", type: "number", group: "Usage (last 30 days)" },
];

export const GROUPS: ColumnGroup[] = ["Actions", "Person", "Licence", "Usage (last 30 days)"];
