// Usage zones for each seat, from the agreed rules:
//   Red    — active day rate is 0 (not used at all in the last 30 days)
//   Orange — rate above 0 and at most 0.2 (about once a week or less), and either
//            a duplicate account, or not in leadership
//   Yellow — rate above 0.2, plus low-use leaders without a duplicate account
import type { Seat } from "./columns";

export type ZoneId = "red" | "orange" | "yellow";

export type Zone = {
  id: ZoneId;
  name: string;
  short: string;
  colour: string;
  side: string; // darker shade for the pie's 3D edge
  headline: string;
  summary: string;
  points: string[];
};

export const LOW_USE_RATE = 0.2;

export const ZONES: Zone[] = [
  {
    id: "red",
    name: "Not used",
    short: "Red",
    colour: "#ee3131",
    side: "#b8222a",
    headline: "Seats nobody has used",
    summary: "Not a single active day in the last 30 days. These are the clearest seats to take back.",
    points: [
      "Active day rate is 0: no messages sent on any available day",
      "Safe to reclaim first: the person won't notice the change",
    ],
  },
  {
    id: "orange",
    name: "Rarely used",
    short: "Orange",
    colour: "#f28c28",
    side: "#c4681a",
    headline: "Seats used once a week or less",
    summary: "Used on 20% of available days or fewer. Worth a conversation before you reclaim them.",
    points: [
      "Active day rate above 0 and at most 0.2",
      "Has a second (duplicate) account, or",
      "No duplicate account and not in leadership",
    ],
  },
  {
    id: "yellow",
    name: "In use",
    short: "Yellow",
    colour: "#f2c230",
    side: "#c99a17",
    headline: "Seats in regular use",
    summary: "Used more than once a week. Leave these alone for now.",
    points: [
      "Active day rate above 0.2",
      "Also includes leaders who use it less often but have no duplicate account",
    ],
  },
];

export const ZONE_BY_ID: Record<ZoneId, Zone> = Object.fromEntries(
  ZONES.map((z) => [z.id, z]),
) as Record<ZoneId, Zone>;

export function zoneOf(seat: Seat): ZoneId {
  const rate = seat.active_day_rate_30d ?? 0;
  if (rate === 0) return "red";
  if (rate <= LOW_USE_RATE && (seat.double_flag || !seat.is_leadership)) return "orange";
  return "yellow";
}

export type ZoneTotals = Record<ZoneId, { seats: number; cost: number }>;

export function zoneTotals(seats: Seat[]): ZoneTotals {
  const totals: ZoneTotals = {
    red: { seats: 0, cost: 0 },
    orange: { seats: 0, cost: 0 },
    yellow: { seats: 0, cost: 0 },
  };
  for (const s of seats) {
    const t = totals[zoneOf(s)];
    t.seats += 1;
    t.cost += s.cost_per_month ?? 0;
  }
  return totals;
}

export function formatMoney(n: number): string {
  return Math.round(n).toLocaleString("en-GB");
}

export function formatPct(part: number, whole: number): string {
  if (!whole) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}
