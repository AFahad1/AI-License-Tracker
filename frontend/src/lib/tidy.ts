// Display-only clean-up. The database keeps the CSV values exactly as supplied;
// these rules only change what the table shows and what the filters group together.
import type { Column, Seat } from "./columns";
import { ZONE_BY_ID, zoneOf } from "./zones";

export const NO_TEAM = "(No team)";

const TEAM_ALIASES: Record<string, string> = {
  eng: "Engineering",
  engineering: "Engineering",
  mktg: "Marketing",
  marketing: "Marketing",
  cs: "Customer Success",
  "customer success": "Customer Success",
  hr: "HR",
  "human resources": "HR",
  people: "HR",
  data: "Data",
  "data & analytics": "Data",
  ops: "Operations",
  operations: "Operations",
  product: "Product",
  finance: "Finance",
  sales: "Sales",
  design: "Design",
  legal: "Legal",
  it: "IT",
};

export function tidyTeam(team: string | null): string {
  const t = (team ?? "").trim();
  if (!t) return NO_TEAM;
  return TEAM_ALIASES[t.toLowerCase()] ?? t;
}

export function tidySeat(seat: Seat): Seat {
  return {
    ...seat,
    team: tidyTeam(seat.team),
    email: seat.email ? seat.email.trim().toLowerCase() : seat.email,
    full_name: seat.full_name?.trim() || null,
    zone: ZONE_BY_ID[zoneOf(seat)].short,
    action: seat.action ?? "Keep",
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}

/** Text shown in a cell; null means "blank" (rendered greyed out). */
export function displayValue(col: Column, value: Seat[keyof Seat]): string | null {
  if (value === null || value === undefined || value === "") return null;
  switch (col.type) {
    case "boolean":
      return value ? "Yes" : "No";
    case "date":
      return formatDate(String(value));
    case "number":
      return Number(value).toLocaleString("en-GB", {
        minimumFractionDigits: col.decimals ?? 0,
        maximumFractionDigits: col.decimals ?? 0,
      });
    default:
      return String(value);
  }
}
