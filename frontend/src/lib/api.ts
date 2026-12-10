export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} for ${path}`);
  }
  return res.json() as Promise<T>;
}

export type Summary = {
  total_licenses: number;
  seats_purchased: number;
  seats_assigned: number;
  active_seats_30d: number;
  seats_unassigned: number;
  seats_idle: number;
  monthly_spend: number;
  monthly_spend_unused: number;
  renewals_next_90d: number;
};
